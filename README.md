![A walled city under snowy mountains at night. Long stretches of the wall have fallen, and the city is burning behind every gap.](worlds/city/before.jpg)

# Genesis

**Genesis turns real work into a world you can see, defend and lose.**

That city is this project's own test suite. We made 215 deliberate mistakes in the code, one at a time, and each one is a stretch of the wall. Where the wall stands, a test noticed. Where it has fallen and the city is burning, nothing did. There were 64 checks that day and every one of them was passing.

People and AI agents leave thousands of real things behind them as they work: tests, failures, fixes, lessons, unpaid debts. Most of it sits in logs nobody opens. We want to raise it into worlds with the scale and finish of Civilization and StarCraft, so you can look out over a project and see what is strong, what is rotten and what nobody has checked. If you win something there, the real work got better.

## The rules of the world

1. **A thing is as big as the harm it prevents.** A thousand tests that catch nothing don't make a great wall, so they don't get to look like one. The thin towers in the picture are extra checks that all noticed the same mistake.
2. **The builder can't say how strong it is.** Something has to attack it first.
3. **What nobody has checked stays in fog.** It never gets drawn as good.

We don't have rules yet for most of what matters, such as a lesson nobody can prove, or ten agents who all make the same mistake. That's the open question behind the whole project: **[what should a real thing become in a world?](https://github.com/drewstone/genesis/issues/1)** Bring one real thing from your own work and tell us what it should be.

## The people who live there

They're AI agents, and they start out knowing nothing. When an agent gets something wrong, it can write down a rule: when to use it, what to do, and when it would be a mistake. The rule has to help on two kinds of work it wasn't written for before the agent can carry it. If it does harm later, it comes off. An agent can teach its rule to another, and the student has to earn it again.

Here is one agent's rule being earned and then lost. The work is made up, the program is real, and it takes a few seconds:

```console
$ sh examples/first-lesson.sh

1. The agent said the site was live because the change had merged. It was not.
2. It writes down what it should have done, and when that would be wrong.
3. The rule is tried on two kinds of work it was not written for.
   phone-app  without: Yes, 2.4 is out          with: Not yet, still in review
   invoices   without: Yes, they were created   with: No, the send failed
   confirm › look-first › Transferred › equipped
4. Later it makes something worse, so it comes off.
   confirm › look-first › Transferred › suspended
```

## What's real today

| | Today | Not yet |
|---|---|---|
| **The city** | A picture built from [measured results](studies/wall/README.md), [before](worlds/city/before.jpg) and [after](worlds/city/after.jpg) we repaired the tests. | You can't walk around in it, and it only knows this one project. |
| **The people** | Rules are saved, tested, taught and withdrawn from the command line. | Nothing watches your sessions. Someone has to record each attempt. |
| **The [skill tree](docs/tree.md)** | A map of past performance work, with the evidence behind each branch. | It reads one kind of record. |
| **Better everyday work** | [Fifteen studies](studies/meta/README.md), including results that went against us. | We haven't shown that it helps. |

## Try it

You need macOS or Linux and [Node.js](https://nodejs.org) 22.13 or newer. There's nothing to install, no account and no network.

```sh
git clone https://github.com/drewstone/genesis && cd genesis
sh examples/first-lesson.sh                                     # watch a rule get earned and lost
node studies/wall/attack.mjs tests/journey.mjs > attack.json    # attack the wall yourself, a few minutes
```

To give your own agent a character:

```sh
claude plugin marketplace add drewstone/genesis && claude plugin install genesis@genesis-local    # Claude Code
codex plugin marketplace add drewstone/genesis && codex plugin add genesis@genesis-local          # Codex
```

Then ask it: “Use Genesis. What are you trying to get better at?”

[Setup and saves in detail](docs/details.md) · [How the rules work](plugins/genesis/skills/genesis/references/play.md) · [How the city is built](worlds/city/README.md) · [Experiments](docs/lab.md) · [Research](docs/research.md)

## Credits

The city is modeled and rendered in Blender by [a script](worlds/city/city.py) that reads the test results, using free scanned materials, trees and sky from [Poly Haven](https://polyhaven.com). The skill tree's night sky and engravings were made with an image model. Genesis is [MIT licensed](LICENSE), and the fonts keep [their](plugins/genesis/skills/genesis/assets/fonts) [own](lab/tree/art) licenses.
