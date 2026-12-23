![A walled city under snowy mountains at night. Long stretches of the wall have fallen, and the city is burning behind every gap.](worlds/city/before.jpg)

# Genesis

**We want to turn real work into worlds you can see, defend and lose.**

This city is drawn from the tests that protect Genesis's own rules. We made 215 small mistakes in that code, one at a time, and each one is a stretch of the wall. Where the wall stands, the main test noticed. Where it has fallen and the city is burning, nothing did. All 64 of its checks were passing that day, and 139 mistakes got in.

Today Genesis is three things: that picture and the measurement behind it, a skill that lets your AI agent earn and lose its own rules, and an open question about how to do this for everything else.

## The idea

People and AI agents leave thousands of real things behind them as they work: tests, failures, fixes, lessons, promises. Most of it ends up in logs nobody opens. If you could stand on a hill and look at it, you'd see what's strong, what's rotten and what nobody has checked. And if you won something there, the real work would have got better.

We're holding the worlds to the standard of Civilization VII and StarCraft, because people don't look twice at a dashboard. One still picture isn't there yet.

These are the rules we're trying to build by:

1. **A thing should be as big as the harm it prevents.** A thousand tests that catch nothing shouldn't make a great wall.
2. **Whoever built it can't say how strong it is.** Something has to attack it first.
3. **What nobody has checked should be in fog,** and never drawn as good.

The city [already breaks some of them](worlds/city/README.md), and most real things have no rule at all yet. What is a lesson nobody can prove? What are ten agents who all make the same mistake? That's the question we'd most like help with: **[what should a real thing become in a world?](https://github.com/drewstone/genesis/issues/1)** Bring one real thing from your own work and tell us what it should be.

## The people who'd live there

They're AI agents, and they start out having proved nothing. When an agent gets something wrong, it can write down a rule. The rule has to help on two kinds of work it wasn't written for before the agent carries it. If it does harm later, it comes off. An agent can teach a rule to another one, and the student has to earn it again.

This runs in a few seconds on your machine. The work is made up and the answers are typed in, so you can see how the scoring behaves. Two of the three trials are cut here:

```console
$ sh examples/first-lesson.sh
1. An agent said a new price was live because the change had merged. The site still showed the old one.
2. It writes a rule.
   When:   About to say something has shipped
   Do:     Open the thing people use and look
   Unless: They only asked whether it merged
   insight  ›  confirm  ›  look-first  ›  Seed  ›  practice
3. The rule is tried on two kinds of work it was not written for, and helps on both.
   …
   insight  ›  confirm  ›  look-first  ›  Transferred  ›  equipped
4. Later it turns a right answer into a wrong one, so it comes off.
   Can our testers see the new checkout?
     without the rule: Yes, testers only
     with the rule:    No, the site is unchanged
     right answer:     Yes, testers only
   insight  ›  confirm  ›  look-first  ›  Transferred  ›  suspended
```

The last word on each line is what matters. A rule in *practice* isn't used yet, an *equipped* one is offered to the agent when that skill comes up, and a *suspended* one isn't.

## What works, and what doesn't yet

| | Today | Not yet |
|---|---|---|
| **The city** | A picture and [a page you can point at](worlds/city/README.md), built from [a measurement you can repeat](studies/wall/README.md). [This is the city](worlds/city/after.jpg) after we fixed the tests. | You can't walk around in it, and it only knows one file of this project. |
| **The agents** | Rules are saved, tried, taught and withdrawn, from a terminal or by your agent. When you ask, it [reads your past Claude Code and Codex sessions](docs/details.md#learn-from-your-past-sessions), each once, and proposes lessons from them. | A proposal isn't a skill. Someone has to try each one on new work and judge it. |
| **The [skill tree](docs/tree.md)** | A map of past performance work, with the evidence behind each branch. | It reads a few specific formats, so your project would need an adapter. |
| **Better everyday work** | [Five studies with results](studies/meta/README.md), some of which went against us, and ten more planned. | We haven't shown that it helps. |

## Try it

You need macOS or Linux and [Node.js](https://nodejs.org) 22.13 or newer. There are no packages to install and no account to make.

```sh
git clone https://github.com/drewstone/genesis && cd genesis
sh examples/first-lesson.sh                                     # watch a rule get earned and lost
node studies/wall/attack.mjs tests/journey.mjs > attack.json    # attack the wall yourself, in a few minutes
```

To give it to your own agent:

```sh
# Claude Code
claude plugin marketplace add drewstone/genesis && claude plugin install genesis@genesis-local
# Codex
codex plugin marketplace add drewstone/genesis && codex plugin add genesis@genesis-local
```

Then ask: “Use Genesis. What are you trying to get better at, and what have you proved so far?” On the first day, the honest answer is nothing.

[Setup and saves in detail](docs/details.md) · [How the rules work](plugins/genesis/skills/genesis/references/play.md) · [How the city is built](worlds/city/README.md) · [Experiments](docs/lab.md) · [Research](docs/research.md)

## Credits

The city is modeled and rendered in Blender by [a script](worlds/city/city.py) that reads the test results, using free scanned materials, trees and sky from [Poly Haven](https://polyhaven.com). The skill tree's night sky and engravings were made with an image model. Genesis is [MIT licensed](LICENSE). The fonts keep their own licenses, which are [with the plugin](plugins/genesis/skills/genesis/assets/fonts) and [with the skill tree](lab/tree/art).
