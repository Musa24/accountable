# Plan: the harness

## Tools and settings

| Check | Tool | Settings |
| ----- | ---- | -------- |
| Formatting, frontend, `e2e/` and `.claude/hooks/` | Prettier | `.prettierrc.json`: no semicolons, single quotes, 120 wide, the style the code already had |
| Lint, frontend, `e2e/` and `.claude/hooks/` | ESLint 10 | `eslint.config.mjs`: `@eslint/js` and typescript-eslint recommended everywhere; React Hooks and jsx-a11y recommended in `frontend/src`; `complexity` at 15; `--max-warnings 0` |
| Formatting, backend | ruff format | `pyproject.toml`: 120 wide |
| Lint, backend | ruff check | ruff's default rules plus C901, `max-complexity = 15` |
| Types, frontend | tsc (TypeScript 7) | `tsc -b . ../e2e` in `frontend/`; `e2e/tsconfig.json` brings the Playwright tests and config into the type check |
| Types, backend | ty | `ty check --error-on-warning backend` |
| Secrets | gitleaks | `.gitleaks.toml`: gitleaks' own rules, allowing `.env`. Scans the files (`gitleaks dir`) and the git history (`gitleaks git`) |
| Coverage, backend | pytest-cov | lines and branches of `backend/` outside `backend/tests/`, 80% at least |
| Coverage, frontend | `@vitest/coverage-v8` | statements, branches, functions and lines of `frontend/src` outside tests, 80% each at least |

- ESLint 10 with `eslint-plugin-jsx-a11y`: the plugin's peer range stops at ESLint 9, which is out of support. `package.json` overrides the peer range; the plugin runs on ESLint 10 as is.
- typescript-eslint needs TypeScript 6 or earlier, because TypeScript 7 has no JavaScript API yet. The root has `typescript@6` for ESLint; the frontend workspace keeps TypeScript 7, which runs every type check.
- `npm run check` and `check:quick` run the steps one after another with `concurrently -m 1`, as `npm test` does, so one failure doesn't hide the rest.
- gitleaks is a Go binary, not an npm or Python package, so `docs/STATUS.md` says how to install it.

## Fixing what the checks find

Formatting first (`npm run format`), then one agent per area of the code, each owning its own files so they could work side by side: the backend's types and lint, the sample data, the forms, the API layer and shared UI, the pipeline, the tables, the record tables and actions, the dashboard and timeline, and the pages and layout. Each fixed the findings in its files and wrote behaviour tests until its files were well over 80%.

## Hooks

| Hook | File | Runs |
| ---- | ---- | ---- |
| Git pre-commit | `lefthook.yml` | Formats the staged files (Prettier, ruff format) and stages the result, then runs ESLint and ruff on the staged files, tsc and ty on the whole project, and gitleaks on the staged changes |
| Claude Code `Stop` | `.claude/hooks/check-on-stop.mjs` | `npm run check:quick` when Claude finishes a turn; on a failure it blocks the stop once and sends the failing checks' output back |
| Claude Code `PreToolUse` | `.claude/hooks/protect-env.mjs` | Before Edit, Write, MultiEdit, NotebookEdit and Bash: denies the call if it would touch `.env` |

- lefthook comes from npm (`lefthook` in `devDependencies`). Its postinstall runs `lefthook install`, so `npm run setup` installs the git hook on Mac, Linux and Windows with nothing else to install. `git commit --no-verify` skips it.
- The pre-commit hook formats and lints only the files in each check's scope, so it never touches a file `npm run check` doesn't check. Types run across the whole project, because a change in one file can break another. gitleaks runs with `--verbose`, so a finding names the file, line and rule (the secret itself redacted). lefthook hides the unstaged part of a partly staged file while it runs, so only the staged part is formatted and committed. `glob_matcher: doublestar` gives `**` its usual meaning.
- The two Claude Code hooks are Node scripts, so they run wherever the project does, and they're in Prettier's and ESLint's scope. They're set in `.claude/settings.json`, which is committed, so they apply to everyone who opens the project in Claude Code.
- The `Stop` hook lets Claude stop when `stop_hook_active` is set, which means Claude is already carrying on because of this hook: that's what limits it to one block per turn. It sends only the failing checks' output, without the passing tests' lines and cut in the middle past 200 lines a check. `check:quick` takes about 3 minutes, so the hook skips it when the files are the same as at its last passing run. It fingerprints every file git doesn't ignore, staged or not, by adding them to a copy of the index and taking `git write-tree`, and keeps the passing fingerprint in `.git/claude-check-quick-passed`. Its timeout is 15 minutes.
- The `.env` hook denies a file tool whose path is named `.env` or links to a `.env`, existing or not. A shell command can't be read reliably for whether it writes, so it denies any Bash command that names a `.env` file, reads included (reading `.env` is already denied in the settings). `.env.example`, `.envrc` and `prod.env` are allowed. A command that builds the name at run time, such as `'.e''nv'`, isn't caught: the hook is a guard against mistakes, not a sandbox.

## Proof

`npm run check` passes, with its output shown to the user.

The hooks, each tested for real:

- **Pre-commit**, with real commits on a throwaway branch in a separate worktree: badly formatted TypeScript and Python were committed formatted, with nothing left over; an unused variable and an unused import were stopped by ESLint and ruff; a string in a number was stopped by tsc and ty; a made-up GitHub token was stopped by gitleaks, which named the file, line and rule; a partly staged file had only its staged half formatted and committed; a docs-only commit ran only types and gitleaks. No test ran. Each commit took 3 to 7 seconds.
- **Stop**: with a badly formatted file, an unused import and a failing pytest test, the hook blocked with `prettier, ruff, backend` and each one's errors. With `stop_hook_active` it exited at once with nothing. On a passing tree it allowed the stop and saved the fingerprint, and a second run skipped in under a second. The fingerprint changes when a file is added or edited, and not when ignored files such as `.coverage` or the database change. Then live in a Claude Code session: a deliberate failure at the end of a turn came back to Claude once, and the next stop went through.
- **`.env`**: 23 tool calls run through the script, each with the expected answer (Write, Edit, MultiEdit, NotebookEdit, links to a `.env` that exists and one that doesn't, and Bash reads, appends, `sed -i`, `cp`, `rm` and a Python one-liner denied; `.env.example`, `.envrc`, `prod.env`, a link to another file and ordinary commands allowed). Then live in a Claude Code session: a Write to a `.env` and a shell append to one were both denied.

## CI

`.github/workflows/ci.yml`: one job, `check`, on every push to any branch (`branches: ['**']`, so tags don't run it), on `ubuntu-latest`, with read-only access to the repo and a 30-minute limit.

| Step | Does |
| ---- | ---- |
| Checkout | `actions/checkout@v7` with `fetch-depth: 0`, so gitleaks sees the whole history |
| Install gitleaks | Downloads gitleaks 8.30.1 for Linux from its GitHub release and checks it against the SHA-256 written in the workflow before installing it |
| Scan for secrets | `gitleaks dir` and `gitleaks git` with `--redact --verbose`, before anything else is installed: a finding fails the run and names the file, line and rule, the secret itself hidden. `.gitleaks.toml` is picked up as it is locally |
| Node | `actions/setup-node@v7`, Node 26 (the LTS in `docs/TECH_STACK.md`), npm cache |
| uv | `astral-sh/setup-uv@v10.4.2`: setup-uv has no major version tags, so it's pinned to its latest release. No uv version is given and `pyproject.toml` sets none, so it installs the latest uv. uv installs Python 3.12 from `.python-version` |
| Install dependencies | `npm ci`, then `uv sync --locked`, which fails if `uv.lock` is out of date |
| Check | `npm run check`. Playwright uses the Google Chrome already on the runner (`channel: 'chrome'`), so nothing installs a browser |
| Upload the Playwright report | Only when the check step failed: `playwright-report/` as the `playwright-report` artifact, kept 14 days |

- The Playwright config had only the `list` reporter, so there was no report to upload. With `CI` set (GitHub sets it), it also writes the HTML report, which carries the trace of each failed test. Local runs are unchanged and keep their traces in `test-results/`.
- `CI` also turns on `forbidOnly`, so a `test.only` left in fails the run, and stops lefthook's postinstall from installing the git hook on the runner.
- gitleaks runs again inside `npm run check`. That costs a few seconds and keeps `npm run check` the same everywhere.
