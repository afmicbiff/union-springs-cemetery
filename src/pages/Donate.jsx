import { useState } from 'react';
import DonationIntroduction from '@/components/donations/DonationIntroduction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import useDonationCheckout from '@/components/donations/useDonationCheckout';
import DonationNames from '@/components/donations/DonationNames';

const amounts = [50, 100, 200, 400, 600, 800, 1000];
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 });

export default function Donate() {
  const [amount, setAmount] = useState(null);
  const [plot, setPlot] = useState('');
  const [custom, setCustom] = useState('');
  const [donor, setDonor] = useState('');
  const [honoree, setHonoree] = useState('');
  const designation = plot.trim();
  const [dollars, cents = ''] = custom.trim().split('.');
  const customCents = /^\d+(?:\.\d{0,2})?$/.test(custom.trim()) ? Number(dollars) * 100 + Number(cents.padEnd(2, '0')) : 0;
  const validCustom = Number.isSafeInteger(customCents) && customCents >= 50;
  const productId = amount === 'other' ? (validCustom ? `gift-custom-${customCents}` : null) : amount && `gift-${amount}`;
  const reviewAmount = amount === 'other' ? (validCustom ? customCents / 100 : null) : amount;
  const checkout = useDonationCheckout(productId, designation, donor.trim(), honoree.trim());
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8 sm:py-14">
      <DonationIntroduction />
      <div id="donation-form" tabIndex={-1} className="grid scroll-mt-24 items-start gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="space-y-6 rounded-lg border border-stone-300 bg-card p-5 text-card-foreground sm:p-7">
          <fieldset>
            <legend className="mb-1 text-lg font-semibold">Choose your donation amount</legend>
            <p className="mb-3 text-sm text-muted-foreground">One-time donation in US dollars</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[...amounts, 'other'].map(value => <label key={value} className="cursor-pointer">
                <input type="radio" name="donation-amount" checked={amount === value} onChange={() => setAmount(value)} className="peer sr-only" />
                <span className="block rounded-md border border-stone-300 px-2 py-3 text-center font-semibold hover:border-teal-700 peer-checked:border-teal-800 peer-checked:bg-teal-50 peer-checked:text-teal-900 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-700">{value === 'other' ? 'Other amount' : money.format(value)}</span>
              </label>)}
            </div>
          </fieldset>
          {amount === 'other' && <div>
            <label htmlFor="custom-gift" className="font-semibold">Enter an amount (USD)</label>
            <Input id="custom-gift" className="mt-2" inputMode="decimal" maxLength={19} value={custom} onChange={event => setCustom(event.target.value)} aria-describedby="custom-gift-help" />
            <p id="custom-gift-help" className="mt-2 text-sm text-muted-foreground">Minimum $0.50, with up to two decimal places.</p>
          </div>}
          <DonationNames donor={donor} setDonor={setDonor} honoree={honoree} setHonoree={setHonoree} />
          <div>
            <label htmlFor="donation-plots" className="font-semibold">Plot number(s) <span className="text-sm font-normal text-muted-foreground">(optional)</span></label>
            <Input id="donation-plots" className="mt-2" maxLength={160} value={plot} onChange={event => setPlot(event.target.value)} aria-describedby="donation-plots-help" />
            <p id="donation-plots-help" className="mt-2 text-sm text-muted-foreground">For grave preservation, enter the plot number(s) you’d like to reference.</p>
          </div>
        </div>
        <aside className="rounded-lg border border-stone-300 bg-card p-5 text-card-foreground sm:p-7" aria-labelledby="donation-summary">
          <h2 id="donation-summary" className="font-semibold">Review your donation</h2>
          <dl className="my-4 space-y-3" aria-live="polite"><div><dt className="text-sm text-muted-foreground">Donation amount</dt><dd className="text-2xl font-semibold">{reviewAmount === null ? 'Select or enter an amount' : money.format(reviewAmount)}</dd></div><div><dt className="text-sm text-muted-foreground">Purpose</dt><dd>{designation ? 'Grave preservation' : 'General cemetery care and grave preservation'}</dd></div>{designation && <div><dt className="text-sm text-muted-foreground">Plot number(s)</dt><dd className="break-words">{designation}</dd></div>}{honoree.trim() && <div><dt className="text-sm text-muted-foreground">In honor or memory of</dt><dd className="break-words">{honoree.trim()}</dd></div>}</dl>
          <p className="mb-4 text-sm text-muted-foreground" aria-live="polite">{designation ? 'Gifts for perpetual care of a specific lot or crypt are not deductible under federal cemetery contribution rules.' : 'Eligible gifts for the care of the cemetery as a whole may be tax-deductible. Keep your receipt for your records.'}</p>
          <Button className="w-full" disabled={!checkout.enabled || !productId || !donor.trim() || checkout.isOpening} onClick={checkout.start}>{checkout.isOpening ? 'Opening checkout…' : 'Continue to payment'}</Button>
          {!checkout.enabled && <p className="mt-2 text-sm text-muted-foreground" role="status">{checkout.isChecking ? 'Checking checkout availability…' : 'Online donations aren’t available yet. No payment will be collected here.'}</p>}
          {checkout.error && <p className="mt-2 text-sm text-destructive" role="alert">{checkout.error}</p>}
        </aside>
      </div>
    </div>
  );
}