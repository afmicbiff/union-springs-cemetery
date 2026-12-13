import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {readRecords} from '../../shared/readRecords.ts';
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });

    const { status = 'active', searchTerm = '', page = 1, pageSize = 50 } = await req.json();

    const all = await readRecords(base44.entities.Employee, status==='archived'?{status:'inactive'}:{status:{$ne:'inactive'}});
    all.sort((a,b)=>b.created_date.localeCompare(a.created_date));

    const wantArchived = status === 'archived';
    const term = String(searchTerm || '').toLowerCase().trim();

    const filtered = all.filter((emp) => {
      const empStatus = emp.status || 'active';
      const matchesView = wantArchived ? empStatus === 'inactive' : empStatus === 'active';
      if (!matchesView) return false;
      if (!term) return true;
      const hay = `${emp.first_name || ''} ${emp.last_name || ''} ${emp.email || ''} ${emp.employee_number || ''}`.toLowerCase();
      return hay.includes(term);
    });

    const total = filtered.length;
    const start = Math.max(0, (Number(page) - 1) * Number(pageSize));
    const end = Math.min(total, start + Number(pageSize));
    const items = filtered.slice(start, end);

    return Response.json({ items, total, page, pageSize });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}