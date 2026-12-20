'use strict'
;(() => {
  const G = Genesis, { chapters, items, predict } = Course
  const by = id=>document.getElementById(id)
  const escape = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const name=escape(GenesisSeed.character)
  const urlKey='genesis-valley-v1'
  const outfits=Object.keys(G.outfits)
  const icons = (el=document)=>el.querySelectorAll('[data-icon]').forEach(c=>Paint.icon(c,c.dataset.icon))
  const icon = (key,cl='')=>'<canvas class="'+cl+'" data-icon="'+key+'" aria-hidden="true"></canvas>'
  const action = (label,id,style='main')=>'<button class="'+style+'" data-action="'+id+'">'+label+(style==='main'?' <span class="arrow" aria-hidden="true">→</span>':'')+'</button>'
  const header = (label,c)=>'<div class="eyebrow"><span>'+label+'</span>'+icon(c.icon)+'</div>'
  const pill = (label,ok)=>'<span class="pill '+(ok?'success':'')+'">'+label+'</span>'
  const bars = (n,max)=>Array.from({length:max},(_,i)=>'<i class="'+(i<n?'filled':'')+'"></i>').join('')
  const state=()=>({s:G.fresh(),at:1,chapter:0,phase:'story',gear:'hood',attempt:0,clues:[],exam:0,
    choice:null,last:null,student:null})
  let g, log=[], memory=true, note=''
  const current=()=>chapters[g.chapter]
  const open=()=>g.s.quests[current().id]
  const cardID=()=>current().id+'-'+g.attempt
  const apply=(type,id,data={})=>G.apply(g.s,{type,id,...data,at:g.at++})
  const trace = w=>JSON.stringify(w.events)
  function boot() {
    g=state()
    for(const {id,kind,note} of items) apply('stash',id,{kind,note})
    apply('equip','quill')
  }
  function begin() {
    const ch=current()
    if(!open()) apply('start',ch.id,{goal:ch.worlds[0].question,input:trace(ch.worlds[0]),skill:ch.id,stat:'empathy',gear:g.gear})
  }
  function trialData(ch,world,rule) {
    return {family:world.family,input:trace(world),expected:world.answer,
      before:predict(ch.baseline,world.events), after:predict(rule,world.events)}
  }
  function graduate() {
    const pupil=G.fresh()
    const results=[]
    for (const ch of chapters) {
      const lesson=G.gift(g.s,G.recall(g.s,ch.id).id)
      const id='student-'+ch.id
      G.apply(pupil,{type:'study',id,...lesson,at:g.at++})
      const rule=ch.options.find(o=>o.text===lesson.move).id
      const tests=[]
      for(const w of ch.worlds.slice(5)) {
        const data=trialData(ch,w,rule)
        const result=G.apply(pupil,{type:'trial',id,...data,at:g.at++})
        tests.push({title:w.title,verdict:result.verdict})
      }
      results.push({label:ch.label,tests})
    }
    g.student={results,xp:G.score(pupil).xp}
    g.phase='graduate'
  }
  function act(key) {
    const [verb,arg]=key.split(':')
    const ch=current(), w=ch.worlds[0], q=open()
    if(verb==='item' && items.some(i=>i.id===arg) && (!q || q.outcome)) {
      apply(g.s.pack.includes(arg)?'store':'equip',arg)
    } else if(verb==='gear' && !q) {
      g.gear=outfits[(outfits.indexOf(g.gear)+(arg==='left'?2:1))%3]
    } else if(verb==='cast' && g.phase==='story') {
      begin()
      const result=apply('cast',ch.id,{spell:arg})
      if(arg!=='tea') g.clues.push(({lantern:ch.hint,hammer:ch.crack,mirror:ch.mirror})[arg])
      else note=result.effect
    } else if(verb==='ask' && g.phase==='story') {
      begin()
      const answer=predict(ch.baseline,w.events)
      apply('finish',ch.id,{outcome:answer===w.answer?'pass':'miss',evidence:w.answer})
      g.phase='lesson'
    } else if(verb==='teach' && ['lesson','retry'].includes(g.phase)) {
      const chosen=ch.options.find(o=>o.id===arg)
      if(!chosen || (g.phase==='retry' && g.choice===arg)) throw new Error('Select a new rule.')
      g.choice=arg
      if(g.phase==='retry') g.attempt++
      const parent=g.chapter?G.recall(g.s,chapters[g.chapter-1].id):null
      apply('learn',cardID(),{from:ch.id,when:w.question,move:chosen.text,unless:ch.exception,
        test:'Predict a seeker’s destination when the audience changes.',needs:parent?[parent.id]:[]})
      g.exam=0
      g.last=null
      g.phase='exam'
    } else if(verb==='test' && g.phase==='exam') {
      const world=ch.worlds[1+2*g.attempt+g.exam]
      const data=trialData(ch,world,g.choice)
      const result=apply('trial',cardID(),data)
      g.last={...data,...result,title:world.title,story:world.story}
      if(result.verdict!=='win') {
        if(result.state!=='suspended') apply('retire',cardID())
        g.phase='retry'
      } else if(result.state==='equipped') g.phase='pass'
      else g.exam++
    } else if(verb==='next' && g.phase==='pass' && g.chapter<2) {
      g.chapter++
      Object.assign(g,{phase:'story',choice:null,clues:[],exam:0,attempt:0,last:null})
    } else if(verb==='student' && g.phase==='pass' && g.chapter===2) {
      graduate()
    } else throw new Error('That move is unavailable.')
  }
  function restore(sequence) {
    boot()
    for(const code of sequence) act(code)
    note=''
  }
  function save() {
    if(!memory) return
    try { localStorage.setItem(urlKey,JSON.stringify(log)) }
    catch { memory=false }
  }
  function step(key) {
    note=''
    try {
      act(key); log.push(key); save()
    } catch(error) {
      restore(log)
      note=error.message
    }
    render()
    if(!['gear','cast','item'].includes(key.split(':')[0])) {
      by('quest').focus({preventScroll:true})
      if(by('quest').getBoundingClientRect().bottom > innerHeight-8)
        by('quest').scrollIntoView({block:'nearest'})
    }
  }
  function story(ch,w,answer) {
    const knapsack=open()?.carried||g.s.pack
    const hints=[...g.clues]
    if(knapsack.includes('tome')&&!hints.includes(ch.hint)) hints.unshift(ch.hint)
    if(knapsack.includes('lens')) hints.push('Audience · '+w.events.map(e=>e.place+' — '+
      ([e.audience.includes('s')?w.who:'',e.audience.includes('w')?w.watcher:''].filter(Boolean).join(' & ')||'unseen')).join(' · '))
    return header('Quest 0'+(g.chapter+1)+' &nbsp;✦&nbsp; '+ch.region,ch)+
      '<h2>'+w.title+'</h2><p>'+w.story+'</p><p class="question">'+w.question+'</p>'+
      hints.map(t=>'<p class="clue">'+t+'</p>').join('')+
      (knapsack.includes('quill')?'<p class="sub muted">Oracle quill &nbsp;✦&nbsp; '+name+' predicts '+answer+'.</p>':'')+
      '<div class="actions">'+action('Ask '+name,'ask')+'</div>'
  }
  function lesson(ch,w,answer) {
    const retry=g.phase==='retry'
    return header(retry?'Counterexample':'A blind spot &nbsp;·&nbsp; −1 HP',ch)+
      '<h2>'+(retry?'The rule broke.':'Teach '+name+' a rule')+'</h2>'+
      (retry?'<p>'+g.last.story+'</p><p class="sub"><b>The shortcut chose '+g.last.after+'.</b> The answer was '+g.last.expected+'. Its XP can’t be earned twice.</p>':
        '<p>I chose <b>'+answer+'</b>. '+(w.watcher?w.watcher+' expected '+w.who+' to head for ':w.who+' went to ')+'<b>'+w.answer+'</b>.</p><p class="sub muted">'+w.story+'</p>')+
      '<div class="actions">'+ch.options.map((option,i)=>action('<span class="key">'+(i?'B':'A')+'</span>'+option.text,'teach:'+option.id,'choice')).filter((_,i)=>!retry||ch.options[i].id!==g.choice).join('')+'</div>'
  }
  function exam(ch) {
    const w=ch.worlds[1+2*g.attempt+g.exam]
    const rule=ch.options.find(o=>o.id===g.choice)
    return header('Field trial &nbsp; '+(1+g.exam)+' of 2',ch)+
      (g.last?'<p class="sub"><b>'+g.last.title+' · Correct!</b> I changed my guess from '+g.last.before+' to '+g.last.after+'. '+(g.last.earned?'+1 XP':'')+'</p>':'')+
      '<h2>'+w.title+'</h2><p>'+w.story+'</p><p class="question">'+w.question+'</p><p class="clue">'+rule.text+'</p>'+
      '<div class="actions">'+action('Try the rule','test')+'</div>'
  }
  function pass(ch) {
    const inv=G.pack(g.s)
    return header('Level up &nbsp;✦&nbsp; +1 HP',ch)+'<h2>'+ch.label+' learned!</h2>'+
      '<p>I chose <b>'+g.last.after+'</b> instead of '+g.last.before+'. My new rule worked in two different stories.</p>'+
      '<p class="clue">'+G.recall(g.s,ch.id).move+'</p>'+
      '<div class="results">'+pill('Level '+G.score(g.s).level,true)+pill(inv.capacity+' pack weight',true)+pill(inv.slots+' slots',true)+'</div>'+
      '<div class="actions">'+(g.chapter===2?action('Teach an apprentice','student'):action('Travel to '+chapters[g.chapter+1].region,'next'))+'</div>'
  }
  function graduateView(ch) {
    return header('Final trial &nbsp;✦&nbsp; The apprentice',ch)+'<h2>A new teacher</h2>'+
      '<p>Fern started with zero XP and just my three rules. She faced six stories I hadn’t seen.</p>'+
      g.student.results.map(row=>'<p class="sub recap"><b>'+row.label+'</b><br>'+row.tests.map(t=>t.title+' '+(t.verdict==='win'?'✓':'×')).join(' · ')+'</p>').join('')+
      '<p class="question">Fern earned '+g.student.xp+' XP of her own.</p>'+
      '<div class="actions">'+action('Read our journal','journal')+'</div>'
  }
  function render() {
    const ch=current(), w=ch.worlds[0], q=open(), gear=G.outfits[g.gear]
    const stats=G.score(g.s), bag=G.pack(g.s)
    const answer=predict(ch.baseline,w.events)
    by('hero-name').textContent=GenesisSeed.character
    by('level').textContent='Lv. '+stats.level
    by('hearts').innerHTML=[0,1,2].map(i=>icon('heart',i<stats.hp?'':'lost')).join('')
    by('hearts').setAttribute('aria-label',stats.hp+' of 3 health')
    by('mana').innerHTML=bars(q?.mana??3,3)
    by('mana').setAttribute('aria-label',(q?.mana??3)+' of 3 mana')
    by('load').textContent=bag.load+'/'+bag.capacity
    by('outfit').textContent=gear.name
    by('left').disabled=by('right').disabled=!!q
    valley(by('land'),g.chapter)
    by('land').setAttribute('aria-label',ch.region+' at dusk')
    const mood=['pass','graduate'].includes(g.phase)?'happy':['lesson','retry'].includes(g.phase)?'sad':'ready'
    Paint.hero(by('hero'),g.gear,mood)
    by('hero').setAttribute('aria-label',GenesisSeed.character+' wearing the '+gear.name)
    by('magic').innerHTML=['lantern','hammer','mirror','tea'].map(key=>{
      const price=G.cost(g.gear,key), tea=key==='tea', favored=gear.spell===key
      const label=tea?'Tea':key[0].toUpperCase()+key.slice(1)
      const used=tea?q?.tea:q?.casts.includes(key)
      const disabled=g.phase!=='story'||used||(tea?(q?.mana??3)>=3:(q?.mana??3)<price)
      return '<button data-action="cast:'+key+'" class="'+(favored?'favored':'')+'" title="'+(tea?'Restore up to 2 MP once per quest.':G.spells[key])+'" '+(disabled?'disabled':'')+'>'+icon(key)+'<span>'+label+' <small class="'+(favored?'best':'')+'">'+(used?'Used':(tea?'+2':price)+' MP')+'</small></span></button>'
    }).join('')
    by('discount').textContent=q?.outcome?(g.phase==='graduate'?'Training complete · Open your journal to play again.':'Powers recharge at the next quest.'):
      (q?'Outfit locked. Tap another power for a clue.':'Swap outfits to save mana. Tap a power for a clue.')
    by('quest').innerHTML=g.phase==='story'?story(ch,w,answer):g.phase==='exam'?exam(ch):
      g.phase==='pass'?pass(ch):g.phase==='graduate'?graduateView(ch):lesson(ch,w,answer)
    by('xp').textContent=stats.xp+' / 6 XP'
    by('xpbar').innerHTML=bars(stats.xp,6)
    by('tree').innerHTML=chapters.map((c,i)=>{
      const done=G.recall(g.s,c.id), locked=i>g.chapter
      const status=done?'Learned':locked?'Locked':g.s.branches[c.id]?.best?'Practicing':'Current quest'
      return (i?'<span class="link '+(i<=g.chapter?'on':'')+'"></span>':'')+
        '<button class="node '+(done?'done':locked?'locked':'now')+'" data-action="skill:'+i+'">'+
          icon(locked?'lock':c.icon)+'<span>'+c.label+'<span class="second">'+status+'</span></span></button>'
    }).join('')
    by('saved').textContent=memory?'Saved in this browser':'This tab only'
    by('message').textContent=note
    by('message').hidden=!note
    icons()
  }
  function show(title,body) {
    by('inside').innerHTML='<h2 id="panel-title">'+title+'</h2>'+body
    if(!by('panel').open) by('panel').showModal()
  }
  function pack() {
    const bag=G.pack(g.s)
    const locked=!!open()&&!open().outcome
    show('Pack &amp; chest','<p><b>'+bag.load+' / '+bag.capacity+' weight · '+bag.items.length+' / '+bag.slots+' slots</b></p>'+
      '<p>'+(locked?'This pack is in use. Change it after the quest.':'Carry an item to use it on the next quest. Put it back to free up space.')+'</p>'+
      items.map(item=>{
        const on=g.s.pack.includes(item.id), weight=g.s.chest[item.id].weight
        const full=!on&&(bag.load+weight>bag.capacity||bag.items.length>=bag.slots)
        return '<div class="bag-row"><div><b>'+item.label+'</b><span>'+(on?'In pack':'In chest')+' · '+weight+' weight</span><span>'+item.note.split('. ')[0]+(item.note.includes('. ')?'.':'')+'</span></div>'+
          '<button data-action="item:'+item.id+'" '+(locked||full?'disabled':'')+'>'+(on?'Store':full?'Full':'Carry')+'</button></div>'
      }).join('')+'<p class="muted">Each learned skill adds two weight. The second also unlocks a third slot.</p>')
  }
  function journal() {
    const sheet=G.sheet(g.s,g.at)
    show(name+'’s journal','<p class="muted">Level '+sheet.level+' · '+sheet.title+' · '+sheet.xp+' XP</p>'+
      '<p>I want to predict what people believe, even when I know more than they do. Then I want to teach a friend.</p>'+
      chapters.map(ch=>{
        const c=G.recall(g.s,ch.id)
        return '<p><b>'+ch.label+'</b><br>'+(c?c.move+' Two stories passed.':g.s.wounds.has(ch.id)?'I missed this one. I still need a rule that travels.':'No evidence yet.')+'</p>'
      }).join('')+(g.student?'<p><b>Fern · '+g.student.xp+' XP</b><br>My lessons can travel inside this story world. Try changing the assumptions before relying on them elsewhere.</p>':'')+
      '<div class="actions">'+action('Start over','reset','')+'</div>')
  }
  function help() {
    show('How to play','<p>Teach '+name+' to see through someone else’s eyes. Ask for a prediction, then pick a rule that might repair a mistake.</p>'+
      '<p><b>Health</b> · A miss costs a heart. Two wins in different stories heal it. You earn each rank once.</p>'+
      '<p><b>Mana</b> · Change outfits before casting. Lantern traces observations, Hammer finds a weakness and Mirror switches viewpoints. Tea restores up to two mana.</p>'+
      '<p><b>Backpack</b> · Carried items reveal clues. Your pack grows as your lessons travel.</p>'+
      '<p class="muted">This is a scripted reasoning game. Its rules, stories and save live in your browser. The agent’s work record stays separate.</p>')
  }
  function details(i) {
    const ch=chapters[i], card=G.recall(g.s,ch.id)
    const tests=G.sheet(g.s,g.at).cards.filter(c=>c.skill===ch.id)
    show(ch.label,'<p>'+(['Track what one person witnessed.','Add what they heard from others.','Track what one person thinks another knows.'][i])+'</p>'+
      '<p>'+(i?'Requires '+chapters[i-1].label+'.':'Your first skill.')+'</p>'+
      (card?'<p><b>'+card.move+'</b></p><p>Watch out · '+card.unless+'</p>':'')+
      (tests.length?tests.map(t=>'<p>'+t.rank+' · '+t.state+'<br>'+(t.results.join(' · ')||'Waiting for a trial')+'</p>').join(''):'<p>No field trials yet.</p>'))
  }
  by('bag').onclick=pack
  by('journal').onclick=journal
  by('help').onclick=help
  by('close').onclick=()=>by('panel').close()
  by('left').onclick=()=>step('gear:left')
  by('right').onclick=()=>step('gear:right')
  document.addEventListener('click',event=>{
    const key=event.target.closest('[data-action]')?.dataset.action
    if(!key) return
    if(key.startsWith('skill:')) details(Number(key.split(':')[1]))
    else if(key==='journal') journal()
    else if(key.startsWith('item:')) { step(key); pack() }
    else if(key==='reset') show('Start over?','<p>This clears only the training game in this browser.</p><div class="actions">'+action('Clear training save','confirm')+action('Keep playing','cancel','')+'</div>')
    else if(key==='cancel') by('panel').close()
    else if(key==='confirm') {
      by('panel').close(); log=[]; restore(log); save(); render()
      by('quest').focus()
    } else step(key)
  })
  try {
    const raw=localStorage.getItem(urlKey)
    if(raw) {
      const sequence=JSON.parse(raw)
      if(!Array.isArray(sequence)||sequence.some(k=>typeof k!=='string')) throw new Error('Invalid save')
      log=sequence
    }
    restore(log)
  } catch {
    log=[]; boot(); memory=false
    note='Training save unavailable. Starting a new story in this tab.'
  }
  render()
})()
