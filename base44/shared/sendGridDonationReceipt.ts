import { secrets } from 'base44:runtime';

import { getBrevoConfig, sendBrevoEmail } from './brevoEmail.ts';

const SUBJECT = 'Your Union Springs Cemetery donation receipt';

export async function sendDonationReceiptEmail(email, { reference, designation, receivedOn, amount, historyUrl = '', sample = false }) {
  const brevo = getBrevoConfig();
  if (sample && !brevo) throw new Error('Brevo is not configured.');
  const history = sample ? null : new URL(historyUrl);
  const historyInstructions = !history ? 'A real receipt includes private donation history instructions.' : brevo && history
    ? `To view your donation history and print your official acknowledgment without signing in, copy the line below into your browser’s address bar (including the code after #), then remove the space after #:\n${history.origin}${history.pathname}# ${history.hash.slice(1)}`
    : `View your donation history and print or save your official acknowledgment (no sign-in required):\n${historyUrl}`;
  const text = [
    ...(sample ? ['Sample receipt for an email delivery test. No payment was made. Not valid for tax or accounting records.'] : []),
    'Thank you for your donation',
    sample ? 'The details below are examples only.' : 'Union Springs Cemetery Association has confirmed your gift.', 
    `Receipt reference: ${reference}\nDesignation: ${designation}\nDate: ${receivedOn}\nDonation amount: ${amount}`,
    historyInstructions,
    ...(!sample ? ['This private link expires in 30 days. Anyone with the link can see confirmed online gifts associated with this checkout email, so please do not share it.'] : []),
    'No goods or services were provided in exchange for this donation. Gifts for the cemetery as a whole may be deductible if eligible. Contributions for the perpetual care of a specific lot or crypt are not deductible under federal cemetery contribution rules. This receipt does not establish deductibility.',
  ].join('\n\n');
  if (brevo) {
    const status = await sendBrevoEmail(brevo, {
      to: email, subject: sample ? `[SAMPLE] ${SUBJECT}` : SUBJECT, text,
      tags: sample ? [] : [`donation-receipt-${reference}`],
    });
    if (status !== 201) throw new Error(`Brevo rejected the donation receipt (HTTP ${status})`);
    return;
  }
  const key = secrets.get('SENDGRID_API_KEY')?.trim();
  const from = secrets.get('SENDGRID_FROM_EMAIL')?.trim();
  if (!key || !from) throw new Error('SendGrid receipt sender is not configured');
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