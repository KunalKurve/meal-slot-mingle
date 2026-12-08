export type MemberStatus = 'paid' | 'due' | 'upcoming';
/** Status of a monthly member for a given month (YYYY-MM) on a given date (YYYY-MM-DD). */
export function memberStatus(paid: boolean, dueDay: number, month: string, today: string): MemberStatus {
  if (paid) return 'paid';
  if (month < today.slice(0, 7)) return 'due';
  if (month > today.slice(0, 7)) return 'upcoming';
  return Number(today.slice(8, 10)) >= dueDay ? 'due' : 'upcoming';
}
export type Entry = { direction: string; amount: number; method: string };
export function totals(entries: Entry[]) {
  const sum = (f: (e: Entry) => boolean) => entries.filter(f).reduce((n, e) => n + e.amount, 0);
  const moneyIn = sum(e => e.direction === 'in'), moneyOut = sum(e => e.direction === 'out');
  const cashIn = sum(e => e.direction === 'in' && e.method === 'cash'), cashOut = sum(e => e.direction === 'out' && e.method === 'cash');
  return { moneyIn, moneyOut, net: moneyIn - moneyOut, cashInHand: cashIn - cashOut };
}
export const reminderLink = (phone: string, name: string, amount: number, monthLabel: string) =>
  `https://wa.me/91${phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(`Namaste ${name} ji, SBR's Shashank Restaurant ka ${monthLabel} ka mess bill ₹${amount} baaki hai. Kripya jama karein. Dhanyavaad 🙏`)}`;
