/** Web Push sender (VAPID). Subscriptions live in profiles.push_subscriptions; dead ones are pruned. */
import type { Db } from '@barber/db';
import webpush, { type PushSubscription } from 'web-push';
import type { PushMessage } from './messages';

export type SendPush = (userId: string, message: PushMessage) => Promise<number>;

export function createPushSender(
  db: Db,
  vapid: { publicKey: string; privateKey: string; subject: string },
): SendPush {
  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  return async (userId, message) => {
    const { data } = await db.from('profiles').select('push_subscriptions').eq('id', userId).maybeSingle();
    const subs = (data?.push_subscriptions ?? []) as unknown as PushSubscription[];
    const gone: string[] = [];
    let sent = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(s, JSON.stringify(message), {
            TTL: 15 * 60,
            urgency: 'high',
            topic: message.tag.slice(0, 32),
          });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410)
            gone.push(s.endpoint); // unsubscribed or expired
          else console.error('[push]', code ?? (e as Error).message);
        }
      }),
    );
    if (gone.length)
      await db
        .from('profiles')
        .update({ push_subscriptions: subs.filter((s) => !gone.includes(s.endpoint)) as never })
        .eq('id', userId);
    return sent;
  };
}
