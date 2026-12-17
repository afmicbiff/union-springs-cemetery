import { useState } from 'react';
import { Button } from '@/components/ui/button';

export const receiptAmount = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export const receiptDate = date => new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'America/Chicago' }).format(new Date(date));

export default function DonationReceiptButton({ receipt }) {
  const [blocked, setBlocked] = useState(false);
  function openReceipt() {
    const tab = window.open('', '_blank');
    if (!tab) { setBlocked(true); return; }
    setBlocked(false);
    tab.opener = null;
    const { document: doc } = tab;
    doc.title = 'Donation receipt | Union Springs Cemetery Association';
    const css = doc.createElement('style');
    css.textContent = 'body{max-width:42rem;margin:3rem auto;padding:0 1rem;font:16px/1.55 system-ui,sans-serif;color:#222}h1{line-height:1.15}dt{font-weight:bold}dd{margin:0 0 1rem;overflow-wrap:anywhere}button{padding:.5rem 1rem}@media print{body{margin:0}button{display:none}}';
    doc.head.append(css);
    const add = (tag, text, parent = doc.body) => {
      const el = doc.createElement(tag);
      el.textContent = text;
      parent.append(el);
      return el;
    };
    add('h1', 'Charitable contribution acknowledgment');
    add('p', 'Union Springs Cemetery Association · 1311 Fire Tower Road, Shongaloo, LA 71072');
    const details = add('dl', '');
    for (const [label, value] of [['Donor', receipt.donorName], ['Amount received', receiptAmount(receipt.amountCents)], ['Date confirmed', receiptDate(receipt.confirmedAt)], ['Receipt reference', receipt.reference], ['Designation', receipt.plotSpecific ? 'Specific grave preservation' : 'General cemetery care']]) {
      add('dt', label, details);
      add('dd', value, details);
    }
    add('p', 'Union Springs Cemetery Association gratefully acknowledges receipt of the contribution listed above. No goods or services were provided in exchange for this contribution.');
    add('p', receipt.plotSpecific ? 'Contributions for the perpetual care of a specific lot or crypt are not federally tax-deductible.' : 'Gifts for care of the cemetery as a whole may qualify for a federal charitable deduction. Please retain this acknowledgment for your records and consult your tax adviser.');
    add('button', 'Print or save as PDF').onclick = () => tab.print();
  }
  return <div><Button type="button" onClick={openReceipt}>Open receipt</Button>{blocked && <p role="alert" className="mt-2 text-sm">Allow pop-ups to open your receipt, then try again.</p>}</div>;
}