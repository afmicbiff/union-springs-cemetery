import { secrets } from 'base44:runtime';

const SUBJECT = 'Your Union Springs Cemetery donation receipt';

export async function sendGridDonationReceipt(email, { reference, designation, receivedOn, amount, historyUrl }) {
  const key = secrets.get('SENDGRID_API_KEY')?.trim();
  const from = secrets.get('SENDGRID_FROM_EMAIL')?.trim();
  if (!key || !from) throw new Error('SendGrid receipt sender is not configured');
  const text = [
    'Thank you for your donation',
    'Union Springs Cemetery Association has confirmed your gift.',
    `Receipt reference: ${reference}\nDesignation: ${designation}\nDate: ${receivedOn}\nDonation amount: ${amount}`,
    `View your donation history and print or save your official acknowledgment (no sign-in required):\n${historyUrl}`,
    'This private link expires in 30 days. Anyone with the link can see confirmed online gifts associated with this checkout email, so please do not share it.',
    'No goods or services were provided in exchange for this donation. Gifts for the cemetery as a whole may be deductible if eligible. Contributions for the perpetual care of a specific lot or crypt are not deductible under federal cemetery contribution rules. This receipt does not establish deductibility.',
  ].join('\n\n');
  const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      personalizations: [{ to: [{ email }] }],
      from: { email: from, name: 'Union Springs Cemetery' },
      subject: SUBJECT,
      content: [{ type: 'text/plain', value: text }],
      // The history URL contains a private access token. Send it without tracking redirects.
      tracking_settings: { click_tracking: { enable: false, enable_text: false }, open_tracking: { enable: false } },
    }),
  });
  if (response.status !== 202) throw new Error(`SendGrid rejected the donation receipt (HTTP ${response.status})`);
}