# What does a passing test actually stop?

Genesis's main test makes 64 checks and all of them pass. We made 215 deliberate mistakes in [the rules it protects](../../plugins/genesis/skills/genesis/scripts/rules.js), one at a time, and it noticed 76.

![A walled city at night. Long stretches of its wall have fallen and the city burns behind every gap.](../../worlds/city/before.jpg)

| | Before | After we added [a second test](../../tests/guards.mjs) |
|---|---:|---:|
| Checks | 64 | 173 |
| Mistakes noticed, of 215 | 76 | 192 |
| Guards we could remove with nothing noticing, of 33 | 30 | 0 |
| Checks enough to notice all that the whole set noticed | 13 | 51 |

![The same city repaired, with 23 gaps left in the wall.](../../worlds/city/after.jpg)

Open [the city](../../worlds/city/city.html) from a local checkout to point at any stretch of wall and read the mistake behind it.

## How to read it

Each stretch of wall is one mistake. They follow the code from top to bottom, starting at the bridge and running to the right. A stretch stands where a check failed or the test crashed. The thin towers are further checks failing on the same mistake. Most of those are knock-on failures: break the first step and everything after it fails too. A tall tower says nothing about strength.

The houses, citadel, forest, snow and smoke are scenery and measure nothing. [How the city is built](../../worlds/city/README.md).

## What it can't tell you

- **The second test isn't independent evidence.** We wrote it after seeing the holes, against the same list of mistakes. It shows that we can fill holes we know about.
- **A gap isn't always a real hole.** Some changes make no difference to anyone. We haven't sorted the 23 that are left. One of them only changes what happens to an event dated one millisecond into 1970.
- **These are small, mechanical mistakes** in one file: a flipped comparison, a limit moved by one, a missing guard. Seven of the original 64 checks look at other files and could never have noticed them.
- **A test that falls over early hides its later checks,** so some towers are shorter than they would be.
- **"Enough" is a greedy count.** The other checks can't simply be deleted, because later steps in the first test depend on earlier ones.

## Attack it again

Node.js 22.13 or newer is all you need. It takes a few minutes and changes nothing in the checkout.

```sh
node studies/wall/attack.mjs tests/journey.mjs > before.json
node studies/wall/attack.mjs > after.json
```

The method is called mutation testing, and it's older than most software you use. [Google runs it during code review](https://homes.cs.washington.edu/~rjust/publ/practical_mutation_testing_tse_2021.pdf), and [a 2014 study](https://cs.ubc.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf) found that how much code a test suite runs says little about how many mistakes it catches once you account for its size.
