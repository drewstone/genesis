# The decision

**Before each assault you can see where they will come and where the great gun is pointing, and you have hands for about two jobs: do you spend them on the stretch about to be attacked, the stretch about to be shot, or on having more hands later?**

What makes it hard: every answer costs you one of the others.

- The great gun is trained on whatever you have built up most. Put everything in one place and you have chosen its next target.
- Earth swallows the ball that would shatter stone. It is also a ramp, so men climb it in half the time. Each hour in a row the gun stays on one place, stopping it takes one more load.
- Your own small guns cut down crowds. On bare stone they also shake your wall to pieces, and they barely scratch armour.
- Crossbows on a tower cover the stretch on each side and go through armour, one man at a time.
- Greek fire clears a ditch, if you light it at the right second. There are three jars for the whole night, so each one is "now, or keep it for the Janissaries?"
- The armoured company can stop anything, in one place.
- Carts sent into the city bring one more hand for every assault after this one, and for this one they do nothing.

You start with earth and small guns. Crossbows, carts and Greek fire arrive one at a time with the next three assaults. The whole night's order is drawn at the top from the start, and nights come in three shapes: wave after wave, everywhere at once, one great push.

## Where these come from

The first three are what happened. Earth and barrels heaped in the gaps smothered cannonballs "like stones thrown into mud", while the walls and towers could not take the defenders' own guns, whose firing "shook the walls, and did more damage to them than to the enemy". Packed with five or ten lead balls the size of walnuts, one shot could kill two or three men. The great gun could be fired about seven times a day. All from Roger Crowley, [The Guns of Constantinople](https://historynet.com/the-guns-of-constantinople/).

Where the great gun points, what a job costs, how long a climb takes, and seven shots in one night are ours, made up so the game can be played. The real gun took a day to fire seven.

## Does it hold up

Scripted players, 45 nights each, `node making/plans.cjs 45`. This shows that plans matter. It does not show that anyone will enjoy it.

A scripted plan is only as good as the hand that plays it, so each one is played twice. The good hand lights the fire at its best second and moves the company twice a second. The clumsy one is up to a second and a half early or late, and looks up every two and a half seconds.

| The plan | Good hand | Clumsy hand |
|---|---|---|
| One idea: Greek fire wherever they come, earth under the gun | 0 | 0 |
| One idea: guns until the fire arrives, then fire | 4 | 4 |
| One idea: only ever push down tonight's number | 8 | 4 |
| One idea: crossbows | 3 | 2 |
| One idea: one strong place | 2 | 2 |
| One idea: guns wherever they come | 1 | 2 |
| Guns behind earth; earth only; random; nothing | 0 | 0 |
| Guns that move with the attack, saving what the great gun is about to take | 28 | 26 |
| Drawing them to one strong place, and mending every other hole | 30 | 25 |
| A net of crossbows, carts when it is quiet | 11 | 13 |

Before the jars were counted, the first of these won 57 nights in 60 with a good hand and 3 in 60 with a clumsy one. My first test had given it 0%, because its hand lit the fire too early.

So there are two good ways to win, and a third that is weak. Which is best depends on the night: out of 15 nights of each shape, moving guns win 12, 9 and 7, and one strong place wins 13, 7 and 10. On 32 of the 45 nights some of the three win and some lose.

`node making/without.cjs <piece> 18` takes one piece away. With everything, at least one of the three plans reaches sunrise on 17 nights in 18. Without earth, 0. Without small guns, 3. Without crossbows, 12. Without carts or without Greek fire it is still 17, so neither is needed to win. That was measured just before the first assault was made smaller and the carts quicker.

## What the best of the kind do

From playing knowledge and general design writing. I found no maker's account of these particular choices, so treat this as my reading, not theirs.

| | What you see before you commit | What you give up | What you earn | When a plan that worked stops working |
|---|---|---|---|---|
| Plants vs. Zombies | Which zombies are coming, and which lane each is in | A sunflower now is a shooter you do not have yet | Sun, faster the more you risked early | A new zombie walks straight past the plant you relied on |
| Kingdom Rush | The path, and the next wave's kinds | A tower spot, for the whole level | Gold for kills, more for calling a wave early | Armour arrives and your archers stop mattering |
| Bloons | The track | Money now against a stronger tower later | Money for every pop | Leads and camouflage need an answer you may not have bought |
| They Are Billions | The edge of the map the swarm will come from | Walls you built are walls you must man | Land, and people | One gap anywhere and it all goes |

Shared by all four: you see the problem before you pay, what you pay for stays, and the next problem is one your answer to the last one does not fit.
