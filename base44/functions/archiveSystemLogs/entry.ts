import { createClientFromRequest } from 'npm:@base44/sdk@0.8.67';

const timeZone = 'America/New_York';
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const localHour = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' });

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(error => {
      if (error.status === 401) return null;
      throw error;
    });
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const now = new Date();
    const probe = new Date(`${localDay.format(now)}T05:00:00.000Z`);
    const cutoff = new Date(+probe - Number(localHour.format(probe)) * 3600000).toISOString();
    const { AuditLog, AuditLogArchive } = base44.asServiceRole.entities;
    const pending = { timestamp: { $lt: cutoff }, archived_at: { $exists: false } };
    const { preview } = (await req.json().catch(() => null)) ?? {};
    if (preview === true) return Response.json({ pending: await AuditLog.count(pending), cutoff });

    let processed = 0;
    for (let batch = 0; batch < 40; batch++) {
      const { items } = await AuditLog.filter(pending, { sort: 'timestamp', limit: 100 });
      if (!items.length) return Response.json({ processed, cutoff, remaining: 0 });
      const ids = items.map(log => log.id);
      const existing = await AuditLogArchive.filter({ source_id: { $in: ids } }, { limit: 100 });
      const saved = new Set(existing.items.map(log => log.source_id));
      const copies = items.filter(log => !saved.has(log.id)).map(log => ({
        source_id: log.id, archive_day: localDay.format(new Date(log.timestamp)),
        action: log.action, entity_type: log.entity_type, entity_id: log.entity_id,
        details: log.details, metadata: log.metadata, performed_by: log.performed_by,
        ip_address: log.ip_address, timestamp: log.timestamp,
      }));
      if (copies.length) {
        await AuditLogArchive.upsert(copies, { key: 'source_id' });
        const confirmed = await AuditLogArchive.count({ source_id: { $in: copies.map(log => log.source_id) } });
        if (confirmed !== copies.length) throw new Error('Could not verify all archive copies');
      }
      const marked = await AuditLog.updateMany({ ...pending, id: { $in: ids } }, { $set: { archived_at: now.toISOString() } });
      processed += Number(marked.updated ?? marked.modified_count ?? ids.length);
    }
    return Response.json({ processed, cutoff, remaining: await AuditLog.count(pending) });
  } catch (error) {
    console.error('System log archive failed', error.status, error.message);
    return Response.json({ error: 'System log archive could not finish. Original entries were not deleted.' }, { status: 500 });
  }
}