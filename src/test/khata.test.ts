import { describe, expect, it } from 'vitest';
import { memberStatus, totals } from '@/lib/khata';
describe('khata', () => {
  it('paid member is paid', () => expect(memberStatus(true, 5, '2026-12', '2026-12-01')).toBe('paid'));
  it('unpaid before due day is upcoming', () => expect(memberStatus(false, 10, '2026-12', '2026-12-08')).toBe('upcoming'));
  it('unpaid on or after due day is due', () => expect(memberStatus(false, 8, '2026-12', '2026-12-08')).toBe('due'));
  it('unpaid past month is due', () => expect(memberStatus(false, 28, '2026-11', '2026-12-01')).toBe('due'));
  it('net = in - out, cash in hand counts cash only', () => expect(totals([{direction:'in',amount:4800,method:'cash'},{direction:'in',amount:1200,method:'upi'},{direction:'out',amount:500,method:'cash'}])).toEqual({moneyIn:6000,moneyOut:500,net:5500,cashInHand:4300}));
});
