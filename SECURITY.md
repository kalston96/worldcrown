# Security

Used by Codex and Claude when they review a change.

## What must stay true
- The game is one page with no server, login, ads or tracking.
- The save stays in the player's own browser and is treated as untrusted when it loads.
- Nothing in the repo is secret, because anyone can read it.
- No keys, passwords or tokens in code, docs, logs or commit messages.

## Where to look
- `src/ui.js`: many panels are built with `innerHTML`. Map names are ours, but anything a player can type or change in a save must be escaped first.
- `src/ui.js` `load()`: a damaged or edited save must not crash the game or run code.
- `.github/workflows/pages.yml`: each merge to `main` goes live to players.

## Severity
- **Critical:** a secret in this public repo, or code from outside running on the play page.
- **High:** a saved game that can run script, or a new outside script on the page.
- **Lower:** an unescaped value that only this project can set.

## Out of scope
Cheating by editing your own save. It affects only your own game.
