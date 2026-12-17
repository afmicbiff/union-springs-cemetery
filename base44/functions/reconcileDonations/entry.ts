import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { verifyDonation } from '../../shared/verifyDonation.ts';
import { deliverDonationReceipt } from '../../shared/donationReceipt.ts';

export default async function(req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me().catch(e => e.status === 401 ? null : Promise.reject(e));
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
  const { amountCents, sendReceipts } = (await req.json().catch(() => null)) ?? {};
  if (!Number.isSafeInteger(amountCents) || amountCents < 50) return Response.json({ error: 'Invalid payment amount' }, { status: 400 });
  const service = base44.asServiceRole;
  const query = sendReceipts === true
    ? { amount_cents: amountCents, $or: [{ status: 'pending' }, { status: 'paid', receipt_status: 'pending' }] }
    : { status: 'pending', amount_cents: amountCents };
  const processDonation = async row => {
    const { items } = await service.payments.listPurchases({ checkout_id: row.checkout_id });
    const purchase = items?.[0];
    if (!purchase) return;
    const verified = await verifyDonation(service, row, purchase);
    if (verified.status === 'paid' && sendReceipts === true) {
      const delivery = await deliverDonationReceipt(service, row, purchase, row.confirmed_at || new Date().toISOString());
      if (delivery === 'failed' || delivery === 'no_email') throw new Error('Donation receipt could not be sent');
    }
  };
  let cursor;
  let checked = 0;
  let failures = 0;
  do {
    const page = await service.entities.Donation.filter(query, { limit: 50, sort: '-created_date', cursor });
    for (let i = 0; i < page.items.length; i += 5) {
      const results = await Promise.allSettled(page.items.slice(i, i + 5).map(processDonation));
      checked += results.length;
      failures += results.filter(result => result.status === 'rejected').length;
    }
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return Response.json({ checked, failures }, { status: failures ? 502 : 200 });
}