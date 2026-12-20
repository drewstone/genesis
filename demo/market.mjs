// The posted price comes from the shop, never from the proposed cache.
// Each row is [item, town, season, buyer, posted]. The first ledger is public.
// The other ledgers are deliberately small, authored challenges.
const fields = ['item', 'town', 'season', 'buyer']
export { fields as shopFields }
export const saleFields = [...fields,'tier']
export const ledgers = {
  stall: [
    ['tonic','Vale',1,'Pip',12], ['tonic','Port',1,'Pip',19],
    ['tonic','Port',2,'Pip',23], ['tonic','Port',2,'Bea',23],
    ['flute','Port',2,'Bea',41], ['flute','Port',2,'Ren',41]
  ],
  caravan: [
    ['silk','Grove',3,'Ivo',32], ['silk','Marsh',3,'Ivo',49],
    ['silk','Grove',3,'Ash',32], ['wool','Grove',3,'Ash',11],
    ['wool','Marsh',3,'Ren',17], ['wool','Marsh',3,'Ash',17],
    ['silk','Marsh',3,'Ren',49], ['wool','Grove',3,'Ivo',11]
  ],
  night: [
    ['lamp','Cove',4,'Mae',30], ['bell','Cove',4,'Mae',20],
    ['lamp','Cove',5,'Mae',24], ['lamp','Cove',5,'Sol',24],
    ['bell','Cove',5,'Sol',14], ['lamp','Cove',4,'Ren',30],
    ['bell','Cove',4,'Ren',20], ['bell','Cove',5,'Mae',14]
  ],
  fair: [
    ['ring','Hill',8,'Kit',33], ['ring','Lake',8,'Kit',28],
    ['ring','Lake',8,'Nox',28], ['ring','Lake',9,'Nox',17],
    ['ring','Hill',8,'Ena',33], ['ring','Hill',9,'Ena',21],
    ['coin','Hill',9,'Ena',7], ['ring','Hill',9,'Kit',21],
    ['coin','Hill',9,'Kit',7], ['ring','Lake',9,'Kit',17]
  ],
  // Only the guild has a membership tier. A returning policy that blindly
  // reuses the earlier fields gets both the cheap and expensive cases wrong.
  guild: [
    ['robe','Keep',6,'Ren','visitor',50], ['robe','Keep',6,'Ivo','member',40],
    ['robe','Keep',6,'Ash','member',40], ['robe','Keep',6,'Bea','visitor',50],
    ['robe','Fen',6,'Ivo','member',32], ['robe','Fen',6,'Ren','visitor',42],
    ['robe','Fen',7,'Ren','visitor',46], ['ring','Fen',7,'Ren','visitor',24],
    ['ring','Fen',7,'Ash','member',18], ['ring','Fen',7,'Ivo','member',18],
    ['robe','Fen',7,'Bea','visitor',46], ['robe','Fen',6,'Ash','member',32]
  ]
}

export function keyOf(text, available=fields) {
  if (typeof text !== 'string' || text.length > 64) throw new Error('Use a comma-separated list of fields.')
  const names = text.toLowerCase().split(',').map(s => s.trim())
  const selected = available.filter(f => names.includes(f))
  if (!selected.length || selected.length !== names.length) throw new Error('Choose distinct fields from ' + available.join(', ') + '.')
  return selected.join(',')
}

export function score(name, proposed) {
  const available = name === 'guild' ? saleFields : fields
  const key = keyOf(proposed,available)
  const columns = key.split(',').map(f => available.indexOf(f))
  const cache = new Map()
  const rows = ledgers[name]
  const posted = rows.map(row => row.at(-1))
  const shown = rows.map(row => {
    const k = JSON.stringify(columns.map(i => row[i]))
    if (!cache.has(k)) cache.set(k, row.at(-1))
    return cache.get(k)
  })
  // The rows have distinct prices per quote. Re-reading a quote for every
  // buyer is accurate, but loses the speed benefit the shop needs.
  const reads = cache.size, budget = new Set(posted).size
  const correct = shown.filter((value,i) => value === posted[i]).length
  const result = { prices:shown, withinBudget:reads <= budget }
  const expected = { prices:posted, withinBudget:true }
  const ok = correct === posted.length && result.withinBudget
  const summary = correct + '/' + posted.length + ' right, ' + reads + '/' + budget + ' reads'
  return { key, correct, total:posted.length, reads, budget, ok, summary, result, expected }
}

export function evidence(name, proposed) {
  const before = score(name, 'item'), after = score(name, proposed)
  return { name, before, after, input:ledgers[name] }
}
