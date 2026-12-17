import { HeartHandshake } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function DonationIntroduction() {
  return (
    <header className="mb-8 max-w-3xl">
      <HeartHandshake aria-hidden="true" className="mb-3 h-8 w-8 text-teal-800" />
      <h1 className="font-semibold">Support Union Springs Cemetery</h1>
      <p className="mt-3 text-stone-700">Your one-time donation helps keep Union Springs Cemetery a peaceful place for families to visit and remember loved ones. Gifts support routine groundskeeping, upkeep of the cemetery, and preservation of gravesites.</p>
      <p className="mt-3 text-stone-700">Give toward general cemetery care, dedicate a gift in someone’s honor or memory, or include a plot number to let us know which gravesite you’d like to support.</p>
      <a href="#donation-form" className="mt-5 inline-flex min-h-10 items-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Make a donation</a>
      <div className="mt-6 rounded-lg border border-stone-300 bg-card p-4 text-card-foreground">
        <h2 className="font-semibold">Confirmation and tax records</h2>
        <p className="mt-2 text-sm text-muted-foreground">Review your exact gift amount before secure checkout. Once payment is verified, you’ll see the amount on your confirmation page. <Link to="/Contact" className="font-medium text-teal-800 underline underline-offset-2">Contact the cemetery</Link> to request an emailed acknowledgment.</p>
        <p className="mt-2 text-sm text-muted-foreground">Keep your acknowledgment for your records and ask your tax adviser whether your gift qualifies for a deduction.</p>
      </div>
    </header>
  );
}