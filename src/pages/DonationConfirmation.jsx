import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import DonationReceiptButton from '@/components/donations/DonationReceiptButton';

export default function DonationConfirmation() {
  const [params] = useSearchParams();
  const receipt = params.get('receipt');
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['donation-confirmation', receipt],
    queryFn: async () => (await base44.functions.invoke('confirmDonation', { receipt })).data,
    enabled: Boolean(receipt), retry: false, refetchOnWindowFocus: false, gcTime: 0,
  });
  const paid = !isError && data?.status === 'paid';
  const pending = data?.status === 'pending';
  const amount = paid ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(data.amountCents / 100) : null;
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-8">
      <div className="space-y-4 rounded-lg border border-stone-300 bg-card p-6 text-card-foreground sm:p-8">
        <h1 className="font-semibold">{paid ? 'Thank you for supporting Union Springs Cemetery' : 'Donation confirmation'}</h1>
        {paid ? <dl className="space-y-3" aria-live="polite">
          <div><dt className="text-sm text-muted-foreground">Amount paid</dt><dd className="text-2xl font-semibold">{amount}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Purpose</dt><dd>{data.plotNumbers ? 'Grave preservation' : 'General cemetery care and grave preservation'}</dd></div>
          {data.plotNumbers && <div><dt className="text-sm text-muted-foreground">Plot number(s)</dt><dd className="break-words">{data.plotNumbers}</dd></div>}
          {data.honoreeName && <div><dt className="text-sm text-muted-foreground">In honor or memory of</dt><dd className="break-words">{data.honoreeName}</dd></div>}
          {data.paymentReference && <div><dt className="text-sm text-muted-foreground">Payment reference</dt><dd className="break-all">{data.paymentReference}</dd></div>}
        </dl> : <p role="status">{isFetching ? 'Checking your payment…' : isError ? 'We couldn’t verify the payment right now. If you paid, check again before making another donation.' : pending ? 'Your payment is not confirmed yet. If you completed checkout, check again shortly before making another donation.' : data?.status === 'not_paid' ? 'This payment was not completed.' : 'No donation receipt was found.'}</p>}
        {paid && <p className="text-sm text-muted-foreground">Keep this confirmation for your records. {data.plotNumbers ? 'Gifts for perpetual care of a specific lot or crypt are not deductible under federal cemetery contribution rules.' : 'Gifts for care of the cemetery as a whole may qualify for a federal charitable deduction if eligible. Ask your tax adviser.'}</p>}
        {paid && !data.document && <p className="text-sm text-muted-foreground">If this was a live payment, your official receipt and donation history will be available once processing finishes.</p>}
        <div className="flex flex-wrap gap-3">
          {paid && data.document && <DonationReceiptButton receipt={data.document} />}
          {receipt && (pending || isError || (paid && !data.document)) && <Button disabled={isFetching} onClick={() => refetch()}>Check payment again</Button>}
          <Button asChild variant="outline"><Link to="/Donate">Back to Donate</Link></Button>
        </div>
      </div>
    </div>
  );
}