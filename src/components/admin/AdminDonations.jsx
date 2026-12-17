import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import SampleDonationReceiptButton from '@/components/admin/SampleDonationReceiptButton';
import DonationReceiptStatus from '@/components/admin/DonationReceiptStatus';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'America/Chicago' });
const columns = ['Donor', 'In honor or memory of', 'Date', 'Purpose', 'Amount', 'Payment status', 'Receipt delivery'];

export default function AdminDonations() {
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('paid');
  const query = useInfiniteQuery({
    queryKey: ['admin-donations', search, status], initialPageParam: undefined,
    queryFn: ({ pageParam }) => {
      const regex = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const options = { limit: 30, sort: status === 'paid' ? '-confirmed_at' : '-created_date', cursor: pageParam };
      const filters = status === 'all' ? {} : { status };
      if (search) filters.$or = [{ donor_name: { $regex: regex, $options: 'i' } }, { honoree_name: { $regex: regex, $options: 'i' } }];
      return base44.entities.Donation.filter(filters, options);
    },
    getNextPageParam: page => page.has_more ? page.next_cursor : undefined,
  });
  const rows = query.data?.pages.flatMap(page => page.items) ?? [];
  return <div className="space-y-4 rounded-lg border bg-card p-4 text-card-foreground sm:p-6">
    <div><h2 className="font-semibold">Donation history</h2><p className="text-sm text-muted-foreground">Review confirmed online gifts or switch to pending checkouts. Pending checkouts are not confirmed donations.</p></div>
    <SampleDonationReceiptButton />
    <p className="text-sm text-muted-foreground">Delivered means the recipient’s mail server accepted the receipt, not that it landed in the inbox. Older sends without tracking show as unconfirmed.</p>
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setSearch(name.trim()); }}>
      <div><label htmlFor="donation-status" className="text-sm font-medium">Payment status</label><select id="donation-status" className="block h-9 rounded-md border border-input bg-background px-3 text-sm" value={status} onChange={event => setStatus(event.target.value)}><option value="paid">Confirmed gifts</option><option value="pending">Pending checkouts</option><option value="all">All activity</option></select></div>
      <div><label htmlFor="find-donor" className="text-sm font-medium">Find by donor or honoree name</label><Input id="find-donor" maxLength={120} value={name} onChange={event => setName(event.target.value)} /></div>
      <Button type="submit" variant="outline">Search</Button>{search && <Button type="button" variant="ghost" onClick={() => { setName(''); setSearch(''); }}>Clear</Button>}
    </form>
    {query.isPending && <p role="status">Loading donations…</p>}
    {query.isError && <p role="alert">Donations couldn’t be loaded. <Button variant="link" onClick={() => query.refetch()}>Try again</Button></p>}
    {!query.isPending && !query.isError && !rows.length && <p>{search ? 'No donations match that name and status.' : status === 'paid' ? 'No confirmed online donations yet.' : status === 'pending' ? 'No pending checkouts.' : 'No online donation activity yet.'}</p>}
    {rows.length > 0 && <Table>
      <TableHeader><TableRow>{columns.map(column => <TableHead key={column}>{column}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{rows.map(row => <TableRow key={row.id}>
        <TableCell>{row.donor_name || 'Not recorded'}</TableCell><TableCell>{row.honoree_name || '—'}</TableCell>
        <TableCell className="whitespace-nowrap">{date.format(new Date(row.confirmed_at || row.created_date))}<span className="block text-xs text-muted-foreground">{row.confirmed_at ? 'Confirmed' : 'Started'}</span></TableCell>
        <TableCell>{row.plot_numbers ? <>Grave preservation<br />Plot: {row.plot_numbers}</> : 'General cemetery care and grave preservation'}</TableCell>
        <TableCell>{money.format(row.amount_cents / 100)}</TableCell><TableCell>{row.status === 'paid' ? 'Paid' : 'Pending'}</TableCell>
        <TableCell><DonationReceiptStatus donation={row} /></TableCell>
      </TableRow>)}</TableBody>
    </Table>}
    {query.hasNextPage && <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button>}
  </div>;
}