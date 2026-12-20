// The browser campaign and the agent use the same progression rules.
// Only the host supplies the clock, durable store and observed outcomes.
'use strict'
const Genesis = (() => {
  const day = 86_400_000
  const stats = {
    strength: 'Build and repair', insight: 'Find a cause', empathy: 'Model a viewpoint',
    memory: 'Retrieve and revise', wisdom: 'Improve how you learn'
  }
  const spells = {
    lantern: 'List what each actor actually observed. Mark the gaps.',
    hammer: 'Find the smallest case where the current move breaks.',
    mirror: 'Predict what the opposite rule would do. Which observation separates them?'
  }
  const outfits = {
    hood: { name: "Scout’s hood", spell: 'lantern' },
    apron: { name: "Smith’s apron", spell: 'hammer' },
    cloak: { name: "Seer’s cloak", spell: 'mirror' }
  }
  const ranks = ['Seed', 'Tested', 'Transferred', 'Rooted']
  const names = ['Seedling', 'Scout', 'Pathfinder', 'Wayfinder', 'Lorekeeper', 'Elder']
  const check = (ok, why) => { if (!ok) throw new Error(why) }
  const has = (dict, key) => Object.hasOwn(dict, key)
  function slug(value, label = 'id') {
    check(typeof value === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(value),
      label + ' must start with a lowercase letter and use 1–48 letters, digits or hyphens.')
    return value
  }
  function note(value, label) {
    check(typeof value === 'string' && value.trim() && value.length <= 320 &&
      !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(value),
      label + ' needs a short, single-line description (1–320 characters).')
    return value.trim()
  }
  function fresh() {
    return { quests: Object.create(null), cards: Object.create(null), branches: Object.create(null),
      wounds: new Set(), seen: new Set(), count: 0, chest: Object.create(null), pack: [], mission: null }
  }

  // Sort by skill, across all live versions. An older parent can be
  // superseded after its child earned a rank. Resolve the parent first
  // so the child can fall back to its newest still-usable version.
  function loadout(s) {
    const bySkill = new Map()
    for (const card of Object.values(s.cards)) {
      if (card.closed) continue
      if (!bySkill.has(card.skill)) bySkill.set(card.skill, [])
      bySkill.get(card.skill).push(card)
    }
    const active = Object.create(null), path = new Set(), done = new Set()
    function visit(skill) {
      if (done.has(skill)) return
      check(!path.has(skill), 'Circular skill prerequisite. Keep parent and child independent.')
      path.add(skill)
      const options = bySkill.get(skill) || []
      for (const c of options) for (const k of c.needs) visit(s.cards[k].skill)
      const chosen = options.filter(c => c.rank >= 2 && c.needs.every(k => active[s.cards[k].skill] === k))
        .sort((a,b) => b.promoted - a.promoted)[0]
      if (chosen) active[skill] = chosen.id
      path.delete(skill)
      done.add(skill)
    }
    for (const skill of bySkill.keys()) visit(skill)
    return active
  }

  function describe(s, c, active = loadout(s)) {
    if (c.closed) return c.closed
    if (c.needs.some(k => active[s.cards[k].skill] !== k)) return 'locked'
    if (active[c.skill] === c.id) return 'equipped'
    if (c.rank >= 2) return 'reserve'
    if ((active[c.skill] || null) !== c.baseline) return 'stale'
    return 'practice'
  }
  function recall(s, skill) {
    const id = loadout(s)[slug(skill, 'skill')]
    if (!id) return null
    const { when, move, unless, test, needs } = s.cards[id]
    return { id, when, move, unless, test, needs }
  }
  function inventory(s) {
    const permanent = Object.values(s.branches)
    const capacity = Math.min(16, 4 + permanent.filter(b=>b.best >= 2).length * 2 +
      permanent.filter(b=>b.best >= 3).length)
    const slots = Math.min(6, 2 + Math.floor(permanent.filter(b=>b.best >= 2).length / 2))
    const items = s.pack.map(key => s.chest[key])
    return { slots, capacity, load: items.reduce((total,item) => total + item.weight,0), items,
      stored: Object.values(s.chest).filter(item=>!s.pack.includes(item.id)).map(({id,kind,weight})=>({id,kind,weight})) }
  }
  function pack(s, showNotes=false) {
    const bag = inventory(s)
    if (!showNotes) bag.items = bag.items.map(({id,kind,weight})=>({id,kind,weight}))
    return bag
  }
  function gift(s, id) {
    const card = s.cards[slug(id)]
    check(card && describe(s,card)==='equipped' && card.kind==='move', 'Only a currently equipped move can be taught.')
    const { skill, when, move, unless, test } = card
    return { format: 'genesis-lesson/1', skill, stat: s.branches[skill].stat, when, move, unless, test }
  }
  function score(s) {
    const xp = Object.values(s.branches).reduce((sum, b) => sum + b.best, 0)
    const level = 1 + Math.floor(xp / 2)
    return { hp: Math.max(0, 3 - s.wounds.size), wounds: [...s.wounds], xp, level,
      title: names[Math.min(names.length, level) - 1] }
  }
  function cost(gear, spell) { return outfits[gear].spell === spell ? 1 : 2 }

  // Only an accepted event can change a save. Callers discard the replay if
  // anything throws, so a malformed command never leaves a half-written event.
  function apply(s, e) {
    const id = slug(e.id)
    check(Number.isSafeInteger(e.at) && e.at > 0, 'Invalid event time.')
    const q = s.quests[id], c = s.cards[id]
    let result
    switch (e.type) {
      case 'vow': {
        check(!s.mission && !Object.keys(s.quests).length && !Object.keys(s.cards).length,
          'Set a purpose before playing. Use a new world for a different objective.')
        s.mission = { purpose:note(e.purpose,'purpose'), objective:note(e.objective,'objective') }
        result = s.mission
        break
      }
      case 'stash': {
        check(!s.chest[id], 'Choose a new item ID.')
        check(['knowledge','tool','artifact','idea'].includes(e.kind),'Unknown item kind.')
        const text = note(e.note,'note')
        const weight = Math.max(1,Math.ceil(new TextEncoder().encode(text).length / 64))
        s.chest[id] = { id, kind:e.kind, note:text, weight }
        result = { id, weight, status:'stored' }
        break
      }
      case 'equip': {
        const item = s.chest[id], bag = inventory(s)
        check(item && !s.pack.includes(id),'Choose a stored item.')
        check(bag.items.length < bag.slots && bag.load + item.weight <= bag.capacity,
          'Backpack full. Store another item or write a shorter note.')
        s.pack.push(id)
        result = pack(s)
        break
      }
      case 'store': {
        check(s.pack.includes(id),'Choose an equipped item.')
        s.pack = s.pack.filter(k=>k!==id)
        result = pack(s)
        break
      }
      case 'start': {
        check(!q, 'Quest ID already used. Choose a fresh ID.')
        const skill = slug(e.skill, 'skill')
        const gear = e.gear || 'hood'
        const stat = e.stat || s.branches[skill]?.stat || 'insight'
        check(has(stats, stat) && has(outfits, gear), 'Unknown attribute or outfit.')
        check(!s.branches[skill] || s.branches[skill].stat === stat, 'Skill already belongs to another attribute.')
        check(e.chance == null || (typeof e.chance === 'number' && e.chance >= 0 && e.chance <= 1),
          'Chance must be between 0 and 1.')
        const equipped = recall(s, skill)
        const quest = { id, skill, stat, goal: note(e.goal, 'goal'), input: note(e.input, 'input'),
          started: e.at, gear, chance: e.chance ?? null, card: equipped?.id || null,
          mana: 3, casts: [], tea: false, outcome: null, carried: [...s.pack] }
        s.seen.add(quest.input)
        s.branches[skill] ||= { stat, best: 0 }
        s.quests[id] = quest
        result = { quest, equipped, carried: inventory(s).items }
        break
      }
      case 'cast': {
        check(q && !q.outcome, 'Open a quest first.')
        const spell = e.spell
        if (spell === 'tea') {
          check(!q.tea && q.mana < 3, 'Moon tea is single-use and needs spent mana.')
          q.tea = true
          q.mana = Math.min(3, q.mana + 2)
          result = { spell, mana: q.mana, effect: 'Restored up to 2 MP for this quest.' }
        } else {
          check(has(spells, spell) && !q.casts.includes(spell), 'Choose an unused spell.')
          const price = cost(q.gear, spell)
          check(q.mana >= price, 'Low mana. Try tea or continue without the spell.')
          q.mana -= price
          q.casts.push(spell)
          result = { spell, mana: q.mana, effect: spells[spell] }
        }
        break
      }
      case 'finish': {
        check(q && !q.outcome, 'Quest missing or already closed.')
        check(['pass', 'miss', 'unknown'].includes(e.outcome), 'Use pass, miss or unknown.')
        if (e.outcome !== 'unknown') note(e.evidence, 'evidence')
        q.outcome = e.outcome
        q.evidence = e.evidence || null
        q.ended = e.at
        if (e.outcome === 'miss') {
          s.wounds.add(q.skill)
          if (q.card) s.cards[q.card].closed ||= 'suspended'
        }
        if (e.outcome === 'pass') s.wounds.delete(q.skill)
        result = { id, outcome: q.outcome, used: q.card, assisted: q.tea || !!q.casts.length }
        break
      }
      case 'study':
      case 'learn': {
        check(!c, 'That card exists. Give the new version a new ID.')
        const student = e.type === 'study'
        const source = student ? null : s.quests[slug(e.from, 'source quest')]
        check(student || (source?.outcome && source.outcome !== 'unknown'), 'Learn from a closed quest with an observed outcome.')
        const skill = student ? slug(e.skill,'skill') : source.skill
        if (student) {
          check(e.format === 'genesis-lesson/1' && has(stats,e.stat), 'Unknown lesson format or attribute.')
          check(!s.branches[skill] || s.branches[skill].stat === e.stat, 'Attribute conflict.')
          s.branches[skill] ||= { stat:e.stat, best:0 }
        }
        const needs = e.needs || []
        check(Array.isArray(needs) && new Set(needs).size === needs.length && needs.length <= 4,
          'Use up to four different prerequisite cards.')
        const active = loadout(s)
        for (const dep of needs) {
          const parent = s.cards[slug(dep, 'prerequisite')]
          check(parent && parent.skill !== skill && active[parent.skill] === dep,
            'A prerequisite must be equipped on a different skill.')
        }
        const kind = e.kind || 'move'
        check(kind === 'move' || (kind === 'mentor' && !student && source.stat === 'wisdom'),
          'A mentor lesson needs a wisdom quest.')
        check(!Object.values(s.cards).some(old => old.skill === skill && old.kind !== kind),
          'Mentor and ordinary moves need separate skills.')
        const card = { id, skill, from: source?.id ?? null, kind, needs, baseline: active[skill] || null,
          created: e.at, when: note(e.when, 'when'), move: note(e.move, 'move'),
          unless: note(e.unless, 'unless'), test: note(e.test, 'test'),
          rank: 0, transferAt: null, closed: null, trials: [] }
        s.cards[id] = card
        loadout(s) // Reject a cycle before the draft enters the ledger.
        result = { id, skill, baseline: card.baseline, needs, rank: ranks[0] }
        break
      }
      case 'trial': {
        check(c, 'Unknown card.')
        const state = describe(s, c)
        check(['practice', 'equipped'].includes(state), 'Card is ' + state + '. Draft a fresh version if necessary.')
        const input = note(e.input, 'input')
        check(!s.seen.has(input), 'This case is in the save already. Supply a fresh holdout.')
        const family = slug(e.family, 'family')
        const expected = note(e.expected, 'expected'), before = note(e.before, 'before'), after = note(e.after, 'after')
        const oldOK = before === expected, newOK = after === expected
        const verdict = newOK ? oldOK ? 'tie-pass' : 'win' : oldOK ? 'regression' : 'tie-miss'
        s.seen.add(input)
        c.trials.push({ at: e.at, family, input, before, after, expected, verdict })
        const wins = c.trials.filter(t => t.verdict === 'win')
        const families = new Set(wins.map(t => t.family))
        const branch = s.branches[c.skill]
        const prior = branch.best
        if (verdict === 'regression') {
          c.closed = 'suspended'
          s.wounds.add(c.skill)
        } else if (verdict === 'win') {
          if (c.rank === 2 && e.at >= c.transferAt + 7 * day) c.rank = 3
          if (c.rank < 2 && families.size >= 2) { c.rank = 2; c.transferAt = e.at; c.promoted = s.count }
          if (c.rank === 0) c.rank = 1
          if (c.rank >= 2) s.wounds.delete(c.skill)
          branch.best = Math.max(branch.best, c.rank)
        }
        result = { id, verdict, rank: ranks[c.rank], families: [...families], state: describe(s, c),
          earned: branch.best - prior }
        break
      }
      case 'retire': {
        check(c && !c.closed, 'Unknown or already inactive card.')
        c.closed = 'retired'
        result = { id, state: c.closed, restored: loadout(s)[c.skill] || null }
        break
      }
      default: throw new Error('Unknown event.')
    }
    s.count++
    return result
  }

  function sheet(s, now) {
    const active = loadout(s), quests = Object.values(s.quests)
    const cards = Object.values(s.cards).map(c => {
      const state = describe(s, c, active)
      return { id: c.id, kind: c.kind, skill: c.skill, stat: s.branches[c.skill].stat,
        rank: ranks[c.rank], state, needs: c.needs,
        families: Array.from(new Set(c.trials.filter(t => t.verdict === 'win').map(t => t.family))),
        results: c.trials.map(t => t.verdict), due: state === 'equipped' && c.rank === 2 &&
          now >= c.transferAt + 7 * day }
    })
    const predictions = quests.filter(q => q.chance !== null && ['miss', 'pass'].includes(q.outcome))
    const brier = predictions.reduce((a, q) => a + (q.chance - Number(q.outcome === 'pass')) ** 2, 0)
    return { ...score(s), pack: pack(s), events: s.count, quests: quests.length,
      forecasts: { n: predictions.length, brier: predictions.length ? Number((brier / predictions.length).toFixed(4)) : null },
      open: quests.filter(q => !q.outcome).map(({id,skill,card,gear,mana,casts,tea}) => ({id,skill,card,gear,mana,casts,tea})),
      cards }
  }
  function camp(s, now) {
    const { cards, wounds, open } = sheet(s, now)
    const due = cards.filter(c => c.due).map(c => c.id)
    const practice = cards.filter(c => c.state === 'practice').map(c =>
      ({ card: c.id, wins: c.families, next: c.families.length ? 'Try a different family.' : 'Find a fresh case.' }))
    const mentors = cards.filter(c => c.kind === 'mentor' && c.state === 'equipped').map(c => recall(s, c.skill))
    return { wounds, due, practice, open, mentors }
  }
  return { fresh, apply, score, recall, sheet, camp, pack, gift, cost, stats, spells, outfits, ranks, slug, day }
})()
if (typeof module !== 'undefined') module.exports = Genesis
