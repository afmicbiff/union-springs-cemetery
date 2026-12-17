import { isReceiptEligible, matchesPaidPurchase, receiptDetails } from './donationHistoryAccess.ts';

export async function verifyDonation(service, donation, verifiedPurchase?) {
  const purchase = verifiedPurchase ?? (await service.payments.listPurchases({ checkout_id: donation.checkout_id })).items?.[0];
  if (!purchase || purchase.status === 'pending') return { status: 'pending' };
  if (!matchesPaidPurchase(donation, purchase)) return { status: 'not_paid' };
  if (donation.status !== 'paid') {
    await service.entities.Donation.update(donation.id, { status: 'paid', confirmed_at: new Date().toISOString() });
  }
  return { status: 'paid', amountCents: donation.amount_cents, plotNumbers: donation.plot_numbers,
    honoreeName: donation.honoree_name, paymentReference: purchase.payment_id ?? null,
    document: isReceiptEligible(donation) ? receiptDetails(donation) : null };
}