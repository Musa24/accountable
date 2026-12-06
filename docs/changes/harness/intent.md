# Intent: the harness

One command that tells a coding agent, or a person, whether a piece of work is done.

`npm run check` runs all of these and fails if any of them fails:

- Prettier and ESLint for the frontend, with the recommended TypeScript, React Hooks and accessibility rules
- ruff format and ruff check for the backend
- At most 15 cyclomatic complexity per function: ESLint's `complexity` rule and ruff's C901
- tsc for the frontend and ty for the backend
- gitleaks across the repo, allowing the git-ignored `.env`
- `npm test`, with unit test coverage of at least 80%

`npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes the formatting.

What the checks find gets fixed without weakening any rule. A rule that doesn't suit the project is raised with the user first. `AGENTS.md` tells agents to run `npm run check`.

## Hooks

Some checks also run on their own, so they don't depend on anyone remembering:

- **Before each commit**, a lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks. It leaves the tests out, so a commit stays quick.
- **When the coding agent finishes a turn**, a Claude Code hook runs `npm run check:quick` and sends any failure back to the agent to fix. It blocks the agent once, then lets it stop, so it can't loop forever.
- **A Claude Code hook blocks any edit to `.env`**, which holds the user's secrets.

## CI

GitHub Actions runs the checks on every push to any branch, so a branch's state shows on GitHub without anyone running anything. gitleaks runs first, so a leaked secret fails the run straight away. Then `npm run check` runs in full, with the Google Chrome already on GitHub's runner. A failed run keeps the Playwright report to download. The workflow uses no secrets.
