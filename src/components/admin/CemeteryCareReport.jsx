import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import CemeteryCareExpenseForm from '@/components/admin/CemeteryCareExpenseForm';

const timeZone = 'America/Chicago';
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const offset = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' });
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, i, 1)));
const localMidnight = day => {
  const utc = `${day}T00:00:00Z`;
  const zone = offset.formatToParts(new Date(utc)).find(part => part.type === 'timeZoneName').value.slice(3);
  return new Date(`${day}T00:00:00${zone}`).toISOString();
};
const selectClass = 'block h-9 rounded-md border border-input bg-background px-3 text-sm';

export default function CemeteryCareReport() {
  const parts = Object.fromEntries(calendar.formatToParts(new Date()).map(part => [part.type, part.value]));
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  const [year, setYear] = useState(parts.year);
  const [month, setMonth] = useState(Number(parts.month));
  const [period, setPeriod] = useState('annual');
  const valid = /^\d{4}$/.test(year) && Number(year) >= 1900 && Number(year) <= Number(parts.year);
  const monthIndex = period === 'annual' ? 0 : month - 1;
  const day = delta => new Date(Date.UTC(Number(year), monthIndex + delta, 1)).toISOString().slice(0, 10);
  const report = useQuery({ queryKey: ['cemetery-care-report', year, period, monthIndex], enabled: valid, queryFn: async () => {
    const dates = { $gte: day(0), $lt: day(period === 'annual' ? 12 : 1) };
    const [gifts, costs] = await Promise.all([
      base44.entities.Donation.aggregate({ query: { status: 'paid', confirmed_at: { $gte: localMidnight(dates.$gte), $lt: localMidnight(dates.$lt) }, $or: [{ live_confirmed: true }, { receipt_status: 'sent' }] }, sum: ['amount_cents'] }),
      base44.entities.CemeteryCareExpense.aggregate({ query: { paid_date: dates }, sum: ['amount_cents'] }),
    ]);
    const received = gifts.rows[0]?.sum_amount_cents ?? 0, expenses = costs.rows[0]?.sum_amount_cents ?? 0;
    return [received, expenses, received - expenses];
  } });
  return <section className="space-y-4 rounded-lg border bg-card p-4 text-card-foreground sm:p-6">
    <div><h2 className="font-semibold">Donations and cemetery care report</h2><p className="text-sm text-muted-foreground">Confirmed live online gifts before fees and refunds, compared with paid general care expenses entered here. Vendor bills are not counted automatically.</p></div>
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-medium">View<select className={selectClass} value={period} onChange={e => setPeriod(e.target.value)}><option value="annual">Annual</option><option value="monthly">Monthly</option></select></label>
      <label className="text-sm font-medium">Year<Input className="w-28" type="number" min="1900" max={parts.year} value={year} onChange={e => setYear(e.target.value)} /></label>
      {period === 'monthly' && <label className="text-sm font-medium">Month<select className={selectClass} value={month} onChange={e => setMonth(Number(e.target.value))}>{months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}</select></label>}
    </div>
    {!valid ? <p role="status" className="text-sm">Enter a year between 1900 and {parts.year}.</p> : report.isPending ? <p role="status">Loading report…</p> : report.isError ? <p role="alert">Couldn’t load the report. <Button variant="link" onClick={() => report.refetch()}>Try again</Button></p> : <dl className="grid gap-3 sm:grid-cols-3" aria-live="polite">{['Donations received', 'Cemetery care expenses', 'Difference'].map((label, i) => <div key={label} className="min-w-0 rounded-md border bg-muted p-3"><dt className="text-sm text-muted-foreground">{label}</dt><dd className={`break-words text-xl font-semibold tabular-nums ${i === 2 && report.data[i] < 0 ? 'text-destructive' : ''}`}>{money.format(report.data[i] / 100)}</dd></div>)}</dl>}
    <CemeteryCareExpenseForm today={today} onSaved={paidDate => { setYear(paidDate.slice(0, 4)); setMonth(Number(paidDate.slice(5, 7))); }} />
  </section>;
}