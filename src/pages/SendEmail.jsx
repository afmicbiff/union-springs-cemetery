import React from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Mail, Send, ArrowLeft } from "lucide-react";
import TemplateApply from "../components/email/TemplateApply";
import TemplatesManager from "../components/email/TemplatesManager";
import { ADMIN_ROLES } from "@/components/auth/adminRoles";
import { hasTemplateTokens } from '@/components/email/templateFields';

export default function SendEmail() {
  const [form, setForm] = React.useState({ to: "", subject: "", body: "", from_name: "" });
  const [sending, setSending] = React.useState(false);
  const [result, setResult] = React.useState(null);
  const [isAuthorized, setIsAuthorized] = React.useState(false);

  React.useEffect(() => {
    const checkAuth = async () => {
      const user = await base44.auth.me().catch(() => null);
      if (!user) {
        base44.auth.redirectToLogin(window.location.pathname);
        return;
      }
      if (!ADMIN_ROLES.includes(user.role)) {
        window.location.href = "/";
        return;
      }
      setIsAuthorized(true);
    };
    checkAuth();
  }, []);

  React.useEffect(() => {
    if (!isAuthorized) return;
    const hash = window.location.hash;
    if (hash === '#templates' || hash === '#templates-section') {
      const el = document.getElementById('templates-section');
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 0);
    }
  }, [isAuthorized]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const { to, subject, body, from_name } = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
    if (!to || !subject || !body || hasTemplateTokens(subject) || hasTemplateTokens(body)) {
      setResult({ ok: false, message: 'Fill in the recipient, subject, body, and any remaining template fields.' });
      return;
    }
    setResult(null);
    setSending(true);
    try {
      const { data } = await base44.functions.invoke('sendEmail', { to, subject, body, from_name: from_name || undefined });
      if (data?.success !== true) throw new Error(data?.error || 'The email was not accepted for delivery.');
      setResult({ ok: true, message: 'Accepted for delivery. This does not confirm inbox receipt.' });
      setForm({ to: '', subject: '', body: '', from_name: '' });
    } catch (error) {
      setResult({ ok: false, message: error.response?.data?.error || error.message || 'Could not send email.' });
    } finally {
      setSending(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center text-stone-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 w-full">
      <header className="bg-white border-b px-6 py-5">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-teal-700" />
            <h1 className="text-xl font-semibold text-gray-900">Send Email</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link to={createPageUrl('Admin')}>
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to Admin
              </Button>
            </Link>
            <Button variant="outline" onClick={() => {
              const el = document.getElementById('templates-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}>
              Templates
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-6">
              <TemplateApply onApply={(subject, body) => setForm({ ...form, subject, body })} />
        <div className="bg-white border rounded-lg p-5 shadow-sm">
          <p className="text-sm text-gray-600 mb-4">
            Send a one-to-one email through the cemetery’s configured sender. Customer replies go to the sender’s email inbox, not the app.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-gray-500">To</label>
              <Input
                type="email"
                value={form.to}
                onChange={(e) => setForm({ ...form, to: e.target.value })}
                placeholder="recipient@example.com"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-500">Subject</label>
                <Input
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Subject"
                  required
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">From Name (optional)</label>
                <Input
                  value={form.from_name}
                  onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                  placeholder="Union Springs"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-500">Body</label>
              <Textarea
                rows={8}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder={"Write your message here..."}
                required
              />
            </div>

            <div className="flex items-center gap-2">
              <Button type="submit" disabled={sending} className="bg-teal-700 hover:bg-teal-800 text-white gap-2">
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {sending ? "Sending..." : "Send Email"}
              </Button>
            </div>

            {result && (
              <div role={result.ok ? 'status' : 'alert'} className={`text-sm mt-2 ${result.ok ? "text-green-700" : "text-red-700"}`}>
                {result.message}
              </div>
            )}
          </form>
        </div>
      <div id="templates-section">
        <TemplatesManager />
      </div>
      </main>
    </div>
  );
}