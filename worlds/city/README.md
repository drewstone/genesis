# A city built from a test suite

![A walled city at night with long stretches of its wall fallen and fires behind every gap.](before.jpg)

[The measurement](../../studies/wall/README.md) put 215 deliberate mistakes in Genesis's own code, one at a time, and recorded which checks noticed. [The script](city.py) reads that result and builds the city.

| In the picture | In the code |
|---|---|
| A stretch of wall | One deliberate mistake, in the order the code is written, around the ring |
| It stands | At least one check noticed |
| It has fallen and there is fire behind it | No check noticed |
| A thin tower on top, taller with more checks | More checks noticed the same mistake, which makes nothing safer |

**Everything else is scenery.** The houses, citadel, river, forest, snow and mountains measure nothing. Neither does the size of a fire: some of these mistakes would do no harm, and we haven't sorted them.

![The same city after repair, with most of the wall standing and a few fires left.](after.jpg)

After we added a second test, 192 of the 215 were noticed. We wrote that test after seeing the holes, so it shows that we can fill holes we know about.

## Build it yourself

You need [Blender](https://www.blender.org) 5.2 and about 400 MB of free materials from [Poly Haven](https://polyhaven.com), which are in the public domain. A graphics card helps a lot.

```sh
python3 worlds/city/fetch.py /tmp/city-materials
blender -b --factory-startup -P worlds/city/city.py -- studies/wall/before.json city.png --assets /tmp/city-materials
```

Point it at another result file and you get another city. Add `--width`, `--height` and `--samples` for size and quality, or `--blend city.blend` to open the scene and move around in it.
