import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';
import { waitUntil } from 'base44:runtime';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(e => {
      if (e.status === 401) return null;
      throw e;
    });
    if (!user) return Response.json({ error: 'Sign in to dismiss notifications.' }, { status: 401 });
    if (user.role !== 'admin' || !user.email) return Response.json({ error: 'Only administrators can dismiss these notifications.' }, { status: 403 });

    const { id, all } = (await req.json().catch(() => null)) ?? {};
    const single = typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
    if (!(all === true ? id === undefined : single && all === undefined)) {
      return Response.json({ error: 'Select one notification or dismiss all.' }, { status: 400 });
    }

    const notifications = base44.entities.Notification;
    const scope = { $or: [{ user_email: user.email }, { user_email: null }, { user_email: { $exists: false } }] };
    const scopeAtClick = all ? { ...scope, created_date: { $lte: new Date().toISOString() } } : { ...scope, id };
    let dismissed = 0;
    let previousId;
    while (true) {
      const { items } = await notifications.filter(scopeAtClick, { sort: 'id', limit: 500 });
      if (!items.length) break;
      if (items[0].id === previousId) throw new Error('Notification deletion made no progress');
      previousId = items[0].id;
      const result = await notifications.deleteMany({ ...scopeAtClick, id: { $in: items.map(note => note.id) } });
      dismissed += result.deleted;
      if (items.length < 500 && result.deleted === items.length) break;
    }
    if (dismissed) {
      waitUntil(base44.entities.AuditLog.create({
        action: 'dismiss', entity_type: 'Notification', ...(single ? { entity_id: id } : {}),
        details: all ? `Dismissed ${dismissed} dashboard notifications` : 'Dismissed dashboard notification',
        performed_by: user.email, timestamp: new Date().toISOString(),
      }).catch(() => console.warn('Could not log notification dismissal')));
    }
    return Response.json({ dismissed });
  } catch (error) {
    console.error('Notification dismissal failed:', error.status, error.message);
    return Response.json({ error: 'Could not finish dismissing notifications. The list has been refreshed; try again.' }, { status: 500 });
  }
}