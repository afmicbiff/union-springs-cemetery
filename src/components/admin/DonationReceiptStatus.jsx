import { Badge } from '@/components/ui/badge';

const failure = { hardbounce: 'Bounced', invalid: 'Invalid address', blocked: 'Blocked' };

export default function DonationReceiptStatus({ donation }) {
  if (donation.status !== 'paid') return <span className="text-muted-foreground">Not applicable</span>;
  const event = donation.receipt_delivery_event;
  const send = donation.receipt_status;
  if (event === 'delivered') return <Badge variant="outline" className="border-teal-600 text-teal-800 dark:text-teal-300">Delivered</Badge>;
  if (failure[event]) return <Badge variant="destructive">Failed · {failure[event]}</Badge>;
  if (event === 'deferred' || event === 'softbounce') return <Badge variant="secondary">Delivery delayed</Badge>;
  if (send === 'failed') return <Badge variant="destructive" title="The app could not confirm provider acceptance.">Send failed or unconfirmed</Badge>;
  if (send === 'no_email') return <Badge variant="destructive">Not sent · No valid email</Badge>;
  if (send === 'sent') return <Badge variant="secondary">Accepted · Delivery unconfirmed</Badge>;
  if (send === 'sending') return <Badge variant="secondary">Sending · Not confirmed</Badge>;
  return <Badge variant="outline">Not sent yet</Badge>;
}