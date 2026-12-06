# Plan: the harness

## Tools and settings

| Check | Tool | Settings |
| ----- | ---- | -------- |
| Formatting, frontend and `e2e/` | Prettier | `.prettierrc.json`: no semicolons, single quotes, 120 wide, the style the code already had |
| Lint, frontend and `e2e/` | ESLint 10 | `eslint.config.mjs`: `@eslint/js` and typescript-eslint recommended everywhere; React Hooks and jsx-a11y recommended in `frontend/src`; `complexity` at 15; `--max-warnings 0` |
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

## Proof

`npm run check` passes, with its output shown to the user.
