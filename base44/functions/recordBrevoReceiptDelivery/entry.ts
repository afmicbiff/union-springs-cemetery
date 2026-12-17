import { timingSafeEqual } from 'node:crypto';
import { secrets } from 'base44:runtime';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const priority = new Map([['deferred', 1], ['softbounce', 2], ['hardbounce', 3], ['invalid', 4], ['blocked', 5], ['delivered', 6]]);

export default async function(req: Request): Promise<Response> {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const expected = secrets.get('BREVO_RECEIPT_WEBHOOK_TOKEN')?.trim();
  const provided = req.headers.get('X-Brevo-Receipt-Token') || '';
  if (!expected || expected.length < 32) return new Response(null, { status: 503 });
  const encoder = new TextEncoder();
  const a = encoder.encode(expected), b = encoder.encode(provided);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response(null, { status: 401 });

  const data = await req.json().catch(() => null);
  if (!data || typeof data.event !== 'string') return new Response(null, { status: 400 });
  const event = data.event.toLowerCase().replace(/[_ -]/g, '');
  const rank = priority.get(event);
  const tags = Array.isArray(data.tags) ? data.tags : [data.tag];
  const matches = tags.map(tag => typeof tag === 'string' && /^donation-receipt-([a-zA-Z0-9_-]{16,80})$/.exec(tag)).filter(Boolean);
  if (!rank || matches.length !== 1) return new Response(null, { status: 204 });
  const seconds = Number(data.ts_event || data.ts || Math.floor(Number(data.ts_epoch) / 1000));
  if (!Number.isSafeInteger(seconds) || seconds <= 0 || seconds > Math.floor(Date.now() / 1000) + 600) return new Response(null, { status: 400 });
  const order = seconds * 10 + rank;
  const service = createClientFromRequest(req).asServiceRole;
  try {
    await service.entities.Donation.updateMany({
      id: matches[0][1], status: 'paid', live_confirmed: true,
      receipt_status: { $in: ['sent', 'sending', 'failed'] },
      $or: [{ receipt_delivery_order: { $exists: false } }, { receipt_delivery_order: { $lt: order } }],
      ...(rank < 3 ? { receipt_delivery_event: { $nin: ['delivered', 'hardbounce', 'invalid', 'blocked'] } } : {}),
    }, { $set: { receipt_delivery_event: event, receipt_delivery_order: order } });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}