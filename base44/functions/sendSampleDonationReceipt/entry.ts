import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { getBrevoConfig } from '../../shared/brevoEmail.ts';
import { sendDonationReceiptEmail } from '../../shared/sendGridDonationReceipt.ts';

export default async function(req: Request): Promise<Response> {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed.' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(e => e.status === 401 ? null : Promise.reject(e));
    if (user?.role !== 'admin') return Response.json({ error: 'Only administrators can send a sample receipt.' }, { status: 403 });
    const body = await req.json().catch(() => null);
    if (body?.sendSample !== true) return Response.json({ error: 'No sample was requested.' }, { status: 400 });
    const email = user.email?.trim();
    if (!email || email.length > 254 || !/^[^\s,;@<>]+@[^\s,;@<>]+\.[^\s,;@<>]+$/.test(email)) {
      return Response.json({ error: 'Your account does not have a valid email address.' }, { status: 400 });
    }
    if (!getBrevoConfig()) return Response.json({ error: 'Brevo is not configured. Check the API key and sender settings.' }, { status: 503 });
    try {
      await sendDonationReceiptEmail(email, {
        sample: true,
        reference: 'SAMPLE',
        amount: '$50.00',
        designation: 'General cemetery care and grave preservation',
        receivedOn: new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'America/Chicago' }).format(new Date()),
      });
    } catch {
      return Response.json({ error: 'Could not confirm that Brevo accepted the sample. Check Brevo’s Transactional Logs before retrying.' }, { status: 502 });
    }
    return Response.json({ accepted: true });
  } catch {
    return Response.json({ error: 'Could not send the sample receipt right now.' }, { status: 500 });
  }
}