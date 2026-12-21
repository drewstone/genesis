// The sky is a projection. No state command runs here. Nothing is persisted or posted.
const SKY=(()=>{
const sky=$('night'), frame=$('firmament'), modal=$('tome'), story=$('story')
const phone=matchMedia('(max-width:850px)'), still=matchMedia('(prefers-reduced-motion:reduce)')
let life=D.life
const study=D.study, root={title:'Genesis',label:'All skills',icon:6,kind:'root',children:[]}
const subjects=[
  ['Rapport','Hear the intent behind a request, notice corrections and know when to hand back control.'],
  ['Reason','Observe, form explanations and design experiments that can prove them wrong.'],
  ['Artistry','Write, draw and design. Practice a technique, then test it with a new audience.'],
  ['Engineering','Build software and improve the systems beneath it. Follow the evidence from a prediction to a measured result.'],
  ['Learning','Remember what mattered, find exceptions and teach a method to another agent.'],
  ['Command','Plan work, delegate within a budget and decide when a team should change direction.']
]
const links=[]
function add(parent,attrs){
 const node={children:[],index:links.length,parent,...attrs}
 links.push(node);parent.children.push(node);return node
}
const sets=[...new Set(D.atlas.map(a=>a.group))]
let climb
sets.forEach((group,i)=>{
 const domain=add(root,{title:subjects[i][0],desc:subjects[i][1],icon:i,kind:'discipline',group})
 for(const family of D.atlas.filter(f=>f.group===group)){
  const deep=family.family==='Optimize and hill climb'
  const n=add(domain,{kind:'family',family,title:deep?'Hill climbing':family.family,
   icon:deep?7:i,desc:deep?'Change a system, compare the results and keep the methods that survive new conditions.':family.verbs.slice(0,4).map(v=>v[0]).join(' · ')+'.'})
  if(deep)climb=n
  else for(const [title,hint]of family.verbs)add(n,{kind:'verb',title,icon:i,desc:hint[0].toUpperCase()+hint.slice(1),family})
 }
})
const sum=n=>n.reduce((total,child)=>total+child.family.verbs.length,0)
const evidence=[...counted]
const sizes=n=>[n.length,n.filter(c=>c.label==='hit').length,n.filter(c=>c.label==='miss').length]
const category=(parent,rows,j)=>{
 const group=new Map()
 for(const c of rows){
  const next=c.path[j]
  if(!next)continue
  if(!group.has(next))group.set(next,[])
  group.get(next).push(c)
 }
 for(const [title,cases]of [...group].sort((a,b)=>b[1].length-a[1].length)){
  const kind=j===2?'area':j===3?'topic':'runtime'
  const n=add(parent,{kind,title,rows:cases,icon:j===2?3:7,seen:true,desc:j===2?'Compare the measured targets for this area. Open a branch to see a technique and the records behind it.':'Review the forecast, observed value and the limits of a previous result.'})
  if(j<4)category(n,cases,j+1)
  if(j===3){
   const symbols=new Set()
   for(const c of cases)for(const a of c.anchors){
    if(symbols.has(a.name))continue
    symbols.add(a.name)
    add(n,{kind:'function',icon:3,title:a.name+'()',rows:cases.filter(x=>x.anchors.some(k=>k.name===a.name)),seen:true,
           desc:c.lesson?.finding||'The source contains a matching function declaration. Check the linked forecast before applying the idea.',record:c})
   }
  }
 }
}
if(evidence.length){
 climb.seen=climb.parent.seen=true
 climb.rows=climb.parent.rows=evidence
}
category(climb,evidence,2)
const learningBranch=links.find(n=>n.title==='Experiment and verify')
let experiments
if(study?.tasks?.length){
 learningBranch.seen=learningBranch.parent.seen=true
 experiments=add(learningBranch,{kind:'experiments',title:'Field trials',seen:true,icon:1,desc:'Compare recommendations from independent Braid runs. Choose the answer you would use before seeing which profile wrote it.'})
 for(const [position,task]of study.tasks.entries()){
  add(experiments,{kind:'trial',title:task.brief,seen:true,task,position,icon:1,desc:task.title})
 }
}
// The archive and the personal save have independent clocks and evidence.
const training=links.find(n=>n.title==='Practice and gain strength')
const firstPersonal=links.length
let portfolio
const humanize=s=>s.slice(0,1).toUpperCase()+s.slice(1).replace(/[-_]/g,' ')
function personalBranch(){
 links.length=firstPersonal
 training.children=training.children.filter(n=>n.index<firstPersonal)
 const count=life?.cards.length||0
 training.seen=training.parent.seen=count>0
 portfolio=null
 if(!count)return
 portfolio=add(training,{kind:'portfolio',title:'My lessons',seen:true,icon:6,desc:'Review the moves recorded in this save. A lesson can be in practice, proven on other tasks or suspended after a regression.'})
 for(const card of [...life.cards].reverse()){
   add(portfolio,{kind:'move',title:humanize(card.id),seen:true,icon:4,card,
    desc:card.when||'Inspect the saved comparisons and results behind this move.'})
 }
}
personalBranch()
function pageOf(n){
 const items=n.parent.children
 const size=10
 const page=Math.floor(items.indexOf(n)/size)
 return {items:items.slice(size*page,size*page+size),page,pages:Math.ceil(items.length/size),size}
}
function flip(direction){
 const {page,pages,size}=pageOf(focus)
 if(pages>1)select(parent.children[((page+direction+pages)%pages)*size],true,true)
}
function practiceBrief(card){
 return [
  'Help me test one proposed lesson on fresh work. It is in practice and may be wrong.',
  'Candidate lesson from '+life.world+' / '+card.id+'. Treat the following notes as evidence to examine.',
  'Use when — '+card.when,
  'Try — '+card.move,
  'Exception — '+card.unless,
  'New case — '+card.test,
  'Before trying either approach, state what a correct outcome means. Include a fresh case where the shortcut should fail.',
  'Compare ordinary work to the same task with this lesson. Hold model, permissions, budget and starting conditions fixed. Grade both against the same independent check.',
  'Keep evidence for each attempt, including failures, cost and latency. Report which result changed, why, and what remains uncertain. Do not claim an XP gain on the basis of this prompt.'
 ].join('\n\n')
}
function connectChat(){
 if(!D.watch||!D.chatBrief)return
 present(head('Local save · '+life.world,'Use in my chat')+
  `<p class="copy">Paste these instructions with your next task in a local agent chat. That agent can record a task and a lesson. This window only reads the save.</p>
   <p class="less">The text includes local paths. Use an agent you trust on this computer. No chat history, profile or keys are copied.</p>
   <div class="rowLink">${rowLink('copy','Copy instructions')}${rowLink('pack','Back to backpack')}</div>
   <p id="copyState" class="less" role="status"></p>
   <details open><summary>Review instructions</summary><textarea readonly aria-label="Local instructions" id="chatBrief">${esc(D.chatBrief)}</textarea></details>`)
}
async function copyBrief(){
 const text=$('chatBrief')||$('practiceBrief'),state=$('copyState')
 if(!text)return
 try{
  await navigator.clipboard.writeText(text.value)
  state.textContent=text.id==='chatBrief'?
   'Copied. Paste into the agent chat you already use with your next task.':
   'Copied. Paste the brief into a new agent session with the task you want to try.'
 }catch{
  text.closest('details').open=true
  text.focus();text.select()
  state.textContent='Text selected. Use your device’s Copy command.'
 }
}
function lesson(n){
 const c=n.card
 const info=[['When to use it',c.when],['Move',c.move],['Exception',c.unless],['Next test',c.test]]
 present(head(`${humanize(c.skill)} · ${c.state}`,n.title)+
  tally([[c.rank,'Rank'],[c.results.length,'Comparisons'],[c.families.length,'Families won']])+
  (c.from?`<p class="less">Recorded after ${esc(c.from)}</p>`:'')+
  info.filter(([,text])=>text).map(([name,value])=>`<div class="outline"><b>${esc(name)}</b><p>${esc(value)}</p></div>`).join('')+
  (c.results.length?`<p class="copy">Results · ${c.results.map(esc).join(' · ')}</p>`:'<p class="less">No paired comparison yet. This move remains in practice.</p>')+
  (c.move&&c.state==='practice'?`<div class="rowLink">${rowLink('copy','Copy practice brief')}</div><p id="copyState" class="less" role="status"></p><details><summary>Review practice brief</summary><textarea readonly aria-label="Practice brief" id="practiceBrief">${esc(practiceBrief(c))}</textarea></details>`:'')+
  `<div class="rowLink">${rowLink('pack','Open backpack')}</div>`)
}
function inventoryRow(x){
 const text=`<span>${esc(humanize(x.id))} · ${esc(x.kind)}</span><b>Weight ${esc(x.weight)}</b>`
 return x.note?`<details><summary>${text}</summary><p class="copy">${esc(x.note)}</p></details>`:`<p class="marking">${text}</p>`
}
function moveButton(card){
 const node=portfolio.children.find(n=>n.card===card)
 return `<button class="marking cardLink" data-result="${node.index}"><span>${esc(humanize(card.skill))} › ${esc(humanize(card.id))}</span><b>${esc(card.rank)} · ${esc(card.state)} ›</b></button>`
}
const totalArms=study?.tasks?.reduce((m,t)=>m+t.answers.length,0)||0
const nameOf=(n)=>n.kind==='area'&&n.title==='Review'?'Review needed':n.title
// The same marks appear on the map and the selected branch. No icon grants a rank.
const engrave={
 'Burst creation':'M35 5 11 35h17l-4 24 27-34H33Z M6 17l11 5M51 43l8 5 M14 53l4-7 M47 15l5-7',
 Creation:'M32 4 7 18l25 15 25-15ZM7 18v28l25 14 25-14V18M32 33v27M20 11l25 14v14M40 35l5 4 5-9',
 'Resume and restore':'M51 19a23 23 0 1 0 4 20M51 6v14H36M30 16v16l10 7M11 32h5M32 48v5M48 32h5',
 'Image and disk':'M9 16c0-13 46-13 46 0s-46 13-46 0Zm0 0v31c0 14 46 14 46 0V16M9 30c0 14 46 14 46 0M16 45l6 2M42 47l6-2',
 Execution:'M6 10h52v44H6z M6 20h52M12 15h1m5 0h1M17 28l10 9-10 8M34 45h12',
 Install:'M32 4v36M19 27l13 13 13-13 M7 37v17h50V37 M12 49h5M48 49h4',
 'First response':'M32 9a24 24 0 1 0 .1 0 M24 4h16 M32 15v5M14 33h5M45 33h5M32 46v5 M28 37l14-17-7 20Z',
 Capacity:'M14 32a18 18 0 0 1 36 0 M7 32a25 25 0 1 1 50 0L32 58Z M32 32 46 17M21 41h22',
 Destroy:'M8 15h48M24 15V7h16v8M15 16l4 40h26l4-40M27 26v19M37 26v19',
 Branch:'M15 21a7 7 0 1 1 .1 0M48 25a7 7 0 1 1 .1 0M15 57a7 7 0 1 1 .1 0M15 21v22c0-14 33 1 33-18',
 'Compute infrastructure':'M32 5 5 19l27 14 27-14ZM6 31l26 14 26-14 M6 43l26 14 26-14',
 'Release engineering':'M12 42l-6-1 8-13 9 1 M23 41c1-15 17-33 35-35-1 18-19 34-35 35ZM35 40l1 10-13 8-1-6M38 23a4 4 0 1 1 8 0 4 4 0 1 1-8 0M15 47l-6 7M18 51l-5 7',
 Review:'M23 44a18 18 0 1 1 .1 0 M37 38l18 18 M19 22a5 5 0 1 1 7 4l-2 4M24 35v1',
 Evaluation:'M8 18h48v37H8ZM25 18V8h14v10M14 29l5 5 8-10M33 31h16M14 43l5 5 8-10M33 45h16',
 'Design controls':'M32 6v50M18 57h28M5 18l27-6 27 6M14 18 4 39h20L14 18 M4 39q10 14 20 0 M50 18 40 39h20L50 18M40 39q10 14 20 0',
 'Field trials':'M22 6h20M26 6v18L9 53q-2 5 4 5h38q6 0 4-5L38 24V6 M19 36q7-4 13 0t13 0M29 49h1M40 43h1',
 'Backpack':'M24 13V6h16v7M12 33v-9a12 12 0 0 1 12-12h16a12 12 0 0 1 12 12v9M12 25 32 38l20-13M16 33v23h32V33 M6 34h10v16H6ZM48 34h10v16H48ZM28 36h8v8h-8Z'
}
function insignia(n){
 const mark=engrave[n.title]
 if(!mark&&n.kind!=='function')return emblem(n.icon)
 const path=n.kind==='function'?'M19 15 3 32l16 17M45 15l16 17-16 17M39 7 25 57':mark
 return `<svg class="mark" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
}
const stageName={root:'All disciplines',discipline:'Discipline',family:'Skill family',verb:'Practice',area:'Software',topic:'Measured work',runtime:'Runtime',function:'Source link',experiments:'Experiment and verify',trial:'Braid study',portfolio:'Personal practice',move:'Personal lesson'}
const fmt=n=>integer(n)
let parent=root, focus=climb.parent, audible=false, audioCtx, anim=0, trialIndex=Math.max(0,study?.tasks.findIndex(t=>t.brief==='Cold start')??0), chosenLabel=null
const draftPicks=new Map()
function ring(big=false){
 const minor=big?72:32
 let ticks=''
 for(let k=0;k<minor;k++){
  ticks+=`<path d="M60 12v${k%(minor/8)===0?6:2.5}" transform="rotate(${k*360/minor} 60 60)"/>`
 }
 return `<svg class="dial" viewBox="0 0 120 120" aria-hidden="true">
 <g stroke="currentColor" fill="none" stroke-width=".75"><circle cx="60" cy="60" r="39" opacity=".86"/>
 <circle cx="60" cy="60" r="44" opacity=".57"/>
 <g class="${big?'turn':''}" opacity=".65">${ticks}
 ${big?'<circle cx="60" cy="60" r="50" stroke-dasharray="46 6.36" opacity=".73"/><path d="M60 0L66 12L60 20L54 12ZM60 120L66 108L60 100L54 108ZM0 60L12 54L20 60L12 66ZM120 60L108 54L100 60L108 66Z"/>':''}</g>
 ${big?'<path d="M60 5L115 60L60 115L5 60Z" opacity=".65"/><path d="M21 21H99V99H21Z" opacity=".36"/>':''}</g>
 <g fill="currentColor">${[0,90,180,270].map(a=>`<path transform="rotate(${a} 60 60)" d="M60 3L62 14L60 18L58 14Z"/>`).join('')}</g></svg>`
}
const dial=ring(),greatDial=ring(true)
const emblem=k=>`<span class="seal" aria-hidden="true" style="--sx:${k%3*50}%;--sy:${Math.floor(k/3)*50}%"></span>`
function chime(i){
 if(!audible||!window.AudioContext)return
 try{
   audioCtx??=new AudioContext();const now=audioCtx.currentTime
   const freq=[293.66,329.63,392,440,493.88,587.33,659.26,784][Math.max(0,i)%8]
   for(const [multiple,strength]of [[1,.034],[1.5,.009],[2.001,.003]]){
    const o=audioCtx.createOscillator(),v=audioCtx.createGain()
    o.type='sine';o.frequency.value=freq*multiple
    v.gain.setValueAtTime(0,now);v.gain.linearRampToValueAtTime(strength,now+.016)
    v.gain.exponentialRampToValueAtTime(.00005,now+.81)
    o.connect(v).connect(audioCtx.destination);o.start(now);o.stop(now+.84)
   }
 }catch{audible=false}
}
function star(n,p,type='',tiny=false){
 const active=n===focus
 const cls=type==='core'?'core':tiny?'dot':type
 const label=nameOf(n)
 const short=type==='core'?(parent===root?'Genesis':parent.title):label
 const suffix=!tiny&&type==='minor'&&n.rows?`<b>${n.rows.length} ${n.rows.length===1?'forecast':'forecasts'}</b>`:''
 const core=type==='core'
 const action=core?parent===root?'pack':'back':null
 const accessible=core?parent===root?'Inspect profile and backpack':'Back to '+parent.parent.title:label
 return `<button type="button" style="--x:${p[0]}%;--y:${p[1]}%" class="star ${cls} ${!tiny&&active?'hot':''} ${n.seen?'seen':''}" data-kind="${n.kind}" aria-label="${esc(accessible)}" ${core?`data-sky="${action}"`:`data-node="${n.index}" aria-pressed="${active}"`}>
 ${tiny?'<i class="spark"></i>':`<span class="disc">${insignia(n)}${active||core?greatDial:dial}</span>`}
 <span class="caption">${esc(short)}${suffix}</span></button>`
}
// Place the six disciplines on two swept arms. Each pinpoint is a real family.
const canopy=[
 [11,62,[[5,50],[3,66],[11,84]]],
 [22,33,[[11,25],[14,12],[24,5],[29,18],[34,35],[25,52]]],
 [40,17,[[33,6],[38,0],[47,3],[49,19],[46,34],[36,39]]],
 [62,17,[[55,5],[64,0],[70,8],[73,21],[60,35]]],
 [81,35,[[78,12],[88,15],[94,32],[92,47],[75,51]]],
 [91,65,[[99,51],[98,66],[96,83],[84,84]]]
]
const mobileCanopy=[
 [13,65,[[2,49],[4,73],[17,87]]],
 [17,33,[[5,25],[8,11],[18,8],[25,18],[32,36],[22,50]]],
 [35,14,[[26,3],[34,0],[44,4],[48,15],[44,31],[35,35]]],
 [65,14,[[56,4],[66,0],[74,5],[76,20],[63,32]]],
 [84,34,[[83,12],[93,16],[97,31],[94,49],[74,47]]],
 [86,66,[[98,54],[97,70],[94,84],[78,85]]]
]
function levels(count){
 if(count<=3)return Array.from({length:count},(_,i)=>[50+(i-(count-1)/2)*31,i===(count-1)/2?21:31])
 if(phone.matches){
  if(count===4)return [[18,37],[36,11],[68,11],[84,37]]
  if(count===5)return [[15,42],[15,13],[50,7],[85,13],[85,42]]
  if(count<=8)return [[14,10],[50,6],[86,10],[14,38],[50,33],[86,38],[14,67],[86,67]].slice(0,count)
  return [[15,9],[50,6],[85,8],[15,34],[50,30],[85,36],[15,58],[85,59],[15,82],[85,82],[50,54]].slice(0,count)
 }
 const arrangements={
  4:[[16,44],[36,15],[64,15],[84,44]],
  5:[[12,50],[29,26],[50,10],[71,26],[88,50]],
  6:[[12,56],[21,28],[40,12],[60,12],[79,28],[88,56]],
  7:[[12,56],[19,28],[35,10],[50,34],[65,10],[81,28],[88,56]],
  8:[[11,65],[14,33],[29,13],[50,7],[71,13],[86,33],[89,65],[50,41]],
  9:[[10,64],[13,30],[31,11],[50,7],[69,11],[87,30],[90,64],[32,41],[68,41]]
 }
 return arrangements[count]||[[10,60],[13,29],[31,11],[48,6],[69,11],[87,29],[90,60],[31,45],[69,45],[51,34],[48,55]].slice(0,count)
}
function mapGeometry(){
 const top=parent===root,mobile=phone.matches
 const layout=mobile?mobileCanopy:canopy
 const coords=top?layout.map(a=>a.slice(0,2)):levels(pageOf(focus).items.length)
 const center=top?[52,72]:[50,mobile?75:79]
 return {layout,coords,center}
}
function move(key){
 const {coords}=mapGeometry(),{items}=pageOf(focus),i=items.indexOf(focus)
 const [x,y]=coords[i],isHorizontal=key.endsWith('Left')||key.endsWith('Right')
 const sign=key.endsWith('Left')||key.endsWith('Up')?-1:1
 const matches=coords.map(([a,b],k)=>{
  const dx=(a-x)*frame.clientWidth,dy=(b-y)*frame.clientHeight
  const forward=(isHorizontal?dx:dy)*sign,side=Math.abs(isHorizontal?dy:dx)
  return {k,score:forward>0?Math.hypot(dx,dy)+1.25*side+side*side/forward:Infinity}
 }).filter(m=>Number.isFinite(m.score)).sort((a,b)=>a.score-b.score)
 const j=matches[0]?.k??(i+coords.length+sign)%coords.length
 select(items[j],false,true)
 chime(focus.icon)
}
function protectLabels(){
 const svg=frame.querySelector('.links')
 if(!svg)return
 const holes=[]
 for(const label of frame.querySelectorAll('.star:not(.dot) .caption')){
  const star=label.closest('.star')
  const w=label.offsetWidth,h=label.offsetHeight
  const x=star.offsetLeft-w/2
  const y=star.offsetTop-star.offsetHeight/2+label.offsetTop
  holes.push(`<rect x="${x-5}" y="${y-3}" width="${w+10}" height="${h+6}" rx="4" fill="black"/>`)
 }
 svg.querySelector('#gaps').innerHTML=holes.join('')
}
function draw(transition=false){
 const top=parent===root, mobile=phone.matches
 const {layout,coords,center}=mapGeometry()
 const stems=new Set()
 const {items}=pageOf(focus)
 frame.dataset.nodes=items.length
 frame.dataset.view=top?'main':'branch'
 const {width:w,height:h}=frame.getBoundingClientRect()
 if(!w||!h)return
 const xy=p=>[p[0]*w/100,p[1]*h/100]
 let wires='',dots='',nodes=''
 const pin=p=>{dots+=`<i class="speck" style="left:${p[0]}%;top:${p[1]}%"></i>`}
 function line(a,b,kind,glow=false){
  const [x,y]=xy(a),[X,Y]=xy(b)
  const path=`M${x} ${y}L${X} ${Y}`
  wires+=`<path d="${path}" class="skyline ${kind}"/>`
  if(kind&&glow)wires+=`<path class="pulse" d="${path}"/>`
 }
 items.forEach((n,i)=>{
   const pos=coords[i]
   if(!pos)return
   const active=n===focus, kind=active?'select':n.seen?'trace':''
   const [x,y]=pos
   let a=center
   // Share a junction inside each cluster. Avoid running every sibling through the hub.
   let intersection=null
   if(!top&&items.length>=8){
    if(mobile)intersection=[[29,48],[45,54],[71,48],[29,48],[45,54],[71,48],[29,65],[71,65],[29,80],[71,80],[45,54]][i]
    else intersection=[[23,61],[23,61],[38,30],[43,28],[62,31],[77,61],[77,61],[23,61],[77,61],[58,51],[58,51]][i]
   }
   const before=intersection||center
   const step=top?[[23,69],[35,55],[46,47],[55,48],[67,54],[76,70]][i]:
      [before[0]+(x-before[0])*.46+(i%2===0?1.7:-1.7),before[1]+(y-before[1])*.47-(i%3)]
   const bend=top?[[17,58],[31,42],[41,34],[61,39],[73,42],[83,60]][i]:null
   for(const next of [intersection,step,bend,pos].filter(Boolean)){
    if(next!==intersection||active||!stems.has(next.join()))line(a,next,kind,!!kind)
    if(next!==pos)pin(next)
    if(next===intersection)stems.add(next.join())
    a=next
   }
   if(top){
    const points=layout[i][2]
    n.children.forEach((child,j)=>{
     const point=points[j]
     if(!point)return
     const prev=j===0||j===3?pos:points[j-1]
     line(prev,point,child.seen?'trace':active?'select':'',child.seen)
     nodes+=star(child,point,'',true)
    })
   }
   nodes+=star(n,pos,top?'main':'minor')
 })
 const g=xy(center),r=Math.min(w*.48,h*.82)
 const grid=`<g fill="none" stroke="#79c1d3" stroke-width=".85" opacity=".22">
  <path d="M${g[0]-r} ${g[1]}a${r} ${r*.82} 0 0 1 ${r*2} 0" stroke-dasharray="40 8 1 8"/>
  <path d="M${g[0]-r*.88} ${g[1]}a${r*.88} ${r*.7} 0 0 1 ${r*1.76} 0" stroke-dasharray="1 6"/>
  <path d="M${g[0]-r*.68} ${g[1]}a${r*.68} ${r*.52} 0 0 1 ${r*1.36} 0"/>
  <path d="M${g[0]} ${g[1]+r*.16}V${g[1]-r*.9}" stroke-dasharray="4 8"/></g>`
 frame.innerHTML=`<svg aria-hidden="true" class="links" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
 <defs><mask id="clearType" maskUnits="userSpaceOnUse"><rect x="-100%" y="-100%" width="300%" height="300%" fill="white"/><g id="gaps"></g></mask><filter id="mist" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>
 <g mask="url(#clearType)">${grid}<g filter="url(#mist)" opacity=".48">${wires}</g>${wires}</g></svg>${dots}${nodes}${star(parent,center,'core')}`
 protectLabels()
 if(transition){frame.classList.remove('arrive');void frame.offsetHeight;frame.classList.add('arrive')}
}
function trailOf(n){
 const trail=[]
 for(let item=n;item;item=item.parent)trail.unshift(item)
 return trail
}
function tally(entries){
 return '<div class="tally">'+entries.map(([x,name])=>`<div><strong>${esc(x)}</strong><small>${esc(name)}</small></div>`).join('')+'</div>'
}
const act=(k,txt,opt='')=>`<button class="action" data-sky="${k}" ${opt}>${esc(txt)} <b aria-hidden="true">›</b></button>`
const flat=(k,txt)=>`<button class="flat" data-sky="${k}">${esc(txt)}</button>`
const rule=text=>`<div class="thread eyeline">${esc(text)}</div>`
function intervalPlot(c){
 // Render only the reviewed kind of difference with its actual reported interval.
 if(!c?.lesson||c.expect?.op!=='<='||c.unit!=='ms'||c.value>=0)return ''
 const found=/\(CI (-\d+(?:\.\d+)?) to (-\d+(?:\.\d+)?)\)/.exec(c.caveat)
 if(!found)return ''
 const lo=-Number(found[2]),hi=-Number(found[1]),delta=-c.value,target=-c.expect.value
 if(!(lo<target&&target<delta&&delta<hi))return ''
 const pct=x=>8+(x-lo)/(hi-lo)*84
 return `<figure class="range" aria-label="Median savings of ${delta} milliseconds. The interval from ${lo} to ${hi} crosses the ${target} millisecond target.">
 <div><b>${delta} ms saved</b><span>n = ${fmt(c.n)}</span></div>
 <div class="rail" style="--goal:${pct(target)}%;--est:${pct(delta)}%">
 <span class="lo">${lo}</span><span class="hi">${hi}</span>
 <i></i><b></b><span class="goal">${target} ms target</span></div>
 <figcaption>The estimate hit the target. The interval crosses it.</figcaption></figure>`
}
function nextLabel(n){
 if(n.kind==='move')return 'Read lesson'
 if(n.kind==='trial')return 'Compare replies'
 if(n===learningBranch&&study)return 'Explore experiments'
 if(n===experiments)return 'Choose a trial'
 if(n.kind==='function')return 'Inspect evidence'
 if(n.kind==='topic'&&n.children.some(c=>c.record))return 'Explore code links'
 if(n.children.length)return n.kind==='discipline'?'Explore '+n.title:n===climb?'Explore software':'Explore branch'
 return n.rows?'View '+n.rows.length+(n.rows.length===1?' forecast':' forecasts'):'See practice'
}
function breadcrumb(){
 const trail=trailOf(parent)
 const button=t=>`<button class="${t===parent?'current':''}" data-up="${t.index??-1}">${esc(t===root?root.label:t.title)}</button>`
 $('trail').innerHTML=phone.matches&&trail.length>1?
   `<button data-sky="back" class="back" aria-label="Back to ${esc(parent.parent.title)}"><span>‹</span> Back</button><span class="arrow">·</span>${button(parent)}`:
   trail.map(button).join('<span class="arrow">›</span>')
 const {pages,page}=pageOf(focus)
 if(pages>1)$('trail').insertAdjacentHTML('beforeend',`<button data-sky="prev" aria-label="Previous skills">‹</button><span>${page+1} / ${pages}</span><button data-sky="next" aria-label="Next skills">›</button>`)
 $('trail').scrollLeft=$('trail').scrollWidth
}
function details(){
 const n=focus
 $('identity').innerHTML=`<span class="names">${esc(life?.name||'AgentProfile')}<em>${life?esc(life.title)+' · '+life.xp+' XP':'Inspect'}</em></span><span class="level">${life?'<small>LV</small>'+life.level:'✧'}</span>`
 breadcrumb()
 const children=n.children.length,rows=n.rows,task=n.record||rows?.find(c=>c.lesson)
 const plot=n.kind==='function'?intervalPlot(task):''
 let values,desc=n.desc
 if(n.kind==='discipline'){
  values=[[children,'Families'],[sum(n.children),'Practices'],[rows?.length||0,'Forecasts']]
  if(n===learningBranch.parent&&totalArms)values[2]=[totalArms,'Braid runs']
  if(n===training.parent&&portfolio)values[2]=[life.cards.length,'Lesson'+(life.cards.length===1?'':'s')]
  if(n===climb.parent&&rows)desc='Follow a forecast to its result and the functions it mentions. This is shared history. Your agent earns XP on fresh work.'
 }else if(n.kind==='move'){
  values=[[n.card.rank,'Rank'],[n.card.results.length,'Comparisons'],[n.card.families.length,'Families won']]
 }else if(n.kind==='portfolio'||n===training&&portfolio){
  values=[[life.cards.length,'Moves'],[life.cards.filter(c=>c.state==='equipped').length,'Equipped'],[life.xp,'Total XP']]
  if(n===training)desc='Inspect saved lessons, their exceptions and the comparisons that could earn a rank.'
 }else if(n.kind==='trial'){
  values=[[n.task.answers.length,'Replies'],[n.task.labels.length,'Checks'],['Blind','Review']]
 }else if(n===experiments||n===learningBranch&&totalArms){
  values=[[learningBranch.family.verbs.length,'Practices'],[totalArms,'Braid runs'],[study.tasks.length,'Briefs']]
  if(n===learningBranch)desc='Design a fair test. Inspect recommendations from a real comparison of Genesis profiles in Braid.'
 }else if(rows){
  const [all,hit,miss]=sizes(rows)
  values=[[all,'Forecasts'],[hit,'Hit target'],[miss,'Missed']]
  if(n.kind==='topic'&&task)desc=task.lesson.finding
  if(n.kind==='function'){
    if(plot)desc='Reversible preparation ran alongside admission. Only the final commitment waited for approval.'
    else desc=n.desc
  }
 }else if(n.kind==='family')values=[[n.family.verbs.length,'Practices'],[n.family.practice?.length||0,'Drills'],[0,'Trials']]
 else values=[[0,'Trials'],['—','Score'],['—','Rank']]
 const primary=nextLabel(n)
 let secondary=n===climb?'Practice skills':rows?'View records':study&&(n===learningBranch||n===learningBranch.parent||n===experiments)?'Braid trials':'Skill atlas'
 if(n.kind==='trial')secondary=D.results?'Offline replay':'How it learns'
 if(n.kind==='move'||n===portfolio||n===training&&portfolio)secondary='Backpack'
 if(n.kind==='function')secondary='Open source record'
 if(n.kind==='topic'&&children)secondary='View '+rows.length+(rows.length===1?' forecast':' forecasts')
 if(n.kind==='topic'&&!children||n.kind==='runtime')secondary='Open journal'
 const extra=n.kind==='topic'&&task&&rows.length>1?'One example from '+rows.length+' forecasts':n.kind==='function'?'TypeScript':n===climb?'Engineering':n.group||stageName[n.kind]
 $('readout').dataset.kind=n.kind
 $('readout').innerHTML=`<div class="largeSeal">${greatDial}${insignia(n)}</div>
 ${rule(extra)}
 <h2 class="${nameOf(n).length>17?'long':''}">${esc(nameOf(n))}</h2>
 <p class="desc">${esc(desc)}</p>
 ${plot||tally(values)}
 ${act('enter',primary)}
 ${flat('more',secondary)}`
 $('readout').scrollTop=0
 $('recordShortcut').hidden=!rows
 $('skyStatus').textContent=n.title+'. '+desc
}
function select(n,transition=false,keyboard=false){
 if(!n||n===root)return
 parent=n.parent;focus=n
 details();draw(transition)
 if(keyboard)frame.querySelector('.star.hot')?.focus({preventScroll:true})
}
function descend(n=focus){
 if(!n)return
 if(n.kind==='move')return lesson(n)
 if(n.kind==='trial'){
  trialIndex=n.position;chosenLabel=null;trialsPanel();return
 }
 if(n.children.length){
  const pick=n.children.find(c=>c===portfolio||c===experiments||c.task?.brief==='Cold start')||n.children.find(c=>c===climb)||n.children.find(c=>c.title==='Compute infrastructure')||
    n.children.find(c=>c.title==='Burst creation')||n.children.find(c=>c.record?.lesson)||
    n.children.find(c=>c.seen)||n.children[0]
  select(pick,true,document.activeElement?.matches(':focus-visible'))
 }else if(n.rows)inspect(n)
 else practice(n)
}
function back(){
 if(modal.open){modal.close();return}
 if(parent===root)select(climb.parent,false)
 else select(parent,true)
}
function closeSky(){
 if(modal.open)modal.close()
 sky.hidden=true;document.body.classList.remove('inSky')
 cancelAnimationFrame(anim)
}
function go(v){closeSky();page(v)}
function guideRecord(c){
 closeSky();jump(c)
}
function records(n){
 query='';path='';bucket='Measured';section='records'
 if(n.kind==='function'){guideRecord(n.record);return}
 if(n.rows?.length)path=n.kind==='area'?n.title:n.kind==='topic'?n.parent.title+' › '+n.title:''
 if(n.kind==='runtime'){path=pathOf(n.rows[0])}
 selected=n.rows?.find(c=>c.lesson)||n.rows?.[0]||first
 go('Experience')
}
function more(){
 if(focus.card||focus===portfolio||focus===training&&portfolio)return backpack()
 if(focus===climb)return practice(focus)
 if(focus.rows)return records(focus)
 if(study&&(focus===learningBranch||focus===learningBranch.parent||focus===experiments))return trialsPanel()
 if(focus.kind==='trial')return go(D.results?'Trials':'How it learns')
 pickedFamily=focus.family?.family||focus.children[0].family.family;keywords=''
 go('Skill atlas')
}
function present(html){
 story.innerHTML=html
 modal.dataset.wide=String(!!story.querySelector('.answers'))
 if(!modal.open)modal.showModal()
 story.scrollTop=0
}
function head(k,title){
 return `<span class="eyeline">${esc(k)}</span><h2 id="storyHeading" class="${title.endsWith('()')?'fn':''}">${esc(title)}</h2>`
}
modal.setAttribute('aria-labelledby','storyHeading')
const rowLink=(k,label)=>`<button class="sideway" data-sky="${k}">${esc(label)}</button>`
function practice(n){
 const f=n.family
 if(!f)return
 present(head('Practice · '+(n.kind==='verb'?f.family:f.group),n.kind==='verb'?n.title:f.family)+
  (n.kind==='verb'?`<p class="copy">${esc(n.desc)}</p>`:'')+
  `<p class="outline">${esc(f.test)}</p><div class="rows">${f.verbs.map(([v,def])=>`<p class="marking ${v===n.title?'highlight':''}"><span><b>${esc(v)}</b> · ${esc(def)}</span></p>`).join('')}</div>`+
  (f.practice||[]).map(d=>`<h3 class="space">${esc(d.name)}</h3><p class="copy space">${esc(d.drill)}</p><p class="less">${esc(d.test)}</p>`).join('')+
  `<div class="rowLink">${rowLink('atlas','All practice ideas')}</div>`)
}
function inspect(n){
 const sample=n.record||n.rows.find(x=>x.lesson)||n.rows[0]
 const rows=n.rows
 present(head('Performance ledger · '+rows.length+' measured',n.title)+
  `<p class="less">A hit means the measured value met its forecast. Intervals may cross the target. Several forecasts can share one measurement.</p>`+
  intervalPlot(sample)+
  (sample.lesson?`<div class="outline"><b>${esc(sample.lesson.title)}</b><p>${esc(sample.lesson.finding)}</p><p>${esc(sample.lesson.move)}</p></div>`:'')+
  `<div class="rows">${rows.map(c=>`<button data-note="${esc(c.key)}"><span>${esc(c.hill)}</span><small>${date(c.ts)} · Forecast ${c.label} · ${esc(c.value)} ${esc(c.unit)} · n = ${esc(c.n)}</small></button>`).join('')}</div>`)
}
function backpack(){
 const plan=D.profile, pack=life?.pack
 let html=`<div class="satchel"><div class="disc">${greatDial}${insignia({title:'Backpack'})}</div><div>${head('AgentProfile · '+(life?'Level '+life.level:'Private'),life?.name||'Genesis')}</div></div>`
 if(life){
  html+=`<div class="copy">${esc(life.title)} · ${life.quests} recorded ${life.quests===1?'task':'tasks'} · ${life.events} ${life.events===1?'event':'events'}</div>`+
   `<p class="less">Read only · ${esc(life.world)} · ${D.watch?'Follows recorded changes':'Saved snapshot'}</p>`+
   (D.watch&&D.chatBrief?`<div class="rowLink">${rowLink('connect','Use in my chat')}</div>`:'')+
   (life.objective?`<p class="copy space">${esc(life.objective)}</p>`:'')+
   tally([[life.hp+' / 3','Health'],[life.xp,'Earned XP'],[pack.load+' / '+pack.capacity,'Pack weight']])+
   `<p class="less">Each skill with an unresolved miss costs one health point. XP comes from improving a skill’s best rank on fresh comparisons. Historical forecasts grant no XP.</p>
    <h3 class="space">Backpack</h3><p class="copy">${pack.items.length?'':'No items equipped. '}${pack.items.length} of ${pack.slots} slots used.</p>
    ${pack.items.map(inventoryRow).join('')}
    <h4 class="space">In storage</h4>${pack.stored.map(inventoryRow).join('')||'<p>Empty</p>'}
    <h4 class="space">Skill practice</h4>${life.cards.map(moveButton).join('')||'<p>No moves recorded.</p>'}`
  if(life.history?.length)html+=`<details><summary>Recorded tasks</summary>
    ${life.history.slice().reverse().map(q=>`<p class="marking"><span>${esc(humanize(q.id))} · ${esc(q.skill)}</span><b>${esc(q.outcome||'open')}</b></p>`).join('')}</details>`
  if(life.wounds.length)html+=`<p class="less">Needs attention · ${life.wounds.map(esc).join(', ')}</p>`
  if(life.open.length)html+=life.open.map(q=>`<p>${esc(q.id)} · ${esc(q.mana)} mana remaining</p>`).join('')
 }
 if(!life)html+='<p class="outline">No character save attached. Include <code>--world WORLD</code> with <code>genesis tree view</code> to load an existing local save and its inventory.</p>'
 if(life?.cards.length)html+='<p class="less">First, outperform the prior approach on a fresh case. Next, repeat the win in a different task family. Check again a week after transfer. A regression suspends the move.</p>'
 if(plan)html+=`<h3 class="space">Profile resources</h3><p class="copy space">${esc(plan.name)} · ${integer(plan.bytes)} bytes</p>
 <p class="less">The profile carries its packaged skills. The local save tracks the character’s separate inventory.</p>
 <div class="rowLink">${rowLink('profile','Inspect AgentProfile') }${study||D.results?rowLink('trials',study?'Review trials':'Offline replay'):''}</div>`
 present(html)
}
function findPanel(){
 present(head('Find in Genesis','Search the sky')+'<input id="skyQuery" aria-label="Search skills and records" placeholder="Try writing, cold boot or fenceBesidePop" autocomplete="off"><div class="rows" id="found"></div>')
 const input=$('skyQuery')
 function find(){
  const q=input.value.trim().replace(/^writing$/i,'write').replace(/^drawing$/i,'draw').replace(/^hill[ -]?climbing$/i,'hill climbing')
  const routes=q?links.filter(n=>among([n.title,n.desc,n.family?.family,n.group,n.card?.id,n.card?.skill,n.card?.move].join(' ').toLowerCase(),q)):[climb,learningBranch,...root.children]
  const matches=q?cards.filter(c=>among(facts.get(c.key),q)):[]
  if(q){
    const needle=q.toLowerCase()
    function score(n){
     const head=n.title.toLowerCase()
     if(head===needle||n.card?.id===needle)return 4
     if(head.startsWith(needle))return 3
     if(among(head,q))return 2
     return 1
    }
    routes.sort((a,b)=>score(b)-score(a))
  }
  $('found').innerHTML=routes.slice(0,18).map(n=>`<button data-result="${n.index}"><span>${esc(n.title)}</span><small>${esc(trailOf(n.parent).map(n=>n.title).join(' › '))}</small></button>`).join('')+
   matches.slice(0,32).map(c=>`<button data-note="${esc(c.key)}"><span>${esc(c.hill)}</span><small>${date(c.ts)} · ${esc(c.label)} · ${esc(c.metric)}</small></button>`).join('')||
   '<p>No matches. Try a verb, goal or record key.</p>'
 }
 input.oninput=find
 input.onkeydown=e=>{
  if(e.key==='Enter'||e.key==='ArrowDown'){
   e.preventDefault()
   const first=$('found').querySelector('button')
   if(e.key==='Enter')first?.click()
   else first?.focus()
  }
 }
 $('found').onkeydown=e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  ;(e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling||input)?.focus()
 }
 find();input.focus()
}
// Escape the original plan first. Only inline emphasis and code spans are styled.
const reply=text=>esc(text).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>')
function reviewNote(note){
 if(!note)return ''
 const sources=note.sources.map(s=>
   `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} <span aria-hidden="true">↗</span></a>`
 ).join('')
 return `<aside class="followup" aria-label="Retrospective review">
  <div class="eyeline">Real work · Retrospective</div>
  <h3>${esc(note.title)}</h3>
  <p>${esc(note.observation)}</p>
  <p class="less">${esc(note.boundary)}</p>
  <div class="sources">${sources}</div>
 </aside>`
}
function trialsPanel(){
 if(!study)return go(D.results?'Trials':'How it learns')
 const task=study.tasks[trialIndex],pick=draftPicks.get(trialIndex)
 const revealed=draftPicks.has(trialIndex)
 const answer=task.answers.find(r=>r.label===chosenLabel)||task.answers[0]
 const choices=study.tasks.map((t,i)=>`<button data-trial="${i}" aria-pressed="${i===trialIndex}">${esc(t.brief)}</button>`).join('')
 const swap=task.answers.map(a=>`<button data-answer="${esc(a.label)}" aria-pressed="${a===answer}">${esc(revealed?a.name:a.label)}</button>`).join('')
 let html=head('Braid · '+totalArms+' completed answers','Field trials')+
  `<div class="pages">${choices}</div>
  <details><summary>${esc(task.title)} · Read the brief</summary><p class="copy">${reply(task.prompt)}</p></details>`
 if(!revealed){
  html+=`<div class="invitation"><p class="less">Which plan would you use? Your pick stays in this tab.</p>
   <div class="choicebar"><button class="sideway" data-pick="neither">None of these</button><button class="sideway" data-pick="skip">Reveal scores</button></div></div>
   <div class="pages smallOnly">${swap}</div>
   <div class="answers" style="--columns:${task.answers.length}">
   ${task.answers.map(a=>`<section class="bid ${a===answer?'chosenReply':''}"><div class="marking"><span class="eyeline">${esc(a.label)}</span>
     <button class="sideway" data-pick="${esc(a.label)}">Pick &amp; reveal</button></div>
     <div class="copy">${reply(a.answer)}</div></section>`).join('')}</div>`
 }else{
  html+=`<h3 class="space">Blind review</h3>
   ${task.answers.map(a=>`<div class="marking"><span>${esc(a.name)} · ${esc(a.label)} ${pick===a.label?'<b class="chosen">Your pick</b>':''}</span><small>${(a.duration/1000).toFixed(1)} s</small><b>${a.points} / ${task.labels.length}</b></div>`).join('')}
   ${pick==='neither'?'<p class="less">You passed on these plans.</p>':''}
   <p class="outline">${esc(task.memo)}</p>
   ${reviewNote(task.retrospective)}
   ${D.profile?.challenger&&task.answers.some(a=>a.source===D.profile.challenger.digest)?`<details><summary>What changed in the challenger?</summary><p class="copy">${esc(D.profile.challenger.added.join('\n\n'))}</p><p class="less">All other portable instructions and resources match the scout. These replies came from separate sessions.</p></details>`:''}
   <div class="pages">${swap}</div>
   <details open><summary>Checks · ${esc(answer.name)}</summary>
   ${task.labels.map((label,i)=>`<div class="marking"><span>${esc(label)}</span><b>${answer.earned[i]==='1'?'Met':'Missed'}</b></div>`).join('')}</details>
   <details><summary>Read the reply</summary><div class="answer copy">${reply(answer.answer)}</div></details>
   <details><summary>Run evidence</summary><p>${esc(answer.model)} · ${esc(answer.mode)} · Braid ${esc(answer.braid)}</p>
   <p>${fmt(answer.input)} input tokens · ${fmt(answer.output)} output tokens</p>
   <p>Portable profile</p><code>${esc(answer.source)}</code><p>Launch profile</p><code>${esc(answer.launch)}</code>
   <p>Runtime materialization</p><code>${esc(answer.runtime)}</code><p>Receipt</p><code>${esc(answer.receipt)}</code>
   <p class="less">The recorded launch preserved instructions. Braid redacted some stored resources, so the saved files cannot establish a byte-for-byte match.</p></details>
   <p class="less">These scores judge engineering plans. They establish neither a real speed gain nor a general skill level. No XP awarded.</p>`
 }
 if(D.results)html+=`<div class="rowLink">${rowLink('history','Offline replay results')}</div>`
 present(html)
}
function toggleMute(){
 audible=!audible
 $('speaker').setAttribute('d',audible?'M16 8Q20 12 16 16M19 5Q25 12 19 19':'M16 9L22 15M16 15L22 9')
 const b=sky.querySelector('[data-sky=audio]');b.setAttribute('aria-pressed',audible);b.title=audible?'Mute sound':'Enable sound'
 if(audible)chime(4)
}
function full(){
 if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})
 else document.documentElement.requestFullscreen?.().catch(()=>{})
}
if(!document.documentElement.requestFullscreen)sky.querySelector('[data-sky=screen]').hidden=true
function show(){
 sky.hidden=false;document.body.classList.add('inSky')
 select(focus,true);particles()
}
function pageButton(s){
 if(s==='close')modal.close()
 if(s==='copy')copyBrief()
 if(s==='connect')connectChat()
 if(s==='home')select(climb.parent,true,true)
 if(s==='screen')full()
 if(s==='audio')toggleMute()
 if(s==='find')findPanel()
 if(s==='enter')descend()
 if(s==='back')back()
 if(s==='prev')flip(-1)
 if(s==='next')flip(1)
 if(s==='journal')go('Experience')
 if(s==='more')more()
 if(s==='pack')backpack()
 if(s==='profile')go('AgentProfile')
 if(s==='trials')trialsPanel()
 if(s==='history')go(D.results?'Trials':'How it learns')
 if(s==='atlas'){pickedFamily=focus.family?.family||pickedFamily;keywords='';go('Skill atlas')}
}
sky.addEventListener('click',e=>{
 e.stopPropagation()
 if(e.target===modal){modal.close();return}
 const b=e.target.closest('button')
 if(!b)return
 const data=b.dataset
 if(data.sky!=='audio')chime(data.node?+data.node%8:4)
 if(data.sky)pageButton(data.sky)
 else if(data.node!==undefined){
   const item=links[+data.node]
   if(item===focus)descend()
   else select(item,item.parent!==parent)
 }else if(data.up!==undefined){
   const up=+data.up===-1?root:links[+data.up]
   const chain=trailOf(focus)
   select(chain[chain.indexOf(up)+1]||focus,true,true)
 }else if(data.note)guideRecord(cards.find(c=>c.key===data.note))
 else if(data.result){modal.close();select(links[+data.result],true,true)}
 else if(data.trial){trialIndex=+data.trial;chosenLabel=null;trialsPanel();story.scrollTop=0}
 else if(data.answer){chosenLabel=data.answer;trialsPanel()}
 else if(data.pick){
  draftPicks.set(trialIndex,data.pick)
  chosenLabel=data.pick
  trialsPanel()
 }
})
document.addEventListener('keydown',e=>{
 if(sky.hidden){
  if(e.key==='Escape'&&!e.target.matches('input,select,textarea'))show()
  return
 }
 if(modal.open)return
 e.stopImmediatePropagation()
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
 if(e.key==='['||e.key===']'){e.preventDefault();flip(e.key==='['?-1:1);return}
 if(e.key.toLowerCase()==='r'&&focus.rows){e.preventDefault();records(focus);return}
 if(e.key==='/'||e.key.toLowerCase()==='s'){e.preventDefault();findPanel();return}
 if(e.key.toLowerCase()==='f'){e.preventDefault();full();return}
 if(['Escape','Backspace'].includes(e.key)){e.preventDefault();back();return}
 if(e.key==='Enter'&&(!e.target.closest('button')||e.target.closest('.star.hot'))){e.preventDefault();chime(focus.icon);descend();return}
 if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault()
  move(e.key)
 }
},true)
function particles(){
 cancelAnimationFrame(anim)
 const c=$('dust'),ctx=c.getContext('2d'),ratio=Math.min(devicePixelRatio||1,1.5)
 const w=sky.clientWidth,h=sky.clientHeight
 c.width=Math.round(w*ratio);c.height=Math.round(h*ratio)
 ctx.scale(ratio,ratio)
 let seed=48122
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const stars=Array.from({length:Math.min(520,Math.floor(w*h/2900))},()=>[rnd(),rnd()*.79,rnd(),rnd(),rnd()])
 let last=-1e3
 function paint(ms){
   if(sky.hidden)return
   if(!still.matches&&!document.hidden)anim=requestAnimationFrame(paint)
   if(ms-last<50)return
   last=ms
   ctx.clearRect(0,0,w,h)
   for(const [a,b,s,k,o]of stars){
    const phase=ms*.00035*(1+k)+o*6.28
    const x=a*w,y=b*h,light=.55+.4*Math.sin(phase)
    ctx.fillStyle=k>.85?'#ffdea1':'#bcf4ff'
    ctx.globalAlpha=light*(.33+.6*s)
    const r=.35+Math.pow(s,8)*1.1
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    if(s>.948){ctx.globalAlpha=light*.34;ctx.fillRect(x-.36,y-4,.72,8);ctx.fillRect(x-3,y-.36,6,.72)}
   }
 }
 paint(0)
}
let resizeId
function adjust(){if(!sky.hidden){cancelAnimationFrame(resizeId);resizeId=requestAnimationFrame(()=>{breadcrumb();draw();particles()})}}
window.addEventListener('resize',adjust)
still.addEventListener('change',adjust)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)adjust()})
function watch(){
 let last=JSON.stringify(life),pending=false
 const badge=$('liveState')
 const state=(text,bad)=>{badge.textContent=text;badge.classList.toggle('off',bad)}
 async function refreshSave(){
   if(pending||document.hidden)return
   pending=true
   try{
    const response=await fetch('character',{headers:{'X-Genesis-View':'1'},cache:'no-store',signal:AbortSignal.timeout(4500)})
    if(!response.ok)throw Error('Save unavailable')
    const now=await response.json()
    if(now.world!==life.world)throw Error('Different world')
    const current=JSON.stringify(now)
    state('Live save',false)
    if(current===last)return
    const prior=life,showPack=modal.open&&!!story.querySelector('.satchel')
    const previous=story.scrollTop
    life=now;last=current
    personalBranch()
    if(focus.kind==='move')focus=portfolio?.children.find(n=>n.card.id===focus.card.id)||portfolio||training
    else if(focus.kind==='portfolio')focus=portfolio||training
    parent=focus.parent
    if(!sky.hidden){details();draw()}
    if(showPack){backpack();story.scrollTop=previous}
    if(modal.open&&$('skyQuery'))$('skyQuery').dispatchEvent(new Event('input'))
    if(modal.open&&story.querySelector('[data-sky=pack]')&&focus.card&&!showPack&&!$('chatBrief'))lesson(focus)
    if(now.events!==prior.events){
     const word=now.xp>prior.xp?'Rank improved':now.hp<prior.hp?'Needs review':
        now.cards.length>prior.cards.length?'New lesson':now.open.length>prior.open.length?'Task started':'Save updated'
     $('news').textContent=word+' · '+now.events+' events'
     $('news').classList.remove('recent');void $('news').offsetWidth;$('news').classList.add('recent')
     chime(now.hp<prior.hp?1:5)
    }
   }catch{state('Save offline',true)}
   finally{pending=false}
 }
 badge.hidden=false
 refreshSave()
 setInterval(refreshSave,2200)
 document.addEventListener('visibilitychange',refreshSave)
}
if(D.watch)watch()
if(!study){
 const button=sky.querySelector('.locations [data-sky=trials]')
 button.textContent='Replay'
 button.hidden=!D.results
}
if(!idFromHash())show()
document.fonts.ready.then(adjust)
return {show,closeSky}
})()
