import { useEffect, useRef, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function Unsubscribe() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'));
  const preview = !token && (window.self !== window.top || /^preview(-sandbox)?--/.test(window.location.hostname));
  const [status, setStatus] = useState(token ? 'loading' : preview ? 'success' : 'invalid');
  const [attempt, setAttempt] = useState(0);
  const request = useRef(null);

  useEffect(() => {
    if (!token) return;
    if (request.current?.attempt !== attempt) {
      const result = fetch('/api/app-emails/unsubscribe', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
      }).then(res => res.ok ? 'success' : res.status === 400 ? 'invalid' : 'error', () => 'error');
      request.current = { attempt, result };
    }
    let active = true;
    request.current.result.then(next => { if (active) setStatus(next); });
    return () => { active = false; };
  }, [token, attempt]);

  const title = status === 'success' ? 'You’re unsubscribed' : 'Email preferences';
  const message = {
    loading: 'Updating your email preferences…',
    success: 'You’ll no longer receive marketing emails from Union Springs Cemetery. Transactional emails, such as donation receipts and password resets, will still arrive.',
    invalid: 'This unsubscribe link is invalid. Please use the link in the original email.',
    error: 'We couldn’t update your email preferences. Please try again.',
  }[status];

  return <main className="grid min-h-screen place-items-center bg-stone-200 px-4 py-10 text-foreground">
    <div className="w-full max-w-lg space-y-4 rounded-lg border border-stone-300 bg-card p-6 text-card-foreground shadow-sm sm:p-8">
      {preview && <span className="inline-block rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">Preview</span>}
      <div className="flex items-center gap-2 text-sm font-medium text-teal-800"><MailCheck aria-hidden="true" className="h-5 w-5" /> Union Springs Cemetery</div>
      <div role="status" className="space-y-3">
        <h1 className="font-serif text-3xl font-semibold">{title}</h1>
        <p className="leading-relaxed text-muted-foreground">{message}</p>
      </div>
      {status === 'error' && <Button onClick={() => { setStatus('loading'); setAttempt(value => value + 1); }}>Try again</Button>}
    </div>
  </main>;
}