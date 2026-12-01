/**
 * Undo (architecture §5.2, 5-s window): the counter gets a signed token for the changes it just made and hands it
 * back to undo. The server verifies the signature, so a browser can never send its own row changes.
 */
import 'server-only';
import type { Change } from '@barber/core';
import { createHmac, timingSafeEqual } from 'node:crypto';

type Payload = { shopId: string; userId: string; changes: Change[]; at: number };

const key = () => {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error('SUPABASE_SECRET_KEY is required');
  return createHmac('sha256', secret).update('salonchalo:undo:v1').digest();
};
const sign = (body: string) => createHmac('sha256', key()).update(body).digest('base64url');

export function undoToken(p: Payload): string {
  const body = Buffer.from(JSON.stringify(p)).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function readUndoToken(token: string): Payload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const want = Buffer.from(sign(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString()) as Payload;
  } catch {
    return null;
  }
}
