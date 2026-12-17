import { useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';

export default function SampleDonationReceiptButton() {
  const send = useMutation({
    retry: false,
    mutationFn: async () => {
      const { data } = await base44.functions.invoke('sendSampleDonationReceipt', { sendSample: true });
      if (!data?.accepted) throw new Error(data?.error || 'Could not confirm that Brevo accepted the sample.');
    },
  });

  return <div className="space-y-1">
    <Button type="button" variant="outline" disabled={send.isPending} onClick={() => send.mutate()}>
      {send.isPending ? 'Sending sample…' : 'Send sample receipt to me'}
    </Button>
    <p className="text-xs text-muted-foreground">Uses your signed-in email. No donation or charge is created.</p>
    {send.isSuccess && <p role="status" className="text-sm text-muted-foreground">Brevo accepted the sample. Check your inbox, spam folder, or Brevo’s Transactional Logs for delivery.</p>}
    {send.isError && <p role="alert" className="text-sm text-destructive">{send.error?.response?.data?.error || send.error?.message || 'Could not send the sample receipt.'}</p>}
  </div>;
}