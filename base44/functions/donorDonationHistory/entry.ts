import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { hashHistoryToken, isReceiptEligible, matchesPaidPurchase, receiptDetails } from '../../shared/donationHistoryAccess.ts';

export default async function(req: Request): Promise<Response> {
  const respond = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return respond({ error: 'Method not allowed' }, 405);
  const { token, cursor } = await req.json().catch(() => null) ?? {};
  if (typeof token !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token)) return respond({ status: 'invalid' }, 400);
  if (cursor != null && (typeof cursor !== 'string' || cursor.length > 4096)) return respond({ status: 'invalid' }, 400);
  try {
    const service = createClientFromRequest(req).asServiceRole;
    const [anchor] = await service.entities.Donation.filter({ history_token_hash: await hashHistoryToken(token), live_confirmed: true, status: 'paid' }, '-created_date', 1);
    if (!anchor || !(Date.parse(anchor.history_expires_at) > Date.now())) return respond({ status: 'invalid' });
    const { items: anchors } = await service.payments.listPurchases({ checkout_id: anchor.checkout_id });
    const buyer = anchors.find(p => p.checkout_id === anchor.checkout_id)?.buyer_email?.trim();
    if (!buyer) return respond({ status: 'invalid' });
    const page = await service.payments.listPurchases({ buyer_email: buyer, cursor: cursor ?? undefined, limit: 25 });
    const purchases = new Map(page.items.filter(p => p.status === 'paid' && p.buyer_email?.trim().toLowerCase() === buyer.toLowerCase()).map(p => [p.checkout_id, p]));
    const rows = purchases.size ? await service.entities.Donation.filter({ checkout_id: { $in: [...purchases.keys()] }, status: 'paid' }, '-confirmed_at', 25) : [];
    const items = rows.filter(row => isReceiptEligible(row) && matchesPaidPurchase(row, purchases.get(row.checkout_id))).map(receiptDetails);
    return respond({ status: 'ok', items, nextCursor: page.next_cursor });
  } catch {
    return respond({ error: 'Donation history is temporarily unavailable' }, 502);
  }
}