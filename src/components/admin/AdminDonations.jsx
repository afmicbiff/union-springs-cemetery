import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'America/Chicago' });
const columns = ['Donor', 'In honor or memory of', 'Date', 'Purpose', 'Amount', 'Payment status'];

export default function AdminDonations() {
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const query = useInfiniteQuery({
    queryKey: ['admin-donations', search], initialPageParam: undefined,
    queryFn: ({ pageParam }) => {
      const regex = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const options = { limit: 30, sort: '-created_date', cursor: pageParam };
      return search ? base44.entities.Donation.filter({ $or: [{ donor_name: { $regex: regex, $options: 'i' } }, { honoree_name: { $regex: regex, $options: 'i' } }] }, options) : base44.entities.Donation.list(options);
    },
    getNextPageParam: page => page.has_more ? page.next_cursor : undefined,
  });
  const rows = query.data?.pages.flatMap(page => page.items) ?? [];
  return <div className="space-y-4 rounded-lg border bg-card p-4 text-card-foreground sm:p-6">
    <div><h2 className="font-semibold">Online donations</h2><p className="text-sm text-muted-foreground">Track donors, dedications, and payment status. Pending checkouts are not confirmed donations.</p></div>
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setSearch(name.trim()); }}>
      <div><label htmlFor="find-donor" className="text-sm font-medium">Find by donor or honoree name</label><Input id="find-donor" maxLength={120} value={name} onChange={event => setName(event.target.value)} /></div>
      <Button type="submit" variant="outline">Search</Button>{search && <Button type="button" variant="ghost" onClick={() => { setName(''); setSearch(''); }}>Clear</Button>}
    </form>
    {query.isPending && <p role="status">Loading donations…</p>}
    {query.isError && <p role="alert">Donations couldn’t be loaded. <Button variant="link" onClick={() => query.refetch()}>Try again</Button></p>}
    {!query.isPending && !query.isError && !rows.length && <p>{search ? 'No donations match that name.' : 'No online donations yet.'}</p>}
    {rows.length > 0 && <Table>
      <TableHeader><TableRow>{columns.map(column => <TableHead key={column}>{column}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{rows.map(row => <TableRow key={row.id}>
        <TableCell>{row.donor_name || 'Not recorded'}</TableCell><TableCell>{row.honoree_name || '—'}</TableCell>
        <TableCell className="whitespace-nowrap">{date.format(new Date(row.confirmed_at || row.created_date))}<span className="block text-xs text-muted-foreground">{row.confirmed_at ? 'Confirmed' : 'Started'}</span></TableCell>
        <TableCell>{row.plot_numbers ? <>Grave preservation<br />Plot: {row.plot_numbers}</> : 'General cemetery care and grave preservation'}</TableCell>
        <TableCell>{money.format(row.amount_cents / 100)}</TableCell><TableCell>{row.status === 'paid' ? 'Paid' : 'Pending'}</TableCell>
      </TableRow>)}</TableBody>
    </Table>}
    {query.hasNextPage && <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button>}
  </div>;
}