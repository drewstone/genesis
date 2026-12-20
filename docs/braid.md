# Watch a character learn in Braid

The player sees the agent work, the choices it made and what the shop actually charged. The orders are fictional. The conversation, tool calls, cache implementation and Genesis save are real.

## Open the shop

Use a terminal with [tmux](https://github.com/tmux/tmux), [Node with SQLite](https://nodejs.org/api/sqlite.html), the [lab dependencies](../lab/package.json), [Braid](https://github.com/tangle-network/braid) and a local Codex subscription. The launcher expects the npm build of Braid, its CLI Bridge and its MCP SDK. This integration uses package internals tested with Braid 0.3.36. It checks for an authenticated subscription route at launch and does not fall back to metered inference. Braid uses your subscription. Model access, startup time and tool requests depend on the installed software and machine. Nothing is installed by the demo.

```sh
./genesis demo --new
```

For the side-by-side view, start in a wide window, ideally 130 columns by 36 rows. Narrow terminals get a short strip at the bottom. The left pane belongs to Braid. Keep typing there. Select **Allow once** with Enter to let a game tool proceed. Declining an action can pause the quest. Ask Mica to continue if you want to finish it. Ask a question in natural language after a turn.

| What you want | What to do |
| --- | --- |
| Keep a game open while you work elsewhere | Press **Ctrl-B**, release it and press **d**. |
| Return to the latest shop | Run `./genesis demo`. |
| Observe from another terminal | Run `./genesis demo --watch`. The spectator cannot approve a move. |
| Start a new conversation with the same progress | After two wins, run `./genesis demo --next`. |
| Discuss the save | Run `./genesis demo --talk`. Ask “What evidence changed your mind?” |
| Locate the actual profile and save | Run `./genesis demo --status`. Add `--next` or `--talk` for that profile. |
| Select a particular save | Add `--run` and the game ID printed by `--status`. |
| End a session | Quit Braid from the controlling terminal. At the idle prompt press Ctrl-C twice. |

Each scene has its own tmux session. Detaching leaves the local processes running. Quit each to release its runner. Returning to an interrupted scene after exit starts a fresh conversation from the saved game step. Progress belongs to the game. A completely new game gets an empty save.

## What changes

Braid is the terminal. Codex makes the choices. A [Genesis AgentProfile](../demo/braid.mjs) carries the instructions, the headless Genesis skill and access to a small set of local shop tools. The game saves the agent's rule and evidence separately. A different conversation can use the same save. The underlying model stays the same.

1. **Try a few ideas.** The starter remembers prices by item alone. The agent chooses several combinations of fields to compare. The shop counts correct charges and how often it has to look up prices. A lookup reads the posted price. Reuse costs no lookup.
2. **Earn a move.** Commit to one proposal before revealing the caravan and night orders. Beating the starter requires every price to be right within the lookup budget. Each new winning family gives one XP here. Two wins equip the move and raise the character to level two.
3. **Try it tomorrow.** At the fair a fresh conversation calls a tool that retrieves and applies the equipped rule. Then the guild changes the prices. The agent must choose fields for the new policy. The game compares this choice with reuse of the saved rule. A single experiment goes in the chest as an idea.
4. **Ask what happened.** Camp exposes only the character sheet tool. Check the character's story against the scores and the saved evidence.

This is a small demonstration of learning a reusable procedure. We authored the scenarios, candidate vocabulary and tests. The agent supplies the candidate combinations, selection and exception. There is no model training, independent student or unsupervised deployment here. Repeating the fixed orders is useful for watching the mechanism. It adds no evidence about performance on other work.

## Private files

The default game folder is `~/.local/state/genesis-agent/braid` or the corresponding XDG state location. Set `GENESIS_DEMO_HOME` to an absolute private directory to isolate separate collections. Keep this tree private. It contains Braid session data, generated profiles, game receipts and local storage keys. The current game lives in `save/shop.sqlite` inside its game directory. No personal trace is used for the market.

Each launch binds the model and a temporary loopback tool endpoint into a new profile. The agent works through the game tools with shell, file changes and web search disabled in its profile. The referee checks that Braid materialized the expected skill before using the trusted copy from this checkout. The [scorer](../demo/market.mjs) owns the prices and budgets. The [game host](../demo/game.mjs) writes via the Genesis CLI and reads its event log using the same rules. Launch another session with the command instead of reusing an expired endpoint.

The Braid release used for this demo sometimes shows final text twice after streaming a turn. The underlying scores and XP are calculated once. If a run is interrupted, quit the stalled Braid pane and reopen the same scene. The save determines the next available action.
