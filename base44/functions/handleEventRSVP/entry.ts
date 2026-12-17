import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
export default async function(req) {
  const params = new URL(req.url).searchParams;
  const token = params.get('token');
  const status = params.get('status');
  const invalid = () => new Response('Invalid, expired or already used invitation.',{status:400});
  if (!/^[a-f0-9-]{36}$/.test(token || '') || !['accepted','declined'].includes(status)) return invalid();
  const db = createClientFromRequest(req).asServiceRole.entities;
  const [invite] = await db.EventInvite.filter({token,used:false},'-created_date',1);
  if (!invite || !(invite.expires > Date.now())) return invalid();
  const [event] = await db.Event.filter({id:invite.event_id},'-created_date',1);
  if (!event?.external_attendees?.some(a=>a.email===invite.email)) return invalid();
  if (req.method === 'GET') return new Response(`<!doctype html><meta name="viewport" content="width=device-width"><title>Union Springs Cemetery</title><h1>Confirm attendance</h1><form method="post"><button>${status==='accepted'?'Accept invitation':'Decline invitation'}</button></form>`,{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer','Cache-Control':'no-store'}});
  if (req.method !== 'POST') return invalid();
  const claim = await db.EventInvite.updateMany({id:invite.id, token, used:false},{$set:{used:true}});
  if (claim.updated !== 1) return invalid();
  await db.Event.update(event.id,{external_attendees:event.external_attendees.map(a=>a.email===invite.email?{...a,status}:a)});
  return new Response(status==='accepted'?'Invitation accepted. Thank you.':'Invitation declined. Thank you.');
}