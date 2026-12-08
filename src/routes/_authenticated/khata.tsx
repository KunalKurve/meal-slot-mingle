import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { StaffWorkspace } from '@/components/staff-workspace';
import { Field, inputClass } from '@/components/mess-ui';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { meta, rupees, dateLabel } from '@/lib/mess';
import { memberStatus, totals, reminderLink } from '@/lib/khata';

export const Route = createFileRoute('/_authenticated/khata')({ head: () => meta('Khata / खाता', 'Monthly mess members, dues, daily income and expenses.'), component: KhataPage });

const CATEGORIES_IN = ['Monthly mess / मासिक मेस', 'Coupons-Token / कूपन', 'Single meal / एक थाली', 'Other / अन्य'];
const CATEGORIES_OUT = ['Sabzi / सब्ज़ी', 'Kirana / किराना', 'Doodh / दूध', 'Gas / गैस', 'Pagaar / पगार', 'Gay Balaji / गाय बालाजी', 'Rent-Bill / किराया-बिल', 'Other / अन्य'];
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

function KhataPage() { return <StaffWorkspace title="Khata / खाता">{d => d.outlet ? <Khata outlet={d.outlet.id} today={d.today} /> : null}</StaffWorkspace>; }

function Khata({ outlet, today }: { outlet: string; today: string }) {
  const [tab, setTab] = useState<'members' | 'daily' | 'month'>('members');
  const [month, setMonth] = useState(today.slice(0, 7));
  const qc = useQueryClient();
  const key = ['khata', outlet, month];
  const q = useQuery({ queryKey: key, queryFn: async () => {
    const [m, p, l] = await Promise.all([
      supabase.from('mess_members').select('*').eq('outlet_id', outlet).order('name'),
      supabase.from('member_payments').select('*').eq('outlet_id', outlet).eq('month', month),
      supabase.from('ledger_entries').select('*').eq('outlet_id', outlet).gte('entry_date', `${month}-01`).lte('entry_date', `${month}-31`).order('entry_date', { ascending: false }).order('created_at', { ascending: false }),
    ]);
    const err = m.error ?? p.error ?? l.error; if (err) throw new Error(err.message);
    return { members: m.data ?? [], payments: p.data ?? [], entries: l.data ?? [] };
  } });
  const act = useMutation({ mutationFn: async (fn: () => PromiseLike<{ error: { message: string } | null }>) => { const r = await fn(); if (r.error) throw new Error(r.error.message); }, onSuccess: () => qc.invalidateQueries({ queryKey: ['khata', outlet] }) });
  const tabs = [['members', 'Members / सदस्य'], ['daily', 'Daily entry / रोज़ की एंट्री'], ['month', 'Month hisaab / महीने का हिसाब']] as const;
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end gap-3">{tabs.map(([t, l]) => <Button key={t} size="lg" variant={tab === t ? 'default' : 'outline'} onClick={() => setTab(t)}>{l}</Button>)}
      <label className="ml-auto grid gap-1 text-sm font-medium">Month / महीना<input type="month" className={inputClass} value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></label></div>
    {act.error && <p role="alert" className="text-destructive">{act.error.message}</p>}
    {q.isPending ? <p role="status">Loading…</p> : q.error ? <p role="alert">{q.error.message}</p> :
      tab === 'members' ? <Members outlet={outlet} today={today} month={month} data={q.data} run={act.mutate} busy={act.isPending} /> :
      tab === 'daily' ? <Daily outlet={outlet} today={today} entries={q.data.entries} run={act.mutate} busy={act.isPending} /> :
      <Month month={month} data={q.data} />}
  </div>;
}

type Data = { members: { id: string; name: string; phone: string; monthly_fee: number; due_day: number; active: boolean }[]; payments: { member_id: string; amount: number; method: string; paid_on: string }[]; entries: { id: string; entry_date: string; direction: string; category: string; amount: number; method: string; note: string }[] };
type Run = (fn: () => PromiseLike<{ error: { message: string } | null }>) => void;
const badge = { paid: 'bg-primary text-primary-foreground', due: 'bg-destructive text-destructive-foreground', upcoming: 'bg-secondary text-secondary-foreground' };
const badgeText = { paid: 'Paid / जमा', due: 'Pending / बाकी', upcoming: 'Not yet due / बाद में' };

function Members({ outlet, today, month, data, run, busy }: { outlet: string; today: string; month: string; data: Data; run: Run; busy: boolean }) {
  const [filter, setFilter] = useState<'all' | 'due'>('all');
  const rows = data.members.filter(m => m.active).map(m => { const pay = data.payments.find(p => p.member_id === m.id); return { m, pay, status: memberStatus(!!pay, m.due_day, month, today) }; });
  const due = rows.filter(r => r.status === 'due');
  const add = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const form = e.currentTarget;
    run(async () => { const r = await supabase.from('mess_members').insert({ outlet_id: outlet, name: String(f.get('name')).trim(), phone: String(f.get('phone')).replace(/\D/g, ''), monthly_fee: Number(f.get('fee')), due_day: Number(f.get('day')) }); if (!r.error) form.reset(); return r; }); };
  const pay = (id: string, amount: number, method: 'cash' | 'upi') => run(() => supabase.from('member_payments').insert({ outlet_id: outlet, member_id: id, month, amount, method, paid_on: today }));
  return <div className="space-y-6">
    <div className="grid grid-cols-3 gap-4 text-center">{[['Members / सदस्य', rows.length], ['Paid / जमा', rows.filter(r => r.status === 'paid').length], ['Pending / बाकी', due.length]].map(([l, v]) => <div key={l} className="rounded-lg border border-border p-4"><p className="text-sm text-muted-foreground">{l}</p><strong className="text-3xl">{v}</strong></div>)}</div>
    <details className="rounded-lg border border-border p-4"><summary className="cursor-pointer text-lg font-semibold">+ Add member / नया सदस्य</summary>
      <form onSubmit={add} className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Name / नाम"><input name="name" required className={inputClass} /></Field><Field label="Mobile / मोबाइल"><input name="phone" required inputMode="numeric" pattern="[6-9][0-9]{9}" className={inputClass} /></Field><Field label="Monthly fee ₹ / मासिक फीस"><input name="fee" type="number" min={0} defaultValue={4800} required className={inputClass} /></Field><Field label="Due date (day of month) / हर महीने की तारीख"><input name="day" type="number" min={1} max={28} defaultValue={Number(today.slice(8, 10)) > 28 ? 1 : Number(today.slice(8, 10))} required className={inputClass} /></Field><Button size="lg" disabled={busy} className="sm:col-span-2">Save member / सेव करें</Button></form></details>
    <div className="flex gap-2"><Button variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>All / सभी</Button><Button variant={filter === 'due' ? 'default' : 'outline'} onClick={() => setFilter('due')}>Pending only / सिर्फ़ बाकी ({due.length})</Button></div>
    {rows.length === 0 ? <p className="text-muted-foreground">No members yet. Add your first member above. / अभी कोई सदस्य नहीं।</p> :
    <ul className="divide-y divide-border rounded-lg border border-border">{rows.filter(r => filter === 'all' || r.status === 'due').map(({ m, pay: p, status }) => <li key={m.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0"><p className="text-lg font-semibold">{m.name} <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${badge[status]}`}>{badgeText[status]}</span></p><p className="text-sm text-muted-foreground">{m.phone} · {rupees(m.monthly_fee)} · due on {m.due_day} {p ? `· paid ${dateLabel(p.paid_on)} (${p.method.toUpperCase()})` : ''}</p></div>
      <div className="flex flex-wrap gap-2">{!p && <><Button disabled={busy} onClick={() => pay(m.id, m.monthly_fee, 'cash')}>Cash mila</Button><Button disabled={busy} variant="outline" onClick={() => pay(m.id, m.monthly_fee, 'upi')}>UPI mila</Button>{m.phone && <Button asChild variant="ghost"><a href={reminderLink(m.phone, m.name, m.monthly_fee, monthLabel(month))} target="_blank" rel="noreferrer">WhatsApp reminder</a></Button>}</>}
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => confirm(`Remove ${m.name}?`) && run(() => supabase.from('mess_members').update({ active: false }).eq('id', m.id))}>Remove</Button></div></li>)}</ul>}
  </div>;
}

function Daily({ outlet, today, entries, run, busy }: { outlet: string; today: string; entries: Data['entries']; run: Run; busy: boolean }) {
  const [dir, setDir] = useState<'in' | 'out'>('out');
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const form = e.currentTarget;
    run(async () => { const r = await supabase.from('ledger_entries').insert({ outlet_id: outlet, direction: dir, entry_date: String(f.get('date')), category: String(f.get('category')), amount: Number(f.get('amount')), method: String(f.get('method')), note: String(f.get('note') ?? '') }); if (!r.error) { const a = form.elements.namedItem('amount'); const n = form.elements.namedItem('note'); if (a instanceof HTMLInputElement) a.value = ''; if (n instanceof HTMLInputElement) n.value = ''; } return r; }); };
  const day = entries.filter(e => e.entry_date === today); const t = totals(day);
  return <div className="space-y-6">
    <div className="grid grid-cols-2 gap-3"><Button size="lg" className="h-16 text-lg" variant={dir === 'in' ? 'default' : 'outline'} onClick={() => setDir('in')}>+ Paisa aaya / आया</Button><Button size="lg" className="h-16 text-lg" variant={dir === 'out' ? 'destructive' : 'outline'} onClick={() => setDir('out')}>− Kharcha / खर्च</Button></div>
    <form key={dir} onSubmit={submit} className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
      <Field label="Amount ₹ / रकम"><input name="amount" type="number" min={1} required autoFocus className={`${inputClass} text-2xl`} /></Field>
      <Field label="Category / किस लिए"><select name="category" className={inputClass}>{(dir === 'in' ? CATEGORIES_IN : CATEGORIES_OUT).map(c => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Cash / UPI"><select name="method" className={inputClass}><option value="cash">Cash / नकद</option><option value="upi">UPI</option></select></Field>
      <Field label="Date / तारीख"><input name="date" type="date" defaultValue={today} required className={inputClass} /></Field>
      <div className="sm:col-span-2"><Field label="Note (optional) / नोट"><input name="note" className={inputClass} /></Field></div>
      <Button size="lg" disabled={busy} className="sm:col-span-2">Save entry / सेव करें</Button></form>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{[['Today in / आज आया', t.moneyIn], ['Today out / आज खर्च', t.moneyOut], ['Today net / बचत', t.net], ['Cash in galla / गल्ले में', t.cashInHand]].map(([l, v]) => <div key={l} className="rounded-lg border border-border p-4"><p className="text-sm text-muted-foreground">{l}</p><strong className="text-2xl">{rupees(Number(v))}</strong></div>)}</div>
    <EntryList entries={entries} run={run} busy={busy} />
  </div>;
}

function EntryList({ entries, run, busy }: { entries: Data['entries']; run?: Run; busy?: boolean }) {
  if (!entries.length) return <p className="text-muted-foreground">No entries this month. / इस महीने कोई एंट्री नहीं।</p>;
  return <ul className="divide-y divide-border rounded-lg border border-border">{entries.map(e => <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3"><div className="min-w-0"><p className="truncate font-medium">{e.category}{e.note && <span className="text-muted-foreground"> · {e.note}</span>}</p><p className="text-sm text-muted-foreground">{dateLabel(e.entry_date)} · {e.method.toUpperCase()}</p></div><div className="flex items-center gap-2"><strong className={e.direction === 'in' ? 'text-primary' : 'text-destructive'}>{e.direction === 'in' ? '+' : '−'}{rupees(e.amount)}</strong>{run && <Button size="sm" variant="ghost" disabled={busy} onClick={() => confirm('Delete this entry?') && run(() => supabase.from('ledger_entries').delete().eq('id', e.id))}>Delete</Button>}</div></li>)}</ul>;
}

function Month({ month, data }: { month: string; data: Data }) {
  const fees = data.payments.reduce((n, p) => n + p.amount, 0);
  const all = [...data.entries, ...data.payments.map(p => ({ direction: 'in', amount: p.amount, method: p.method }))];
  const t = totals(all);
  const byCat = new Map<string, number>(); data.entries.filter(e => e.direction === 'out').forEach(e => byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount));
  const inCat = new Map<string, number>([['Monthly mess fees / मासिक फीस', fees]]); data.entries.filter(e => e.direction === 'in').forEach(e => inCat.set(e.category, (inCat.get(e.category) ?? 0) + e.amount));
  const pending = data.members.filter(m => m.active && !data.payments.some(p => p.member_id === m.id)).reduce((n, m) => n + m.monthly_fee, 0);
  return <div className="space-y-8"><h2 className="font-display text-2xl">{monthLabel(month)}</h2>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{[['Total in / कुल आया', t.moneyIn], ['Total out / कुल खर्च', t.moneyOut], ['Profit / बचत', t.net], ['Still pending / बाकी', pending]].map(([l, v]) => <div key={l} className="rounded-lg border border-border p-4"><p className="text-sm text-muted-foreground">{l}</p><strong className="text-2xl">{rupees(Number(v))}</strong></div>)}</div>
    <div className="grid gap-8 sm:grid-cols-2">{([['Income / आय', inCat], ['Expenses / खर्च', byCat]] as const).map(([h, map]) => <div key={h}><h3 className="mb-2 text-lg font-semibold">{h}</h3>{map.size === 0 ? <p className="text-muted-foreground">—</p> : <ul className="divide-y divide-border">{[...map].map(([c, v]) => <li key={c} className="flex justify-between py-2"><span>{c}</span><strong>{rupees(v)}</strong></li>)}</ul>}</div>)}</div>
    <div><h3 className="mb-2 text-lg font-semibold">All entries / सभी एंट्री</h3><EntryList entries={data.entries} /></div></div>;
}
