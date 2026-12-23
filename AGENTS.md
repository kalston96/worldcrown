# Instructions for Codex

Codex is the independent reviewer here; Claude writes the code. How it plays and how the code is laid out are in `README.md`, the plan is in `docs/PRD.md`, and the rules are in `CLAUDE.md`. Security rules are in `SECURITY.md`.

Checks: `node --test tests/*.test.js && python3 tools/build.py`

## Code Review Rules

Treat these as P0:
- A secret, key or personal detail in code, docs or data. This repo is public.
- A change that stops the game loading, or that loses or breaks a player's saved game without a new save version.

Treat these as P1:
- Wrong rules: income, combat odds, food, trade, treaties, winning or losing. Give the starting state and the wrong result.
- The win chance shown to the player not matching the odds the game really uses.
- The player able to do something the rules forbid, or the computer rivals getting stuck or acting twice in a turn.
- Game rules placed in `src/ui.js`, or screen code placed in `src/logic.js`.
- `dist/index.html` not matching a fresh build of `src/`. That file is what players get.
- Names, art or levels copied from another game.

How to report:
- Report every P0 and P1 problem in the first review, each with the input or state that triggers it. Claude fixes them in one pass, so a problem held back costs another round.
- On a later review, check that earlier findings are really fixed, then look only at what changed.
- Also flag a README, plan or pull request text that no longer matches the code.
- Skip style and wording preferences.
- `data/map.json` and `dist/index.html` are generated. Review `tools/` and `src/` instead, then check the build matches.
