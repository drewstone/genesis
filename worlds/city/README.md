# A city built from a test suite

![A walled city at night with long stretches of its wall fallen and fires behind every gap.](before.jpg)

[The measurement](../../studies/wall/README.md) put 215 deliberate mistakes in [the one file that holds Genesis's rules](../../plugins/genesis/skills/genesis/scripts/rules.js), one at a time, and recorded which checks in its main test noticed. [The script](city.py) reads that result and builds the city.

| In the picture | In the code |
|---|---|
| A stretch of wall | One deliberate mistake. They follow the code from top to bottom, starting at the bridge and running to the right |
| It stands | A check failed, or the test crashed before finishing |
| It has fallen and there is fire behind it | No check noticed |
| A thin tower on top | More checks failed on the same mistake. Most are knock-on failures: break the first step and everything after it fails too. Each doubling adds the same height |

**Everything else is scenery.** The houses, citadel, river, forest, snow and mountains measure nothing. Neither does the size of a fire. Some houses burn a little way along from a gap, behind wall that is standing.

**Where it falls short of [our own rules](../../README.md#the-rules-of-the-world).** Every mistake gets the same width, because we haven't sorted the harmful ones from the harmless. The citadel looks solid though nobody has tested it. It also hides part of the far wall, so use the numbers or [the page you can point at](city.html) to count gaps.

![The same city after repair, with most of the wall standing and a few fires left.](after.jpg)

After we added a second test, 192 of the 215 were noticed. We wrote that test after seeing the holes, so it shows that we can fill holes we know about.

## Build it yourself

You need [Blender](https://www.blender.org) 5.2 and about 400 MB of free materials from [Poly Haven](https://polyhaven.com), which are in the public domain. A graphics card helps a lot.

```sh
python3 worlds/city/fetch.py /tmp/city-materials
blender -b --factory-startup -P worlds/city/city.py -- studies/wall/before.json city.png --assets /tmp/city-materials
```

Point it at another result file and you get another city. Add `--width`, `--height` and `--samples` for size and quality, or `--blend city.blend` to open the scene and move around in it.

[city.html](city.html) is the version you can point at. Open it from a local checkout. To rebuild it, add `--map worlds/city/spots.json` to a render, save both pictures as `before.jpg` and `after.jpg`, and run:

```sh
node worlds/city/page.mjs studies/wall/before.json studies/wall/after.json worlds/city/spots.json > worlds/city/city.html
```
