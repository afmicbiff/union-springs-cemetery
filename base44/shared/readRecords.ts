export async function readRecords(entity, filter = {}) {
  const records = [];
  for (;;) {
    const page = await entity.filter(filter, 'id', 200, records.length);
    records.push(...page);
    if (page.length < 200) return records;
  }
}