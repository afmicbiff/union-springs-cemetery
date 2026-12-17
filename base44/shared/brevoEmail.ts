import { secrets } from 'base44:runtime';

// Keep the existing provider until Brevo has accepted the credentials and verified sender.
const BREVO_ENABLED = false;

export function getBrevoConfig() {
  if (!BREVO_ENABLED) return null;
  const key = secrets.get('BREVO_API_KEY')?.trim();
  const from = secrets.get('BREVO_FROM_EMAIL')?.trim();
  return key && from ? { key, from } : null;
}

// Return the provider status only. Never log credentials, recipients or message contents.
export async function sendBrevoEmail(config, { to, subject, text, fromName = 'Union Springs Cemetery' }) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': config.key, 'Content-Type': 'application/json', Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      sender: { email: config.from, name: fromName },
      replyTo: { email: config.from },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
  });
  await response.body?.cancel();
  return response.status;
}