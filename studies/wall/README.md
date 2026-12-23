# What does a passing test actually stop?

Genesis's main test makes 64 checks and all of them pass. We made 215 deliberate mistakes in [the rules it protects](../../plugins/genesis/skills/genesis/scripts/rules.js), one at a time, and it noticed 76.

![A stone wall at night with long gaps in it. Fires burn in the town behind every gap.](before.png)

| | Before | After we added [a second test](../../tests/guards.mjs) |
|---|---:|---:|
| Checks | 64 | 173 |
| Mistakes noticed, of 215 | 76 | 192 |
| Guards we could remove with nothing noticing, of 33 | 30 | 0 |
| Checks enough to notice all that the whole set noticed | 13 | 51 |

![The same wall repaired, with 23 narrow gaps left.](after.png)

[Open the wall](wall.html) from a local checkout to send the raid yourself and read each mistake.

## How to read it

Each column is one mistake, in the order the code is written. The wall stands where at least one check noticed. The thin towers are further checks noticing the same mistake. Most of those are knock-on failures: break the first step and everything after it fails too. A tall tower says nothing about strength.

There is no moss on the stones and no wear on the ground. We didn't measure age or use, so we didn't draw them.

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
node studies/wall/build.mjs before.json after.json > wall.html
```

The method is called mutation testing, and it's older than most software you use. [Google runs it during code review](https://homes.cs.washington.edu/~rjust/publ/practical_mutation_testing_tse_2021.pdf), and [a 2014 study](https://cs.ubc.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf) found that how much code a test suite runs says little about how many mistakes it catches once you account for its size.
