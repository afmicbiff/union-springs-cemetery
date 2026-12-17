import { hashHistoryToken } from './donationHistoryAccess.ts';
import { sendDonationReceiptEmail } from './sendGridDonationReceipt.ts';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'America/Chicago' });

export async function deliverDonationReceipt(service, row, purchase, confirmationDate) {
  if (row.receipt_status !== 'pending') return 'skipped';
  const email = purchase.buyer_email?.trim();
  const validEmail = typeof email === 'string' && email.length <= 254 && /^[^\s,;@<>]+@[^\s,;@<>]+\.[^\s,;@<>]+$/.test(email);
  const token = validEmail ? crypto.randomUUID() : null;
  const history = token ? {
    history_token_hash: await hashHistoryToken(token),
    history_expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
  } : {};
  const claim = await service.entities.Donation.updateMany({ id: row.id, status: 'paid', receipt_status: 'pending' }, {
    $set: { receipt_status: validEmail ? 'sending' : 'no_email', live_confirmed: true, ...history },
  });
  if (claim.updated !== 1) return 'skipped';
  if (!validEmail) return 'no_email';
  let status = 'failed';
  try {
    await sendDonationReceiptEmail(email, {
      reference: row.id,
      designation: row.plot_numbers ? 'Grave preservation donation' : 'General cemetery care and grave preservation',
      receivedOn: date.format(new Date(confirmationDate)),
      amount: money.format(row.amount_cents / 100),
      historyUrl: `https://unionspringscemetery.com/DonationHistory#${token}`,
    });
    status = 'sent';
  } catch {
    // Do not retry an ambiguous send automatically; the provider may have accepted it.
  }
  await service.entities.Donation.update(row.id, { receipt_status: status });
  return status;
}