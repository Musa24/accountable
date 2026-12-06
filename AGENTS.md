# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call a piece of work done. It runs every suite one after another, even when an earlier one fails, and exits non-zero if any test fails:

1. `backend`: pytest (`npm run test:backend`)
2. `frontend`: type check and Vitest (`npm run test:frontend`)
3. `e2e`: Playwright in Chrome (`npm run test:e2e`), which starts its own servers on ports 8100 and 5180 with its own database

The table at the end gives each suite's exit code. A failed Playwright test keeps its trace in `test-results/`: read it before changing code. `speed.spec.ts` has time limits and fails on a busy machine. If it does, close other apps and rerun it with `npx playwright test --project=speed --no-deps`.
