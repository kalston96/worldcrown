# Working on Worldcrown

This is a public, open project. The owner plays on a phone and is new to GitHub: explain any GitHub step in plain words.

## Change workflow
1. Every change starts as a GitHub issue with one `area:` label and one `status:` label.
2. New features go to `status:icebox` unless the owner says to build now.
3. One branch and one pull request per issue. Never push straight to `main`.
4. Gates before merge: `node --test tests/*.test.js` passes, `python3 tools/build.py` builds, README or docs updated, and the PR says how docs/PRD.md changed or `PRD: no change`.
5. Republish the claude.ai preview from `dist/index.html` so the owner can play it on a phone.
6. Small text or visual-only changes may be merged once gates pass. Anything else waits for the owner to say "merge it".

## Rules
- Original game only: no names, art or levels copied from other games.
- Public repo: no secrets, keys or personal details in code, docs or commit messages. No paid services without the owner's yes.
- Keep `src/logic.js` free of screen code.
