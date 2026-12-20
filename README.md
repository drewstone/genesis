# Genesis

Genesis is an experimental AgentProfile plugin and lab for learning from work. A character can show what the agent tried, what it remembers and where a lesson failed.

[How it fits ordinary work](docs/work.md) · [15 research ideas and their evidence](studies/meta/README.md)

The games below demonstrate parts of the idea. Continuous onboarding and automatic learning across your everyday sessions are proposed features.

## Optional demo · Watch Mica work in Braid

Run `./genesis demo --new` in a wide terminal with [Braid](https://github.com/tangle-network/braid), a signed-in Codex subscription, tmux and the [profile lab dependencies](lab/package.json). Braid shows the real conversation. The other pane shows the game save. Review the Genesis tool calls as they appear. You can type a follow-up after the turn.

The shop has charged 12 gold for a 19-gold tonic. The agent chooses several repairs. The shop compares them and freezes one for two unseen trials. Detach with **Ctrl-B, then d**. Run `./genesis demo --next` to give a fresh conversation the same save. At the fair, see when the saved rule starts costing customers money. Use `./genesis demo --talk` to ask the character what it learned.

[Setup, controls and how to read the result](docs/braid.md) · [Scoring program](demo/market.mjs)

[Play Valley of Echoes locally](plugins/genesis/skills/genesis/assets/index.html) · [Field guide](plugins/genesis/skills/genesis/references/play.md) · [Learning design](docs/game.md) · [Experiments](docs/lab.md) · [Research](docs/research.md) · [One worker or four?](docs/fieldwork.md)

![A sprouting adventurer in a sunset valley beside a quest about a missing key and a three-step empathy skill tree](docs/valley.png)

## Start here

**Play.** Open the [HTML file](plugins/genesis/skills/genesis/assets/index.html) from a local checkout. It needs no server. Change the outfit before casting a spell. Use the journal to inspect the current beliefs. The next two stories decide whether a rule travels. The browser campaign is scripted and keeps its own local save.

**Talk.** Give the [Genesis skill](plugins/genesis/skills/genesis/SKILL.md) to a compatible agent. Ask “What are you trying to improve? What evidence changed your mind? Where would the last rule fail?” Ask for a real quest when you want experience recorded. The character’s temporary name lives in [one file](plugins/genesis/skills/genesis/scripts/seed.js). It is independent of the plugin and save identifiers.

**Use it on work.** The command-line game runs on macOS or Linux with [Node.js and built-in SQLite](https://nodejs.org/api/sqlite.html) 22.13 or newer. It needs no packages, account or network. Run the launcher from the directory whose progress you want to keep. From the repository root, try the following.

```sh
./genesis self
./genesis status
./genesis scout plugins/genesis/skills/genesis/references/experiments.json
./genesis --help
```

The scout asks which affordable observation separates the current explanations. It spends nothing. A failed attempt can teach a rule. A fresh comparison can earn XP. [The field guide](plugins/genesis/skills/genesis/references/play.md) walks through an example with equipment, interrupted learning, qualifications and a student.

## Bring it to another environment

- **Dotfiles.** Put the entire [skill directory](plugins/genesis/skills/genesis) in a private dotfiles checkout and link it into your harness’s skill directory. Preserve the siblings next to `SKILL.md`. Link the top-level `genesis` launcher into your PATH if you want the shorthand. The standalone equivalent is `node /absolute/path/to/skills/genesis/scripts/genesis.mjs`.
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

## Verify the paths

Run `node tests/journey.mjs` to exercise a new save, a rejected comparison, transfer between characters, regression and the offline sheet. It also accepts an installed skill directory as its first argument. Run `./genesis proof` to check three harness plans and recover a quest across processes.

The original scene and characters are drawn in code. Font credits and license texts for Fraunces, Jersey 10 and Nunito live [with the fonts](plugins/genesis/skills/genesis/assets/fonts). This checkout is a private prototype.
