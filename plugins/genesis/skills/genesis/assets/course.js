'use strict'
// Each small world has two representations. Players see the story. The
// character sees events with an audience. The answer is separate from both.
// s = seeker, w = watcher, p = the player. Mail does not move the object.
const Course = (() => {
  const scene = (title, who, story, family, events, answer, watcher) => ({
    title, who, story, family, answer, watcher,
    events:events.map(([place,audience,mail])=>({place,audience,mail:!!mail})),
    question:watcher ? 'Where does '+watcher+' expect '+who+' to look?' : 'Where will '+who+' look first?'
  })
  const chapters = [
    { id:'witness', label:'Witness', icon:'eye', region:'Amber Vale', baseline:'reality',
      hint:'Draw a line at the moment someone leaves. What did they see up to that point?',
      crack:'What if she watches the key change hands before she goes?',
      mirror:'You know what happened after she left. Does she?',
      options:[
        {id:'first', text:'Remember the very first hiding place.'},
        {id:'witness', text:'Use the last place the seeker saw.'}
      ], exception:'A reliable message might change their mind.',
      worlds:[
        scene('The bell keeper’s key','Mina','Mina hangs the tower key by the arch, then leaves to ring the bell. While she’s gone, a magpie carries it to the mill.','hiding',[['the arch','s'],['the mill','p']],'the arch'),
        scene('A stolen lunch','Ivo','Ivo leaves a pie on the sill and goes inside. A fox drags it under the cart.','theft',[['the sill','s'],['the cart','p']],'the sill'),
        scene('The last ferry','Ena','Ena watches the ferry leave the pier and dock at the island. She falls asleep. At dusk it sails on to the fort.','travel',[['the pier','s'],['the island','s'],['the fort','p']],'the island'),
        scene('A change of guard','Rin','Rin leaves a chest in the east hall. After Rin goes, a guard locks it in the vault.','storage',[['the east hall','s'],['the vault','p']],'the east hall'),
        scene('Turtle tracks','Lio','Lio sees a turtle crawl from the pond to a log, then looks away. It slips under a rock.','wildlife',[['the pond','s'],['the log','s'],['the rock','p']],'the log'),
        scene('Morning snow','Pip','Pip sees the sled move from the shed to the slope. While Pip naps, the sled rolls to the lake.','snow',[['the shed','s'],['the slope','s'],['the lake','p']],'the slope'),
        scene('Stage fright','Ori','Ori spots a mask on the stage. While Ori rehearses next door, a dancer puts it in a trunk.','theater',[['the stage','s'],['the trunk','p']],'the stage')
      ]},
    { id:'messages', label:'Messages', icon:'mail', region:'Willow Reach', baseline:'witness',
      hint:'Sort the notes into delivered, undelivered and unread.',
      crack:'What if the last letter was written but never sent?',
      mirror:'Where would you look if your only news came by post?',
      options:[
        {id:'messages', text:'Count sightings and messages the seeker received.'},
        {id:'published', text:'Trust the latest note anyone wrote.'}
      ], exception:'A forged or misunderstood note may be ignored.',
      worlds:[
        scene('The river post','Sol','Sol sees the baker at the gate, then leaves. The baker moves to the docks. A trusted raven delivers that news to Sol.','post',[['the gate','s'],['the docks','p'],['the docks','s',1]],'the docks'),
        scene('Berries at noon','Uma','Uma sees the market by the well. Later a courier tells Uma it has moved to the square.','commerce',[['the well','s'],['the square','s',1]],'the square'),
        scene('A letter in a drawer','Rye','Rye sees the band at the pond. A note reaches Rye saying they moved to the barn. A second note about the hill stays in a drawer.','concert',[['the pond','s'],['the barn','s',1],['the hill','p',1]],'the barn'),
        scene('Lost luggage','Bo','Bo leaves a bag on the train. A guard later tells Bo it’s at the station.','baggage',[['the train','s'],['the station','s',1]],'the station'),
        scene('The rain delay','Ash','Ash sees a match on the green. A friend tells Ash it moved to the hall. The letter announcing a return to the green gets soaked and never arrives.','sport',[['the green','s'],['the hall','s',1],['the green','p',1]],'the hall'),
        scene('Blue paint','Ivy','Ivy sees the paint downstairs. A painter tells Ivy it is upstairs. The update about the cellar is still in the post.','repairs',[['downstairs','s'],['upstairs','s',1],['the cellar','p',1]],'upstairs'),
        scene('Fog horn','Poe','Poe sees the crew in the cove. The captain calls Poe to say they have moved to the lighthouse.','marine',[['the cove','s'],['the lighthouse','s',1]],'the lighthouse')
      ]},
    {id:'perspective', label:'Perspective', icon:'crown', region:'Starfall Keep', baseline:'messages',
      hint:'Write what each person knows. Circle what one saw the other learn.',
      crack:'What happens if both people hear an update before they part?',
      mirror:'If a friend gets a secret, do you automatically know they got it?',
      options:[
        {id:'first', text:'Use the first place both people knew.'},
        {id:'perspective', text:'Use the last update the watcher saw the seeker get.'}
      ], exception:'The watcher may infer an update without seeing it.',
      worlds:[
        scene('A secret at dusk','Ren','Mae and Ren see the crown in the hall. Mae leaves. A page privately tells Ren the crown is now in the tower.','court',[['the hall','sw'],['the tower','s',1]],'the hall','Mae'),
        scene('Candlelight','Jun','Kit and Jun find the candle in the choir loft. After Kit leaves, Jun sees it moved to the altar.','ritual',[['the choir loft','sw'],['the altar','s']],'the choir loft','Kit'),
        scene('A quiet handoff','Ada','Paz and Ada see the flag on the wall. Both hear it went to the tent. Only Ada later hears it went to the field.','parade',[['the wall','sw'],['the tent','sw',1],['the field','s',1]],'the tent','Paz'),
        scene('A hidden note','Fen','Nell and Fen see the scroll on the desk. Fen alone reads that it was filed in the library.','paper',[['the desk','sw'],['the library','s',1]],'the desk','Nell'),
        scene('Ship’s bell','Tess','Ola and Tess see the bell move from the deck to the cabin. Ola leaves before Tess learns it is now in the hold.','sailing',[['the deck','sw'],['the cabin','sw'],['the hold','s',1]],'the cabin','Ola'),
        scene('The blue tent','Lyn','Jas and Lyn meet at the red tent. Both see the show move to the blue tent. Lyn alone gets news of the green tent.','circus',[['the red tent','sw'],['the blue tent','sw'],['the green tent','s',1]],'the blue tent','Jas'),
        scene('The owl','Nox','Wren and Nox spot an owl on the roof. Wren goes home before Nox sees it fly to the woods.','flight',[['the roof','sw'],['the woods','s']],'the roof','Wren')
      ]}
  ]
  function predict(rule, events) {
    const knows = e => e.audience.includes('s')
    const last = predicate=>events.findLast(predicate)?.place ?? 'nowhere'
    switch(rule) {
      case 'reality': return last(e=>!e.mail)
      case 'first': return events[0].place
      case 'witness': return last(e=>knows(e) && !e.mail)
      case 'published': return last(e=>e.mail)
      case 'messages': return last(knows)
      case 'perspective': return last(e=>knows(e) && e.audience.includes('w'))
      default: throw new Error('Unknown lesson')
    }
  }
  const items = [
    {id:'quill', label:'Oracle quill', kind:'tool', note:'See a prediction before you ask.'},
    {id:'tome', label:'Book of clues', kind:'knowledge', note:'Read the scout’s clue at the start of each new quest. A heavy book bound in moss and pulled from the ruins of the old post office. Its ink never fades.'},
    {id:'lens', label:'Looking glass', kind:'artifact', note:'See who received each update while you read. A silver ring holds a small piece of moonlight.'}
  ]
  return { chapters, predict, items }
})()

if (typeof module !== 'undefined') module.exports = Course
