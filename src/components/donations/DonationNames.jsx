import { Input } from '@/components/ui/input';

export default function DonationNames({ donor, setDonor, honoree, setHonoree }) {
  return <div className="grid gap-4 sm:grid-cols-2">
    <div>
      <label htmlFor="donation-donor" className="font-semibold">Donor name</label>
      <Input id="donation-donor" className="mt-2" autoComplete="name" required maxLength={120} value={donor} onChange={event => setDonor(event.target.value)} />
    </div>
    <div>
      <label htmlFor="donation-honoree" className="font-semibold">In honor or memory of <span className="text-sm font-normal text-muted-foreground">(optional)</span></label>
      <Input id="donation-honoree" className="mt-2" maxLength={120} value={honoree} onChange={event => setHonoree(event.target.value)} />
    </div>
  </div>;
}