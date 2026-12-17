import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { scanDocument } from '../../shared/documentScan.ts';

async function scanFileFromUri(base44, fileUri, context, user, req) {
  const { clean, threats, scanJson } = await scanDocument(base44.asServiceRole, fileUri);
  const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '';
  const ua = req.headers.get('user-agent') || '';

  // Log SecurityEvent
  try {
    await base44.asServiceRole.entities.SecurityEvent.create({
      event_type: 'file_scan',
      severity: clean ? 'info' : 'critical',
      message: clean ? `File scan clean (${context || 'unspecified'})` : `Threats detected: ${threats.join(', ')}`,
      ip_address: ip,
      user_agent: ua,
      user_email: user?.email || null,
      route: 'functions/scanFileForVirus',
      details: { context, file_uri: fileUri, cloudmersive: scanJson, threats }
    });

    if (!clean) {
      // Create alert notification for admins
      await base44.asServiceRole.entities.Notification.create({
        message: `Security Alert: Infected file detected during ${context || 'operation'} for user ${user?.email || 'unknown'}`,
        type: 'alert',
        is_read: false,
        user_email: null,
        related_entity_type: 'document'
      });
      // Email configured recipients
      const settings = await base44.asServiceRole.entities.NotificationSettings.list();
      const emails = Array.isArray(settings?.[0]?.email_recipients) ? settings[0].email_recipients : [];
      for (const to of emails) {
        try {
          await base44.asServiceRole.integrations.Core.SendEmail({
            to,
            subject: 'Security Alert: Infected file detected',
            body: `The system detected an infected file during ${context || 'an operation'}.\nUser: ${user?.email || 'unknown'}\nThreats: ${threats.join(', ')}\nFile: ${fileUri}\nTime: ${new Date().toISOString()}`
          });
        } catch (_) {}
      }
    }
  } catch (_e) {}

  return { clean, threats, raw: scanJson };
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({error:'Unauthorized'}, {status:401});
    const {file_uri,context} = await req.json().catch(() => ({}));
    if (typeof file_uri !== 'string' || !file_uri) return Response.json({error:'File required'}, {status:400});
    const source = user.role === 'admin' ? String(context || 'upload').slice(0,50) : 'portal upload';
    const {clean} = await scanFileFromUri(base44,file_uri,source,user,req);
    return Response.json({clean});
  } catch {
    return Response.json({error:'Could not complete file scan. Please retry.'}, {status:503});
  }
}