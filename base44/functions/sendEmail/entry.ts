import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';
import { getBrevoConfig, sendBrevoEmail } from '../../shared/brevoEmail.ts';

const ADMIN_ROLES = ['admin', 'President', 'Vice President', 'Legal', 'Treasurer', 'Secretary', 'Caretaker', 'Administrator'];

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    
    const user = await base44.auth.me().catch(error => error.status === 401 ? null : Promise.reject(error));
    if (!user) return Response.json({ error: 'Sign in to send email.' }, { status: 401 });
    if (user && !ADMIN_ROLES.includes(user.role)) { return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 }); }
    

    function renderTemplate(str, vars) {
      const text = String(str || '').replace(/\{\{\s*([\w.]+)\?\s*\}\}([\s\S]*?)\{\{\/\s*\1\?\s*\}\}/g, (_, k, inner) => String(vars[k] ?? '').trim() ? inner : '');
      return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (token, k) => Object.hasOwn(vars, k) && ['string', 'number'].includes(typeof vars[k]) && String(vars[k]).trim() ? String(vars[k]).trim() : token);
    }

    const payloadIn = await req.json().catch(() => null);
    const { to, subject, body, template_id, template_key, variables, from_name } = payloadIn || {};
    if (typeof to !== 'string' || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to.trim())) {
      return Response.json({ error: 'Enter one valid recipient email address.' }, { status: 400 });
    }
    if ((!subject || !body) && !template_id && !template_key) {
      return Response.json({ error: 'Provide a subject and message or select an email template.' }, { status: 400 });
    }

    const apiKey = Deno.env.get('SENDGRID_API_KEY');
          const fromEmail = Deno.env.get('SENDGRID_FROM_EMAIL');
          const defaultFromName = 'Union Springs Cemetery';
          const vars = variables && typeof variables === 'object' ? variables : {};
          let finalSubject = subject || '';
          let finalBody = body || '';
          if ((!finalSubject || !finalBody) && (template_id || template_key)) {
            let tpl = null;
            if (template_id) {
              const arr = await base44.asServiceRole.entities.EmailTemplate.filter({ id: template_id });
              tpl = arr?.[0] || null;
            } else if (template_key) {
              const arr = await base44.asServiceRole.entities.EmailTemplate.filter({ key: template_key, is_active: { $ne: false } }, '-updated_date', 1);
              tpl = arr?.[0] || null;
            }
            if (!tpl) {
              return Response.json({ error: 'Template not found' }, { status: 404 });
            }
            if (tpl.is_active === false) {
              return Response.json({ error: 'Template inactive' }, { status: 400 });
            }
            finalSubject = renderTemplate(String(tpl.subject || ''), vars);
            finalBody = renderTemplate(String(tpl.body || ''), vars);
          }
          const effectiveFromName = typeof from_name === 'string' && from_name.trim() ? from_name.trim() : defaultFromName;

          const incomplete = value => typeof value !== 'string' || !value.trim() || /\{\{[^{}]*\}\}/.test(value);
          if (incomplete(finalSubject) || incomplete(finalBody) || /[\r\n]/.test(finalSubject)) {
          return Response.json({ error: 'Complete the subject, message and all required template fields before sending.' }, { status: 400 });
          }
          const brevo = getBrevoConfig();
          if (brevo) {
            const status = await sendBrevoEmail(brevo, { to: to.trim(), subject: finalSubject, text: finalBody, fromName: effectiveFromName });
            if (status === 201) return Response.json({ success: true });
            console.error('Brevo rejected the send:', status);
            const error = status === 401 || status === 403
              ? 'Brevo rejected the sending credentials or sender. Check the configuration before retrying.'
              : 'Brevo did not accept this message. Check the sender configuration and try again.';
            return Response.json({ success: false, error }, { status: 502 });
          }
          if (!apiKey || !fromEmail) {
      return Response.json({ error: 'SendGrid not configured' }, { status: 500 });
    }

    const payload = {
      personalizations: [
        {
          to: [{ email: String(to).trim() }],
        },
      ],
      from: { email: fromEmail, name: effectiveFromName },
      reply_to: { email: fromEmail },
      subject: String(finalSubject),
      content: [
        {
          type: 'text/plain',
          value: String(finalBody),
        },
      ],
    };

    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) {
      console.error('Email provider rejected the send:', res.status);
      const error = res.status === 401 || res.status === 403
        ? 'The email provider rejected the sending credentials or sender. Contact the administrator before retrying.'
        : 'The email provider did not accept this message. Check the sender configuration and try again.';
      return Response.json({ success: false, error }, { status: 502 });
      }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Email send could not be confirmed:', error.status ?? error.name);
    return Response.json({ error: 'Could not confirm the send. Check before resending to avoid duplicates.' }, { status: 500 });
  }
}