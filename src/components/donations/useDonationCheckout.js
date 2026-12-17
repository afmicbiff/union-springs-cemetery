import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export default function useDonationCheckout(productId, plotNumbers, donorName, honoreeName) {
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState('');
  const opening = useRef(false);
  const availability = useQuery({
    queryKey: ['donations-available'],
    queryFn: async () => (await base44.functions.invoke('confirmDonation', { availability: true })).data,
    retry: false,
  });
  const enabled = availability.data?.enabled === true && !availability.isError;

  async function start() {
    if (!enabled || !productId || !donorName || opening.current) return;
    const framed = window.self !== window.top;
    const tab = framed ? window.open('', '_blank') : null;
    if (framed && !tab) {
      setError('Allow pop-ups and select Continue to payment again.');
      return;
    }
    opening.current = true;
    setIsOpening(true);
    setError('');
    if (tab) tab.opener = null;
    try {
      const { data } = await base44.functions.invoke('create-checkout', { productId, plotNumbers, donorName, honoreeName });
      const url = new URL(data.redirectUrl);
      if (url.protocol !== 'https:') throw new Error('Invalid checkout URL');
      if (tab) tab.location.replace(url.href);
      else window.location.assign(url.href);
    } catch {
      tab?.close();
      setError('We couldn’t open checkout. Please try again later.');
    } finally {
      opening.current = false;
      setIsOpening(false);
    }
  }

  return { enabled, isOpening, error, start, isChecking: availability.isPending };
}