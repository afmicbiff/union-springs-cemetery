import { addDays, addMonths, addYears, getWeek, startOfWeek } from 'date-fns';

const fields = ['action', 'entity_type', 'details', 'performed_by', 'entity_id'];
const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function auditLogFilter({ year, month, week, day, weeks, search }) {
  const conditions = search.trim().split(/\s+/).filter(Boolean).map(term => ({
    $or: fields.map(field => ({ [field]: { $regex: escapeRegex(term), $options: 'i' } })),
  }));
  if (year !== 'all') {
    let start = new Date(Number(year), month === 'all' ? 0 : Number(month), 1);
    let end = month === 'all' ? addYears(start, 1) : addMonths(start, 1);
    if (day !== 'all') {
      start = new Date(day);
      end = addDays(start, 1);
    } else if (week !== 'all') {
      const match = weeks.find(date => String(getWeek(date)) === week);
      if (match) {
        start = new Date(Math.max(+start, +startOfWeek(match)));
        end = new Date(Math.min(+end, +addDays(startOfWeek(match), 7)));
      }
    }
    conditions.push({ timestamp: { $gte: start.toISOString(), $lt: end.toISOString() } });
  }
  return conditions.length > 1 ? { $and: conditions } : conditions[0] || {};
}

export function auditLogPage(entity, filter, cursor) {
  return entity.filter(filter, { sort: '-timestamp', limit: 100, ...(cursor ? { cursor } : {}) });
}