# Genesis

A local role-playing game and [portable skill](skills/genesis/SKILL.md) for learning across tasks. Ask for Genesis, then ask what the character wants, what it knows or which skill it needs to practice. A new character has zero experience.

Open [Valley of Echoes](skills/genesis/assets/index.html) in a browser for the standalone game. It never modifies your agent's work record.

The work CLI needs [Node.js with built-in SQLite](https://nodejs.org/api/sqlite.html) 22.13 or later on macOS or Linux. From the directory where you work, run `node /path/to/skills/genesis/scripts/genesis.mjs self` and see [the guide](skills/genesis/references/play.md). State is local to the work directory or chosen world. No network, provider, credential or automated execution is needed. Trials are game evidence, with limits described in the guide.

The three packaged fonts include their own SIL Open Font License texts under `skills/genesis/assets/fonts`. This is a local prototype.

With the local marketplace registered in Claude Code, use `/plugin install genesis@genesis-local`. Registration instructions are in the repository readme.
