import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { z } from 'npm:zod@4.6.7';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);

    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204 });
    }

    const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '';
    const ua = req.headers.get('user-agent') || '';

    const body = await req.json();
    const Schema = z.object({
      name: z.string().min(2).max(120),
      email: z.string().email(),
      subject: z.string().max(200).optional().nullable(),
      message: z.string().min(10).max(5000)
    });

    const result = Schema.safeParse(body);
    if (!result.success) return Response.json({error:'Validation failed'}, {status:400});
    const { name, email, subject, message } = result.data;
    const recent = await base44.asServiceRole.entities.Message.filter({type:'inquiry', created_date:{$gte:new Date(Date.now()-60000).toISOString()}}, '-created_date', 20);
    if (recent.length >= 20 || recent.filter(m=>m.sender_email?.toLowerCase() === email.toLowerCase()).length >= 3) return Response.json({error:'Please wait before sending another inquiry.'},{status:429});

    // Create thread + message for Communication Center Inbox (recipient ADMIN)
    const threadId = crypto.randomUUID();
    const newMsg = await base44.asServiceRole.entities.Message.create({
      sender_email: email,
      recipient_email: 'ADMIN',
      subject: subject || 'General Inquiry',
      body: message,
      thread_id: threadId,
      type: 'inquiry',
      is_read: false
    });

    // Create an in-app notification for admins
    await base44.asServiceRole.entities.Notification.create({
      message: `New Contact Inquiry: ${subject || 'General Inquiry'} from ${name} (${email})`,
      type: 'message',
      is_read: false,
      user_email: null,
      related_entity_type: 'message',
      related_entity_id: newMsg.id,
      link: '/admin?tab=communication',
      created_at: new Date().toISOString()
    });

    // Email the admin
    const adminEmail = 'office@unionsprings.com';
    await base44.asServiceRole.integrations.Core.SendEmail({
      to: adminEmail, subject:'New cemetery contact inquiry',
      text:'A visitor submitted an inquiry. Open the Communication Center inbox to review and reply.'
    }).catch(console.error);
    return Response.json({ success: true });
  } catch (error) {
    const isValidation = error && (error.name === 'ZodError' || (typeof error.format === 'function' && Array.isArray(error.issues)));
    try {
      const base44 = createClientFromRequest(req);
      const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || '';
      const ua = req.headers.get('user-agent') || '';
      await base44.asServiceRole.entities.SecurityEvent.create({
        event_type: isValidation ? 'contact_form_validation_error' : 'contact_form_error',
        severity: isValidation ? 'low' : 'medium',
        message: error.message || (isValidation ? 'Validation error' : 'Contact form error'),
        ip_address: ip,
        user_agent: ua,
        route: 'functions/submitContactForm',
        details: isValidation ? { issues: error.issues } : {}
      });
    } catch (_) {}

    console.error('Contact form error:', error);
    if (isValidation) {
      return Response.json({ error: 'Validation failed', issues: error.issues }, { status: 400 });
    }
    return Response.json({ error: error.message || 'Failed to send message' }, { status: 500 });
  }
}