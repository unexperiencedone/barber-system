import { describe, expect, it } from 'vitest';
import { pushMessage } from '../src/messages';

const o = { bookingId: 'b1', shopName: 'Royal Hair', timeZone: 'Asia/Kolkata' };
const t = Date.UTC(2026, 11, 1, 11, 0); // 16:30 IST

describe('push texts', () => {
  it('every notice opens the tracker and replaces the last one for that booking', () => {
    const m = pushMessage({ kind: 'no_show' }, o);
    expect(m).toMatchObject({ url: '/b/b1', tag: 'booking-b1' });
  });

  it('delay: says how late and the new time, offers the choice when it is big', () => {
    const small = pushMessage(
      { kind: 'delay', delayMin: 12, effectiveStart: t, action: 'notify' } as never,
      o,
    );
    expect(small.title).toBe('Royal Hair is running 12 min late');
    expect(small.body).toContain('4:30');
    const big = pushMessage({ kind: 'delay', delayMin: 40, effectiveStart: t, action: 'choose' } as never, o);
    expect(big.body).toContain('Wait, shift or cancel');
    const back = pushMessage({ kind: 'delay', delayMin: 0, effectiveStart: t, action: 'notify' } as never, o);
    expect(back.title).toContain('back on time');
  });

  it('leave, moved', () => {
    expect(pushMessage({ kind: 'leave', leaveAt: t } as never, o).body).toContain('Leave by 4:30');
    expect(pushMessage({ kind: 'moved', start: t }, o).title).toContain('4:30');
  });
});
