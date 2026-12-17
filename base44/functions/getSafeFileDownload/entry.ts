import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { scanDocument } from '../../shared/documentScan.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.email) return Response.json({error:'Unauthorized'}, {status:401});
    const {file_uri, reservationId} = await req.json().catch(() => ({}));
    if (typeof file_uri !== 'string' || !file_uri) return Response.json({error:'File required'}, {status:400});
    const service = base44.asServiceRole;
    if (user.role !== 'admin') {
      const portraits = await service.entities.Deceased.filter({portrait_uri:file_uri}, '-created_date', 1);
      if (portraits.length) return Response.json({error:'Forbidden'}, {status:403});
      let allowed = false;
      if (typeof reservationId === 'string' && reservationId) {
        const [reservation] = await base44.entities.NewPlotReservation.filter({id:reservationId, requester_email:user.email}, '-created_date', 1);
        allowed = reservation?.signed_documents?.some(d => d.file_uri === file_uri);
      } else {
        const [members, employees] = await Promise.all([
          base44.entities.Member.filter({email_primary:user.email}, '-created_date', 1),
          service.entities.Employee.filter({email:user.email, status:'active'}, '-created_date', 2)
        ]);
        allowed = members[0]?.documents?.some(d => d.file_uri === file_uri || d.signature_file_uri === file_uri) ||
          (employees.length === 1 && employees[0].documents?.some(d => d.file_uri === file_uri));
      }
      if (!allowed) return Response.json({error:'Forbidden'}, {status:403});
    }
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '';
    const ua = req.headers.get('user-agent') || '';
    const {clean, threats, scanJson} = await scanDocument(service, file_uri);

    if (!clean) {
      // Log event
      try {
        await base44.asServiceRole.entities.SecurityEvent.create({
          event_type: 'file_download_blocked',
          severity: 'critical',
          message: `Blocked download due to threats: ${threats.join(', ')}`,
          ip_address: ip,
          user_agent: ua,
          user_email: user.email,
          route: 'functions/getSafeFileDownload',
          details: { file_uri, cloudmersive: scanJson, threats }
        });

        // Notify admins (system-wide notification)
        await base44.asServiceRole.entities.Notification.create({
          message: `Security Alert: Blocked infected file download for user ${user.email}`,
          type: 'alert',
          is_read: false,
          user_email: null,
          related_entity_type: 'document'
        });

        // Optional email to configured recipients in NotificationSettings
        const settings = await base44.asServiceRole.entities.NotificationSettings.list();
        const emails = Array.isArray(settings?.[0]?.email_recipients) ? settings[0].email_recipients : [];
        for (const to of emails) {
          try {
            await base44.asServiceRole.integrations.Core.SendEmail({
              to,
              subject: 'Security Alert: Infected file download blocked',
              body: `The system blocked a file download.\nUser: ${user.email}\nThreats: ${threats.join(', ')}\nTime: ${new Date().toISOString()}`
            });
          } catch (_) {}
        }
      } catch (_e) {}

      return Response.json({ error: 'File blocked due to detected threats', threats }, { status: 403 });
    }

    // Clean: provide signed URL for the client
    const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in: 300 });
    return Response.json({ signed_url });
  } catch (error) {
    return Response.json({error:'File unavailable or scan incomplete'}, {status:503});
  }
}