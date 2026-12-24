# Hold the wall tonight

One night on the land wall of Constantinople, 29 May 1453. You have far too few people. Drag along the wall and everyone with a torch runs to your hand. Their torches are the only light, so wherever you pull them from goes dark.

Open [`index.html`](index.html) in a browser with WebGL 2. It is one file and needs no network. Sound starts when you first press.

## Rebuild it

```sh
node worlds/siege/src/build.mjs
```

This joins `src/` into `index.html`. The rules, without any drawing, are in [`src/sim.js`](src/sim.js). Add `#step=60` to the address to advance the game by hand from the console with `GAME.go()`. The ground in `src/ground.js` was made by [`making/ground.py`](making/ground.py) from map and height files that are not kept here.

## What is real

- The line of the wall comes from the map, and the ground from measured heights, along the stretch that drops into the valley of the river Lycus. Modern roofs and roads were smoothed out of the heights.
- Edwin Pears, in [*The Destruction of the Greek Empire*](https://www.gutenberg.org/ebooks/58119) (1903), has the general attack begin three hours before day and the city entered not long after sunrise, probably between five and six o'clock. The game puts sunrise at half past four by the sun, which is our own calculation.
- Giovanni Giustiniani, who led the defence there, was wounded and left the wall. The accounts disagree about how, and how badly.
- The towers, houses, crowds, guns and their timing are invented.

## Known faults

- You cannot easily choose how many people to send. A short drag empties most of the wall.
- The attackers are hard to see before they arrive, so it is hard to tell why you lost.
- A big crowd of torches burns out to white and hides the fight.
- On a phone the wall is a thin band across the middle.

## How it was made, and what went wrong

One agent made it in an afternoon, starting with [four rough games](making/sketches.html). [`making/moments.md`](making/moments.md) has the turns, and [`making/brief.md`](making/brief.md) has the instructions it was given and what was wrong with them. The next version keeps the wall and changes the game to tower defense.

## Credits

Wall line © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL. Heights from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS ([sources](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)). Every sound is a real recording, all CC0: [Every recording and who made it](../common/recordings/README.md). Everything else was made here and is MIT licensed.
