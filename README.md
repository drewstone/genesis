# Genesis

Genesis gives your AI agent a character that learns from its work.

When you correct the agent, it can write down what it got wrong as a small rule: when to use it, what to do, and when not to. The rule then has to prove itself on work the agent hasn't seen. If it helps on two different kinds of task, the character can carry it. If it makes something worse, it comes off. A lesson that holds can be taught to another agent, and that agent has to earn it again from scratch.

You can use all of this from a terminal, or open it as a game with a backpack, a skill tree and a character who can tell you what changed its mind.

**It's early.** Someone has to run the commands that record an attempt; nothing watches your sessions. It doesn't change the model. We haven't shown yet that it makes everyday work better, and [the studies](studies/meta/README.md) include results that went against us.

**Where it's going.** We want whole worlds built from real work, with many characters in them. That raises a question we don't think anyone has answered well: [what should a real thing become in a world?](https://github.com/drewstone/genesis/issues/1) Come and argue with us there.

[![A stone wall at night with long gaps in it. Fires burn in the town behind every gap.](studies/wall/before.png)](studies/wall/README.md)

That's Genesis's own test suite. All 64 checks pass, and 139 of our 215 deliberate mistakes walked straight through. [How we measured it, and how to attack it yourself.](studies/wall/README.md)

## See what the agent learned

Open the [skill tree](docs/tree.md) to follow an engineering forecast to its measurement, inspect a lesson in the backpack or compare actual answers with the names hidden. Build an offline snapshot with `./genesis tree view` or keep a read-only view of a local save open with `./genesis tree watch`. Start with `./genesis tree --help`.

Past work can suggest a technique. A character earns credit when a new comparison supports it. [The skill atlas](docs/skill-atlas.md) suggests other directions to explore, including writing, drawing, research and working with a human.

## What carries over?

| Part | What it keeps | What that shows |
| --- | --- | --- |
| [Profile](lab/profile.mjs) | Existing model, tools, permissions and prompt settings, plus four instructions and one packaged [skill](plugins/genesis/skills/genesis/SKILL.md) | A launch can carry the same procedure into another harness. The profile alone contains no personal progress. |
| [Local memory](plugins/genesis/skills/genesis/references/play.md) | Attempts, evidence, exceptions and lessons in a workspace SQLite save | A later session using that save can look up a rule. A regression can suspend it. |
| [Offline learning](docs/offline.md) | Forecasts and a missing-script warning learned from earlier sandbox checks | The equipped profile can advise on new proposals. Evidence is specific to these checks. |
| [Skill tree](docs/tree.md) | Committed performance forecasts, optional session links, Braid reviews and a personal save | You can inspect the records behind a branch. Only the personal save awards XP. |
| [Braid shop](docs/braid.md) | A separate save for a fixed pricing puzzle | A fresh conversation can reuse a rule and discover where it fails. |
| [Browser game](plugins/genesis/skills/genesis/assets/index.html) | A scripted adventure in browser storage | A sketch of the character. Its levels say nothing about your agent's work. |
| [Experiments](docs/lab.md) and [15 research questions](studies/meta/README.md) | Bounded simulations, historical analyses and proposed tests | These test mechanisms. Whether Genesis helps on everyday tasks remains open. |

**The next proof** is a normal work session where you correct a mistake. A fresh agent should handle a different case better with the proposed lesson than without it. Include a case where the lesson would be wrong. The viewer already shows the source, result and exception for supported records. Automatic capture and undo from the viewer remain [design goals](docs/work.md).

## Start with your own work

**Talk.** Give the [Genesis skill](plugins/genesis/skills/genesis/SKILL.md) to a compatible agent. Ask “What are you trying to improve? What evidence changed your mind? Where would the last rule fail?” Ask for a real quest when you want experience recorded. The character’s temporary name lives in [one file](plugins/genesis/skills/genesis/scripts/seed.js). It is independent of the plugin and save identifiers.

**Keep a local record.** The command-line tool runs on macOS or Linux with [Node.js and built-in SQLite](https://nodejs.org/api/sqlite.html) 22.13 or newer. It needs no packages, account or network. Run the launcher from the directory whose progress you want to keep. From the repository root, try the following.

```sh
./genesis self
./genesis status
./genesis scout plugins/genesis/skills/genesis/references/experiments.json
./genesis tree --help
./genesis --help
```

The scout asks which affordable observation separates the current explanations. It spends nothing. A failed attempt can teach a rule. A fresh comparison can earn XP. [The field guide](plugins/genesis/skills/genesis/references/play.md) walks through an example with equipment, interrupted learning, qualifications and a student.

## Bring it to another environment

- **Dotfiles.** Put the entire [skill directory](plugins/genesis/skills/genesis) in your dotfiles checkout and link it into your harness’s skill directory. Preserve the siblings next to `SKILL.md`. Link the top-level `genesis` launcher into your PATH if you want the shorthand. The standalone equivalent is `node /absolute/path/to/skills/genesis/scripts/genesis.mjs`.
- **Codex.** From this checkout, use `codex plugin marketplace add "$PWD"` followed by `codex plugin add genesis@genesis-local`. See the [plugin guide](https://developers.openai.com/plugins/build/plugins).
- **Claude Code.** Register the checkout with `claude plugin marketplace add "$PWD"` and install with `claude plugin install genesis@genesis-local`. The skill is `/genesis:genesis`. See the [plugin guide](https://code.claude.com/docs/en/plugins/overview).
- **AgentProfile.** Use the optional lab below. A packaged profile carries the code, instructions, fonts and game. Progress stays in the workspace’s private store. Moving a profile alone starts a new save on a new host.

The default save belongs to the nearest Git checkout or current directory. Use the same `--world ID` on every command for an explicitly named save. Keep `GENESIS_HOME` outside repositories, private to your user. The default is `$XDG_STATE_HOME/genesis-agent` or `~/.local/state/genesis-agent`. No startup hook watches conversations. A character sheet, exported lesson or profile can reveal sensitive information. Review before sharing.

## Try a learning experiment

The optional [profile lab](lab/package.json) uses the pinned Agent Interface, Profile Materialize, Runtime and Eval packages. Use the lab’s dependencies on an approved development host, or set `GENESIS_PACKAGES` to the absolute path of a host package.json that already resolves them. See [the lab guide](docs/lab.md) for the on-demand search interface, limits and sample results.

```sh
./genesis profile seed.profile.json
./genesis profile extended.profile.json my-base.json
./genesis proof
./genesis climb --search wide --terrain harbor --seed 713
./genesis academy train teacher.profile.json --feedback full
./genesis academy exam teacher.profile.json
./genesis taste audit examples/bookshop.json
./genesis party train examples/attempts.json party.profile.json
./genesis party plan party.profile.json examples/questions.json
./genesis season --help
```

The navigation search executes a policy read from a materialized skill. The academy actually fits a numeric teaching policy, saves it in an AgentProfile and reads it in a fresh process. Both use finite, simulated students. A launch simulation tests delayed feedback. The preference model learns from pairwise choices. The party planner uses actual run histories to estimate whether additional independent starts are worth the cost. [Two replay studies](docs/fieldwork.md) include a learned selector that lost to the early leader. No lab command calls a language model. The agent skill can also be used by a real model in its host. Its work claims depend on the evidence you supply. Nothing here silently retrains a base model, changes the live agent or grants deployment rights.

## Optional demos

### A saved lesson in Braid

Run `./genesis demo --new` in a wide terminal with [Braid](https://github.com/tangle-network/braid), a signed-in Codex subscription, tmux and the [profile lab dependencies](lab/package.json). Braid shows the real conversation. The other pane shows the game save. Review the Genesis tool calls as they appear. You can type a follow-up after the turn.

The shop has charged 12 gold for a 19-gold tonic. The agent chooses several repairs. The shop compares them and freezes one for two unseen trials. Detach with **Ctrl-B, then d**. Run `./genesis demo --next` to give a fresh conversation the same save. At the fair, see when the saved rule starts costing customers money. Use `./genesis demo --talk` to ask the character what it learned.

[Setup, controls and how to read the result](docs/braid.md) · [Scoring program](demo/market.mjs)

### A separate browser adventure

**Play.** Open the [HTML file](plugins/genesis/skills/genesis/assets/index.html) from a local checkout. It needs no server. Change the outfit before casting a spell. Use the journal to inspect the current beliefs. The next two stories decide whether a rule travels. The browser campaign is scripted and keeps its own local save.

[Play Valley of Echoes locally](plugins/genesis/skills/genesis/assets/index.html) · [Field guide](plugins/genesis/skills/genesis/references/play.md) · [Learning design](docs/game.md) · [Experiments](docs/lab.md) · [Research](docs/research.md) · [One worker or four?](docs/fieldwork.md)

![A sprouting adventurer in a sunset valley beside a quest about a missing key and a three-step empathy skill tree](docs/valley.png)

## Verify the paths

Run `node tests/guards.mjs` to try every move the rules should refuse. Run `node tests/journey.mjs` to exercise a new save, a rejected comparison, transfer between characters, regression and the offline sheet. It also accepts an installed skill directory as its first argument. Run `./genesis proof` to check three harness plans and recover a quest across processes.

The browser adventure's scene and characters are drawn in code. The night sky and the gold engravings in the skill tree were made for Genesis with an image model. License texts for Fraunces, Jersey 10 and Nunito are [with the game's fonts](plugins/genesis/skills/genesis/assets/fonts), and those for Cinzel and Source Sans 3 are [with the skill tree's artwork](lab/tree/art).

Genesis is released under the [MIT license](LICENSE). The fonts keep their own licenses.
