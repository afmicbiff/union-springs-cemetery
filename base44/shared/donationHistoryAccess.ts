export async function hashHistoryToken(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function receiptDetails(row) {
  return {
    reference: row.id,
    donorName: row.donor_name || 'Name not recorded',
    amountCents: row.amount_cents,
    confirmedAt: row.confirmed_at,
    plotSpecific: Boolean(row.plot_numbers),
  };
}

export function isReceiptEligible(row) {
  return Boolean(row.confirmed_at && (row.live_confirmed === true || row.receipt_status === 'sent'));
}

export function matchesPaidPurchase(row, purchase) {
  return purchase?.status === 'paid' && purchase.checkout_id === row.checkout_id &&
    (!purchase.currency || purchase.currency.toLowerCase() === 'usd') &&
    (purchase.amount_total == null || purchase.amount_total === row.amount_cents);
}