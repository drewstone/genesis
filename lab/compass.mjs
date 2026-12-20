// An executable learning environment. This is a small, deliberately
// deceptive landscape, not a claim about the optimizer's average performance.
import { readFileSync } from 'node:fs'
import { api } from './packages.mjs'
const sources = ['sign','radio','trail']
const frames = ['north','body','reverse']
const names = ['north','east','south','west']
const mod = n => (n + 8) % 4

function random(seed) {
  // Stable, reproducible simulated routes.
  let x = seed >>> 0
  return n => {
    x = (Math.imul(x,1664525) + 1013904223) >>> 0
    return Math.floor(x / 4294967296 * n)
  }
}

function route(draw, mask, view, terrain) {
  const observations = [], key = [], scene = []
  for (let i=0; i<12; i++) {
    const dest = draw(4), heading = draw(4)
    const noisy = percent => draw(100) < percent ? dest : mod(dest + 1 + draw(3))
    const sign = noisy(63)
    // In one town the radio reports in the courier's own frame of reference.
    // In the other town the radio is already aligned with the map.
    const radio = terrain === 'harbor' ? mod(dest - heading) : dest
    const trail = mod(noisy(52) + 2)
    const visible = view === 'full' || (view==='partial' && mask(2))
    scene.push({sign,trail,radio,heading})
    observations.push(view === 'none' ? {} : {sign, trail, radio, ...(visible ? { heading } : {})})
    key.push(names[dest])
  }
  // The host preserves an opaque identity for each independent world draw.
  // Masking a reading, relabeling or copying a case cannot mint a new unit.
  return { unit:api.canonicalCandidateDigest(scene), observations, key }
}
export function makeMaps(seed, view, terrain, count) {
  const draw=random(seed), mask=random(seed^0x2b86df71)
  return Array.from({length:count}, () => route(draw,mask,view,terrain))
}

const describe = ({source,frame}) => ({
  north:'Read the bearing as north, east, south or west.',
  body:'Rotate the bearing by the courier’s clockwise heading. If their heading is hidden, use the map sign.',
  reverse:'Turn the indicated bearing around by half a circle.'
})[frame] + ' Read from the ' + source + '.'

export function writeMove(policy) {
  return ['---','name: navigation','description: Choose the next compass direction for the courier.','---',
    '# Navigation',describe(policy),'If all readings are absent, guess north.',
    'Route policy ' + JSON.stringify({source:policy.source,frame:policy.frame})].join('\n')
}
export function readMove(text) {
  const mark = text.split('\n').find(line => line.startsWith('Route policy '))
  if (!mark) throw new Error('Missing route policy')
  const policy = JSON.parse(mark.slice('Route policy '.length))
  if (!sources.includes(policy.source) || !frames.includes(policy.frame) || writeMove(policy)!==text)
    throw new Error('Use an exact navigation card from this world.')
  return policy
}
export function navigate(text, readings) {
  const {source,frame}=readMove(text)
  return readings.map(obs=>{
    const v=obs[source]
    if (v===undefined) return 'north'
    if (frame==='body') return names[obs.heading === undefined ? obs.sign : mod(v+obs.heading)]
    return names[frame==='reverse' ? mod(v+2) : v]
  })
}
export function grade(answer,key) {
  if (!Array.isArray(answer) || !Array.isArray(key) || !key.length || answer.length!==key.length ||
      !answer.every(x=>names.includes(x))) throw new Error('Incomplete route.')
  return answer.reduce((n,x,i)=>n+Number(x===key[i]),0)/key.length
}

export function navigation({seed,view,terrain,search,feedback,memory}) {
  const rows = (n, salt) => makeMaps(seed^salt,view,terrain,n)
  const confirmation={local:0x253ad991, wide:0x14e530af,
    adaptive:memory===undefined?0x710d3a78:0x49064718}
  return {
    name:'navigation', title:'Courier navigation', namespace:'routes-1', revision:'compass-2',
    seed:writeMove({source:'sign',frame:'north'}),
    population:'Synthetic 12-turn routes in ' + terrain + ' with ' + view + ' observations',
    minimumEffect:0.15, minimumLift:0.15, condition:{ view, terrain, seed },
    // Share development cases across methods. Each method must get freshly
    // drawn internal final cases. A separate, identical exam tests students.
    ...(feedback==='none'?{}:{train:rows(6,0x0badcafe), selection:rows(10,0x300da55a),
    final:rows(40,confirmation[search]),
    student:rows(48,0x633af712)}),
    execute:navigate, grade, validate:readMove,
    draft({parent,operator,used,feedback}) {
      const old=readMove(parent)
      // Change a representation AND its decoder when drafting a whole build.
      const leaps = [
        {source:'radio',frame:'body'}, {source:'trail',frame:'reverse'},
        {source:'radio',frame:'north'}, {source:'sign',frame:'reverse'}
      ]
      const neighbors = [
        ...sources.filter(x=>x!==old.source).map(source=>({...old,source})),
        ...frames.filter(x=>x!==old.frame).map(frame=>({...old,frame}))
      ]
      // A visible missing heading is evidence against relying on that axis.
      if (feedback.examples?.some(({observation})=>observation.every(o=>o.heading===undefined))) leaps.reverse()
      const menu = operator==='draft' ? [...leaps,...neighbors] : neighbors
      const pick = menu.map(writeMove).find(m=>!used.includes(m))
      return pick || parent
    },
    identity:api.canonicalCandidateDigest({renderer:'compass-2',view,terrain,seed,source:readFileSync(new URL('compass.mjs',import.meta.url),'utf8')})
  }
}
