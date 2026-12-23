# Working on Worldcrown

This is a public, open project. The owner plays on a phone and is new to GitHub: explain any GitHub step in plain words.

## Change workflow
1. Every change starts as a GitHub issue with one `area:` label and one `status:` label.
2. New features go to `status:icebox` unless the owner says to build now.
3. One branch and one pull request per issue. Never push straight to `main`.
4. Gates before merge: `node --test tests/*.test.js` passes, `python3 tools/build.py` builds, README or docs updated, and the PR says how docs/PRD.md changed or `PRD: no change`.
5. Republish the claude.ai preview from `dist/index.html` so the owner can play it on a phone.
   Before that, the review handoff (the owner starts none of this):
   a. When the pull request opens, Claude subscribes to it. Codex then reviews by itself, using `AGENTS.md` and `SECURITY.md`. This runs from the automatic review setting in the owner's Codex account, not from a workflow in this repo.
   b. If Codex has not started after about 20 minutes, or says its review failed, Claude comments `@codex review`. If that fails too, a separate Claude session reviews the diff and the owner is told Codex did not run.
   c. Claude checks each finding, then fixes it (with a test where there are tests) or replies on the pull request with why it is wrong.
   d. At most two Codex rounds. Anything minor left after that becomes a backlog issue.
   e. **Final Claude review:** read the whole diff again, confirm every finding is answered, run the checks, and check that the docs and pull request text match the change. Record the result in the pull request description, then tell the owner it is ready.
6. Small text or visual-only changes may be merged once gates pass. Anything else waits for the owner to say "merge it".

## Rules
- Original game only: no names, art or levels copied from other games.
- Public repo: no secrets, keys or personal details in code, docs or commit messages. No paid services without the owner's yes.
- Keep `src/logic.js` free of screen code.
