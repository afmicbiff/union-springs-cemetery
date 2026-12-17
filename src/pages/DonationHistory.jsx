import { Link, useLocation } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import DonationReceiptButton, { receiptAmount, receiptDate } from '@/components/donations/DonationReceiptButton';

export default function DonationHistory() {
  const token = useLocation().hash.slice(1);
  const valid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token);
  const history = useInfiniteQuery({
    queryKey: ['private-donation-history', token], enabled: valid, initialPageParam: undefined,
    queryFn: async ({ pageParam }) => (await base44.functions.invoke('donorDonationHistory', { token, cursor: pageParam })).data,
    getNextPageParam: page => page.nextCursor ?? undefined,
    retry: false, refetchOnWindowFocus: false, gcTime: 0,
  });
  const pages = history.data?.pages ?? [];
  const unavailable = !valid || pages.some(page => page.status === 'invalid');
  const receipts = unavailable ? [] : pages.flatMap(page => page.items ?? []);
  return <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-12 sm:px-8">
    <div><h1 className="font-semibold">Your donation history</h1><p className="mt-2 text-muted-foreground">View confirmed online gifts made with the email address used at checkout. Keep this link private.</p></div>
    {unavailable && <p role="status">This private link is missing, invalid, or expired. Open a recent donation confirmation email or <Link to="/Contact" className="underline">contact the cemetery</Link> for help.</p>}
    {valid && history.isPending && <p role="status">Loading your donations…</p>}
    {!unavailable && history.isError && <p role="alert">Donation history couldn’t be loaded. <Button variant="link" onClick={() => history.refetch()}>Try again</Button></p>}
    {!unavailable && !history.isError && !history.isPending && !receipts.length && !history.hasNextPage && <p>No confirmed online gifts are available for this link.</p>}
    {receipts.length > 0 && <ul className="space-y-3">{receipts.map(receipt => <li key={receipt.reference} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-5">
      <div className="min-w-0"><p className="font-semibold">{receiptAmount(receipt.amountCents)} · {receiptDate(receipt.confirmedAt)}</p><p className="break-words text-sm text-muted-foreground">{receipt.donorName} · {receipt.plotSpecific ? 'Specific grave preservation' : 'General cemetery care'}</p></div>
      <DonationReceiptButton receipt={receipt} />
    </li>)}</ul>}
    {!unavailable && history.hasNextPage && <Button variant="outline" disabled={history.isFetchingNextPage} onClick={() => history.fetchNextPage()}>{history.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button>}
  </div>;
}