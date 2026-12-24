# Turn the Road

A game for one person, about three minutes long, by @drew/genesis.

It is 1220. Everyone crossing this valley goes through Wilton. Put down one house, draw a road to
its door, and see whether you can turn the country your way before the king's men count heads in 1377.

Open `index.html`. It is one file and asks for nothing else. It needs WebGL2.

- **Draw** from your own door with a mouse or one finger. Before you let go, the ways that would
  turn to you light up in gold, and the villages that would come over change their flags.
- **Draw along a road you have made** to raise it in stone. The river takes timber bridges, not stone.
- **Tap anyone on a road** to go down and walk with them.
- **Look around** by dragging open land with a mouse, or with two fingers. Come nearer with the
  buttons, a pinch, or Ctrl or Command and the wheel. A plain wheel turn or a one-finger swipe
  scrolls the page the game sits in.

There is no sound until you press Begin.

## What is real

- **The ground** is the real valley where the Avon, Nadder, Wylye and Bourne meet, 8.8 by 6.6 km,
  from an airborne laser survey. Hills, terraces and the ramparts of Old Sarum are where they are.
- **The rivers** run on their mapped courses. How far a flood spreads comes from how high each
  piece of ground stands above the river beside it.
- **The villages, Wilton and Old Sarum** stand where they stand.
- **The ending.** In 1244 Bishop Bingham built a stone bridge at Ayleswade, just south of the new
  city, where the river had kept flooding the crossing. Traffic that had gone through Wilton went
  over it, and Wilton declined. The poll tax of 1377 counted 3,226 people in Salisbury and 639 in
  Wilton. The bridge still stands and is still in use.
- **The pestilence** reached this valley in the winter of 1348 to 1349. At Ivychurch priory, a few
  kilometres to the east, it killed all but one of thirteen canons.
- **The wet years** from 1315 are the years of the Great Famine across northern Europe.

## What is invented

- **You, your town and its name.** The names are put together the way local place names are.
- **How people choose their road.** Each traveller takes the way that costs least in time over real
  slopes, wet ground and bridges, with a pull towards the bigger town. That is a simple rule, not a
  record of anyone's journey. The numbers on each way are guesses.
- **The other roads at the start.** They follow the easiest ground between places. They are not a
  map of the roads of 1220.
- **Wilton's roads during play, the single floods and their years, the growth of both towns, the
  field strips, woods, houses and people.** No flood in the game is a recorded one.
- **Scale.** Heights are drawn 2.6 times too tall. Houses are about three times too large, and
  people and carts larger still when seen from high up.
- **Later cuttings and embankments,** chiefly railways, were smoothed out of the survey. What is
  left may still show later digging, such as water meadows and field banks.

## Sources and licences

| What | Where from | Licence |
| --- | --- | --- |
| Height of the ground | Environment Agency LIDAR, through the open Terrain Tiles on AWS (`terrarium` tiles, zoom 15 and 12) | Open Government Licence v3.0. © Environment Agency copyright and database right. |
| Hills beyond the survey's edge | The same tiles at zoom 12 | As above |
| Rivers | OS Open Rivers, Ordnance Survey | Open Government Licence v3.0. Contains OS data © Crown copyright and database right. |
| The bridge, the road and the two towns | *A History of the County of Wiltshire*, volume 6 (Victoria County History, 1962), read on British History Online | Facts only. No text was copied. |
| The poll tax of 1377 | The same history, volume 4 (1959), the table "Poll-Tax Payers of 1377", page 306, read on British History Online | Facts only. No text was copied. |
| The pestilence | F. A. Gasquet, *The Great Pestilence* (1893), Project Gutenberg 45815 | Public domain |
| The tune | *Sumer is icumen in*, an English round of the 1200s | Public domain. The arrangement and the bass are mine, played on recorded instruments. |

Everything else was made for this piece in code: houses, bridges, churches, trees, carts, people,
sheep, water and light. Every sound is a real recording: [Every recording and who made it](../common/recordings/README.md).
There are no photographs, fonts or outside pictures in it. `poster.png` is a picture of the game itself, so the same credits cover it.

## Build it again

The finished page needs only Node, with nothing installed:

    node build/build.mjs

That puts `src/` and the maps in `data/` into `index.html`. To make the maps again from the sources
(Python 3 with numpy and Pillow):

    python3 build/ground.py <cache folder> <OS Open Rivers folder> ground.npz
    python3 build/coarse.py ground.npz data/land.json <a picture to check by eye.jpg>
    python3 build/bake.py ground.npz data

To check it, with a folder that holds Chrome and `playwright-core`:

    node build/faults.mjs <tools folder>      # sound, scrolling, fingers, presses, covered buttons
    node build/bots.js data/land.json 3       # plays many games without a screen
    node making/trace.js 6                    # does a shaky hand pay what the dots cost?
    node build/drive.mjs <tools folder> <script.mjs> <out folder>
    node build/watch.mjs <tools folder> <out folder>   # a whole game played by a slow hand, in pictures
    node build/film.mjs <tools folder> <out folder>    # makes play.mp4, needs ffmpeg

## Known faults

- Two roads drawn very close together can leave their bridges overlapping.
- Travellers do not make room for each other, so carts can pass through one another at a bridge.
- Someone you are walking with may go straight through the corner of a house. What stands in your
  way is made see-through instead.
- In the largest floods a few travellers are caught half way over the widest meadows, and wade for
  some seconds before they are out.
- Reflections are drawn only in a flood, and only for buildings and trees.
- A traveller takes one of two towns. Nobody in the game ever goes round both.
- The page has been watched on a desktop graphics card and in a software renderer at phone size.
  It has not been run on an old phone.
