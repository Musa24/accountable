# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today.
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has its own branch and a folder named after it, `docs/changes/<branch name>/`, with:

- `intent.md`: what the change is for
- `plan.md`: how it gets built

Read only the current change's folder, the one for the branch you're on (`git branch --show-current`). The other folders hold finished changes: don't read them. A change that alters what the product does updates `docs/spec.md` on its branch, so the spec still describes the whole product once it merges.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Checks

Run `npm run check` before you call a piece of work done. It runs every check one after another, even when an earlier one fails, and exits non-zero if any fails:

1. `prettier`, `eslint`: formatting and lint for the frontend, `e2e/` and `.claude/hooks/` (TypeScript, React Hooks and accessibility rules, complexity 15 at most)
2. `ruff-format`, `ruff`: formatting and lint for the backend (complexity 15 at most)
3. `tsc`, `ty`: type checks for the frontend and `e2e/`, and for the backend
4. `gitleaks`: secrets in the files and the git history (the git-ignored `.env` is allowed)
5. `backend`: pytest, with at least 80% coverage (`npm run test:backend`)
6. `frontend`: type check and Vitest, with at least 80% coverage (`npm run test:frontend`)
7. `e2e`: Playwright in Chrome (`npm run test:e2e`), which starts its own servers on ports 8100 and 5180 with its own database

GitHub Actions (`.github/workflows/ci.yml`) runs gitleaks, then `npm run check`, on every push. When it fails, the run's `playwright-report` artifact holds the HTML report with each failed test's trace.

`npm run check:quick` runs all but `e2e`. `npm test` runs the last three. `npm run format` fixes the formatting. Fix what a check finds: don't weaken a rule, skip it in a comment or lower a threshold. If a rule doesn't suit the project, ask first.

The table at the end gives each check's exit code. A failed Playwright test keeps its trace in `test-results/`: read it before changing code. `speed.spec.ts` has time limits and fails on a busy machine. If it does, close other apps and rerun it with `npx playwright test --project=speed --no-deps`.

What the checks have missed more than once:

- axe only fails text it can judge on screen when it runs. It never sees hover states, and it lets single characters and text over see-through fills pass as "needs review". When you put text on a background, including a hover, a tint or a see-through wash, add the pair to `frontend/src/styles/contrast.test.ts`.
- The e2e specs run one after another on one database, so records a spec makes stay there for the specs after it. Make records only in the tests that need them, and name them with `unique()` so they can't push sample rows off a table's first page or match another spec's search.

## Hooks

- A git pre-commit hook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks. If it stops a commit, fix what it found: don't use `--no-verify`.
- In Claude Code (`.claude/settings.json`), `npm run check:quick` runs when you finish a turn and any failure comes back to you once, and edits to `.env` are blocked: ask the user to change it.
