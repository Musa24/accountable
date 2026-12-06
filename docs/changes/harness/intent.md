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
