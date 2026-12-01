'use client';
/**
 * "Tell me if the shop runs late": asks for notification permission only after a tap (never on load), then
 * saves the subscription. Hidden when push isn't configured, unsupported, already on, or blocked.
 */
import { BellRing } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { savePush } from '@/lib/push-actions';
import { copy } from '@/lib/copy';

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';

function keyBytes(base64url: string) {
  const s = atob(
    base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4),
  );
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

type State = 'hidden' | 'ask' | 'on' | 'failed';

export function PushOptIn() {
  const [state, setState] = useState<State>('hidden');
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!KEY || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (Notification.permission === 'denied') return;
    navigator.serviceWorker.ready
      .then((r) => r.pushManager.getSubscription())
      .then(async (sub) => {
        if (sub && Notification.permission === 'granted') {
          await savePush(sub.toJSON()); // keep the server copy fresh (keys rotate, other device signed in)
          setState('on');
        } else setState('ask');
      })
      .catch(() => setState('hidden'));
  }, []);

  const enable = () =>
    start(async () => {
      try {
        if ((await Notification.requestPermission()) !== 'granted') return setState('hidden');
        const reg = await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
        setState((await savePush(sub.toJSON())) ? 'on' : 'failed');
      } catch {
        setState('failed');
      }
    });

  if (state === 'hidden' || state === 'on') return null;
  return (
    <button
      type="button"
      onClick={enable}
      disabled={pending}
      className="flex min-h-tap w-full items-center gap-3 rounded-card bg-surface-low p-3 text-left disabled:opacity-60"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-live text-on-live">
        <BellRing aria-hidden className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold">{copy.push.title}</span>
        <span className="block text-xs text-text-muted">
          {state === 'failed' ? copy.push.failed : copy.push.body}
        </span>
      </span>
    </button>
  );
}
