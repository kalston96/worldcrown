# Security

Used by Codex and Claude when they review a change.

## What must stay true
- The game is one page with no login, ads or cookies. Its only server is the small leaderboard backend in `worker/`, and the game plays fine without it.
- The backend stores no personal data: player-chosen names on posted wins, anonymous random session IDs kept in memory for two minutes, and daily counts. IP addresses are only hashed for rate limits and those hashes are deleted at the next hour mark, so none is kept longer than about an hour.
- The save stays in the player's own browser and is treated as untrusted when it loads.
- Nothing in the repo is secret, because anyone can read it.
- No keys, passwords or tokens in code, docs, logs or commit messages. The Cloudflare token and the stats key live only in GitHub's repository secrets.

## Where to look
- `worker/src/index.js` and `worker/src/rules.js`: every value from a player (name, country, turns, provinces) is untrusted. Names must pass `cleanName`, scores must pass `checkFinish`, and the stats route must require the stats key.
- Leaderboard names are typed by strangers: `src/ui.js` and `worker/src/admin.js` must escape them before they go into HTML.
- `src/ui.js`: many panels are built with `innerHTML`. Map names are ours, but anything a player can type or change in a save must be escaped first.
- `src/ui.js` `load()`: a damaged or edited save must not crash the game or run code.
- `.github/workflows/pages.yml`: each merge to `main` goes live to players.

## Severity
- **Critical:** a secret in this public repo, or code from outside running on the play page.
- **High:** a saved game that can run script, or a new outside script on the page.
- **Lower:** an unescaped value that only this project can set.

## Out of scope
Cheating by editing your own save. It affects only your own game.
