import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { donationsEnabled } from '../../shared/donationSettings.ts';
import { verifyDonation } from '../../shared/verifyDonation.ts';

export default async function(req: Request): Promise<Response> {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  const input = await req.json().catch(() => null);
  if (input?.availability === true) return Response.json({ enabled: donationsEnabled });
  const code = input?.receipt;
  const respond = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
  if (typeof code !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(code)) {
    return respond({ status: 'not_found' }, 400);
  }
  try {
    const service = createClientFromRequest(req).asServiceRole;
    const [donation] = await service.entities.Donation.filter({ receipt_code: code }, '-created_date', 1);
    if (!donation) return respond({ status: 'not_found' });
    return respond(await verifyDonation(service, donation));
  } catch {
    return respond({ error: 'Payment could not be verified right now' }, 502);
  }
}