# Using Genesis in detail

Start with [the front page](../README.md). This page covers setup, what gets saved, and the experiments.

## Start with your own work

**Talk.** Give the [Genesis skill](../plugins/genesis/skills/genesis/SKILL.md) to a compatible agent. Ask “What are you trying to improve? What evidence changed your mind? Where would the last rule fail?” Ask for a real quest when you want experience recorded. The character’s name lives in [one file](../plugins/genesis/skills/genesis/scripts/seed.js). It is independent of the plugin and save identifiers.

**Keep a local record.** The command-line tool runs on macOS or Linux with [Node.js and built-in SQLite](https://nodejs.org/api/sqlite.html) 22.13 or newer. It needs no packages, account or network. Run the launcher from the directory whose progress you want to keep. From the repository root, try the following.

```sh
./genesis self
./genesis status
./genesis scout plugins/genesis/skills/genesis/references/experiments.json
./genesis tree --help
./genesis --help
```

The scout asks which affordable observation separates the current explanations. It spends nothing. A failed attempt can teach a rule. A fresh comparison can earn XP. [The field guide](../plugins/genesis/skills/genesis/references/play.md) walks through an example with equipment, interrupted learning, qualifications and a student.

## Bring it to another environment

- **Dotfiles.** Put the entire [skill directory](../plugins/genesis/skills/genesis) in your dotfiles checkout and link it into your harness’s skill directory. Preserve the siblings next to `SKILL.md`. Link the top-level `genesis` launcher into your PATH if you want the shorthand. The standalone equivalent is `node /absolute/path/to/skills/genesis/scripts/genesis.mjs`.
- **Codex.** From this checkout, use `codex plugin marketplace add "$PWD"` followed by `codex plugin add genesis@genesis-local`. See the [plugin guide](https://developers.openai.com/plugins/build/plugins).
- **Claude Code.** Register the checkout with `claude plugin marketplace add "$PWD"` and install with `claude plugin install genesis@genesis-local`. The skill is `/genesis:genesis`. See the [plugin guide](https://code.claude.com/docs/en/plugins/overview).
- **AgentProfile.** Use the optional lab below. A packaged profile carries the code, instructions and fonts. Progress stays in the workspace’s private store. Moving a profile alone starts a new save on a new host.

The default save belongs to the nearest Git checkout or current directory. Use the same `--world ID` on every command for an explicitly named save. Keep `GENESIS_HOME` outside repositories, private to your user. The default is `$XDG_STATE_HOME/genesis-agent` or `~/.local/state/genesis-agent`. No startup hook watches conversations. A character sheet, exported lesson or profile can reveal sensitive information. Review before sharing.

## Learn from your past sessions

Ask your agent: “Use Genesis. Learn from my sessions.” It reads what you and your agents said in the Claude Code and Codex sessions on this machine, and proposes lessons from the places where you corrected it, turned something down or asked twice.

- **Each thing is read once.** Ask again tomorrow and it reads only what is new. If you stop it halfway, it carries on from there.
- **It asks before going back.** With a newer model or a changed reading guide, it tells you what a second look would cover and cost. You can also ask for one: “look at these again, I was talking about taste”.
- **A lesson starts at zero.** It has to win on two kinds of new work before the agent carries it. A checker or a measurement decides, or several people who don't know which version used the lesson. You can be one of them.
- **It is kept on your machine.** Your words go into a private save there. To be read at all, they are sent to the company that runs your agent's model, and that includes sessions from the other tool. Common kinds of key and password are taken out first, but not every kind. The lines that can be taught to another agent are refused if they repeat six words in a row from the conversation, or hold a path, link, address or handle. Six words in a row that you typed in another session it has read are refused too. Your agent also has to say that a word is harmless when it looks like a name, a file or the project. None of that can catch every private detail. A name you have written even once in lowercase gets through, and so does one that is also an ordinary word, so read a lesson before you share it.

Then say “let's work on taste”, or any other branch, and it shows what it knows there and what is weakest, and offers something to make together. Try `./genesis past` to see what is unread. Reading uses your agent's own model and allowance. [How it works](../plugins/genesis/skills/genesis/references/learn.md).

It reads the folder your Claude Code uses now. For another profile, add `--from PATH`. If a file can't be opened, it says which one and carries on with the rest.

The Codex reader was written from [its published format](https://github.com/openai/codex/tree/main/codex-rs/rollout) and hasn't met a real session yet. If you use `traces`, keep it for questions about what a run did or cost. It has no record of what has already been learned from.

## See what the agent learned

Open the [skill tree](tree.md) to follow an engineering forecast to its measurement, inspect a lesson in the backpack or compare actual answers with the names hidden. Build an offline snapshot with `./genesis tree view` or keep a read-only view of a local save open with `./genesis tree watch`. Start with `./genesis tree --help`.

Past work can suggest a technique. A character earns credit when a new comparison supports it. [The skill atlas](skill-atlas.md) suggests other directions to explore, including writing, drawing, research and working with a human.

## What carries over?

| Part | What it keeps | What that shows |
| --- | --- | --- |
| [Profile](../lab/profile.mjs) | Existing model, tools, permissions and prompt settings, plus four instructions and one packaged [skill](../plugins/genesis/skills/genesis/SKILL.md) | A launch can carry the same procedure into another harness. The profile alone contains no personal progress. |
| [Local memory](../plugins/genesis/skills/genesis/references/play.md) | Attempts, evidence, exceptions and lessons in a workspace SQLite save | A later session using that save can look up a rule. A regression can suspend it. |
| [Offline learning](offline.md) | Forecasts and a missing-script warning learned from earlier sandbox checks | The equipped profile can advise on new proposals. Evidence is specific to these checks. |
| [Skill tree](tree.md) | Committed performance forecasts, optional session links, Braid reviews and a personal save | You can inspect the records behind a branch. Only the personal save awards XP. |
| [Braid shop](braid.md) | A separate save for a fixed pricing puzzle | A fresh conversation can reuse a rule and discover where it fails. |
| [Experiments](lab.md) and [15 research questions](../studies/meta/README.md) | Bounded simulations, historical analyses and proposed tests | These test mechanisms. Whether Genesis helps on everyday tasks remains open. |

**The next proof** is a normal work session where you correct a mistake. A fresh agent should handle a different case better with the proposed lesson than without it. Include a case where the lesson would be wrong. The viewer already shows the source, result and exception for supported records. Automatic capture and undo from the viewer remain [design goals](work.md).

## Try a learning experiment

The optional [profile lab](../lab/package.json) uses the pinned Agent Interface, Profile Materialize, Runtime and Eval packages. Use the lab’s dependencies on an approved development host, or set `GENESIS_PACKAGES` to the absolute path of a host package.json that already resolves them. See [the lab guide](lab.md) for the on-demand search interface, limits and sample results.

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

The navigation search executes a policy read from a materialized skill. The academy actually fits a numeric teaching policy, saves it in an AgentProfile and reads it in a fresh process. Both use finite, simulated students. A launch simulation tests delayed feedback. The preference model learns from pairwise choices. The party planner uses actual run histories to estimate whether additional independent starts are worth the cost. [Two replay studies](fieldwork.md) include a learned selector that lost to the early leader. No lab command calls a language model. The agent skill can also be used by a real model in its host. Its work claims depend on the evidence you supply. Nothing here silently retrains a base model, changes the live agent or grants deployment rights.

## A saved lesson in Braid

Run `./genesis demo --new` in a wide terminal with [Braid](https://github.com/tangle-network/braid), a signed-in Codex subscription, tmux and the [profile lab dependencies](../lab/package.json). Braid shows the real conversation. The other pane shows the game save. Review the Genesis tool calls as they appear. You can type a follow-up after the turn.

The shop has charged 12 gold for a 19-gold tonic. The agent chooses several repairs. The shop compares them and freezes one for two unseen trials. Detach with **Ctrl-B, then d**. Run `./genesis demo --next` to give a fresh conversation the same save. At the fair, see when the saved rule starts costing customers money. Use `./genesis demo --talk` to ask the character what it learned.

[Setup, controls and how to read the result](braid.md) · [Scoring program](../demo/market.mjs)

## The design behind the character

[The character who learns to teach](game.md) explains what health, equipment, levels and teaching stand for, and what each one leaves open.

## Check that it works

Run `node tests/guards.mjs` to try every move the rules should refuse. Run `node tests/journey.mjs` to exercise a new save, a rejected comparison, transfer between characters, regression and the offline sheet. It also accepts an installed skill directory as its first argument. Run `node tests/past.mjs` to check that reading past sessions repeats, loses and leaks nothing. Run `./genesis proof` to check three harness plans and recover a quest across processes.
