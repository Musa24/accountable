# Plan: build the Accountable MVP

This plan builds what `docs/spec.md` describes, for the intent in `docs/intent.md`. It has four parts: the files that change, the order of work in phases, the risks, and the proof. "Spec 3.2" means section 3.2 of `docs/spec.md`.

The spec holds the rules, screens and design, and this plan doesn't repeat them. It says where each one goes, in what order it's built, what could go wrong, and how we'll know it works. Where the spec leaves something open, section 3.2 below decides it, so the builder doesn't have to guess.

## 1. Files that change

Everything here is new, apart from the three files marked *(changed)*. `README.md`, `course/` and `community_contributions/` are not touched.

### 1.1 Repo root

| File | What it holds |
| ---- | ------------- |
| `package.json` | npm workspaces (`frontend`), the scripts below, dev dependencies `concurrently`, `@playwright/test` and `@axe-core/playwright`, and `"engines": { "node": ">=24" }`. |
| `package-lock.json` | Written by npm. |
| `pyproject.toml` | Python 3.12. Dependencies: `fastapi`, `uvicorn[standard]`, `sqlalchemy`, `pydantic`. Dev group: `pytest`, `httpx`. `[tool.uv] package = false`. Pytest settings: `testpaths = ["backend/tests"]`, `pythonpath = ["."]`, a `speed` marker. |
| `uv.lock` | Written by uv. |
| `.python-version` | `3.12`, so `uv sync` picks or downloads the right Python. |
| `playwright.config.ts` | End-to-end settings (section 4.3). |
| `.gitignore` *(changed)* | Adds `data/`. |

The npm scripts. None uses shell-only syntax, so they run the same in cmd.exe, PowerShell, zsh and bash.

| Script | Runs |
| ------ | ---- |
| `setup` | `npm install && uv sync` |
| `dev` | `concurrently -k -n api,web "uv run uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend" "npm run dev -w frontend -- --open"` |
| `seed` | `uv run python -m backend.seed` (`npm run seed -- --large` passes `--large` through) |
| `test` | `npm run test:backend && npm run test:frontend && npm run test:e2e` |
| `test:backend` | `uv run pytest` |
| `test:frontend` | `npm run test -w frontend` (TypeScript check, then Vitest) |
| `test:e2e` | `playwright test` |

### 1.2 Backend: `backend/`

| File | What it holds |
| ---- | ------------- |
| `__init__.py` | Empty. |
| `main.py` | The FastAPI app. On start-up it makes `data/` if needed, creates the tables, and loads the sample data if the database is new. Mounts the routers under `/api`. Error handlers turn validation errors into `{"errors": {"<field>": "<plain message>"}}` with status 422, a missing record into `{"error": "Deal not found"}` with 404, and a refused action into 409. |
| `config.py` | The database path: `ACCOUNTABLE_DB` if set, otherwise `data/accountable.db`. Relative paths are resolved from the repo root, never the current folder. |
| `clock.py` | `today()` (local date) and `now()` (timezone-aware UTC). The only code that reads the time, so tests can fix it. |
| `db.py` | The engine. A connect listener turns on SQLite foreign keys for every connection. `connect_args={"timeout": 15}` so a seed during `npm run dev` waits for a lock instead of failing. A FastAPI dependency that gives each request one transaction. |
| `tables.py` | SQLAlchemy Core `MetaData` with the four tables in spec 7.3. Foreign keys with `ON DELETE CASCADE` or `ON DELETE SET NULL` as spec 7.3 says. A check that an activity has exactly one of `contact_id` and `deal_id`. The indexes in spec 7.3. A small `UTCDateTime` type that stores timestamps in UTC and returns them timezone-aware. |
| `stages.py` | The stage table in spec 3.1 (order, open or closed, usual probability), `furthest(a, b)` (spec 3.4), `is_late()` and `days_late()` (spec 3.2). |
| `schemas.py` | Pydantic models for each record: create, patch and output. The field rules in spec 2: required fields, 200-character names, whole dollars of 0 or more, probability 0 to 100, the email pattern (section 3.2), and `https://` added to a website without a scheme. |
| `listing.py` | One helper used by every list: case-insensitive "contains" search over given columns, with `%` and `_` in the search taken literally; sorting by a fixed list of columns per table, with `id` as a tiebreaker so pages never repeat or skip a row; `page` and `page_size` (25, 50 or 100); the total; and the `{ items, total, page, page_size }` answer. |
| `services/organizations.py` | List, with contact count, open deal count and open pipeline as subqueries so they can be sorted. Read, with open pipeline, expected revenue and value won to date. Add, change. Industries in use. |
| `services/contacts.py` | List, with the status filter, the organization filter, and counts by status. Read, with the deals where they're the main contact. Add. Change, which clears them as main contact on deals with their old organization and returns those deals (spec 3.7). |
| `services/deals.py` | List, with the `stage` filter (a stage, `open` or `late`), `organization_id` and `contact_id` filters, and expected revenue, late and days late on each row. Read, add, change and move. Every route that sets or changes a stage goes through one function, `apply_stage_change`, which sets probability, close date, furthest stage and position, and writes the stage-change entry (spec 3.1 to 3.4). Position maths: a moved card takes the midpoint between its new neighbours, and a column is renumbered in steps of 1024 when a gap gets below 1e-6. |
| `services/activities.py` | Add, change, delete. Refuses to add, change or delete a stage-change entry. Refuses moving an activity to another record. Clears `done` when the follow-up date is cleared. |
| `services/timelines.py` | Deal and contact timelines (spec 3.5), newest first by `occurred_at` then `id`, with `offset` and `limit` (default 30). A contact's timeline is their own activities plus the activities on deals where they're the main contact now, each with the deal's id and name. |
| `services/pipeline.py` | The six columns, cards in position order, Won and Lost limited to close dates in the last 90 days, each column's count, value and expected revenue, and the board's open totals (spec 4.7). |
| `services/dashboard.py` | Every figure in spec 4.3 (built in phase 7). |
| `services/deletes.py` | Delete previews (the counts in spec 3.8) and the deletes themselves, which the foreign keys cascade. |
| `routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py`, `meta.py` | Thin routes for every path in spec 7.4, plus `GET /api/meta` (section 3.2). |
| `seed/__init__.py`, `seed/__main__.py` | `python -m backend.seed [--large]`. Resets the data by dropping and recreating the tables in one transaction, then loading the sample data. It never deletes the database file, because Windows refuses while the app has it open. |
| `seed/sample.py` | The sample business in spec 8. Uses `random.Random` with a fixed seed and dates relative to `clock.today()`, so the same day always gives the same records. Each deal's history is generated first, as a walk through the stages with dates, and its stage, probability, close date, furthest stage and stage-change entries all come from that history. |
| `seed/large.py` | Adds records until there are 3,000 organizations, 3,000 contacts, 3,000 deals and 20,000 activities, shaped like the sample: most deals closed, a few hundred open, and follow-ups spread so only a realistic number (tens, not thousands) are due. Inserts in batches inside one transaction. |
| `tests/` | The pytest suite in section 4.1. `conftest.py` gives each test a fresh database file in a temporary folder, a fixed clock, and a FastAPI `TestClient`. |

### 1.3 Frontend: `frontend/`

Set-up files: `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`.

- `vite.config.ts`: React and Tailwind plugins; `/api` proxied to `http://127.0.0.1:${ACCOUNTABLE_API_PORT ?? 8000}`; Vitest with jsdom and `src/test/setup.ts`.
- `package.json` scripts: `dev` (`vite`), `build` (`tsc -b && vite build`), `test` (`tsc -b && vitest run`).
- Dependencies, from spec 7.5: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@tanstack/react-table`, `recharts`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `radix-ui`, `cmdk`, `react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, `lucide-react`, `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`, `tailwindcss`, `@tailwindcss/vite`.
- Dev dependencies: `typescript`, `vite`, `@vitejs/plugin-react`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`.

`frontend/src/`:

| File | What it holds |
| ---- | ------------- |
| `main.tsx` | Font imports, the `QueryClient` (queries retry 3 times with backoff; mutations don't retry), the router, the toast provider. |
| `routes.tsx` | The addresses in spec 4.1 inside `AppShell`, and the "Page not found" page for anything else. |
| `styles/index.css` | Tailwind, and a `@theme` block with every colour in spec 5.1 (brand colours, darker shades, muted text, the Lost grey, the soft tints) as CSS variables, the three fonts, the corner sizes in spec 5.2, the focus ring in spec 5.5, and tabular figures for numbers. No colour is written anywhere else. |
| `api/client.ts` | A `fetch` wrapper. Turns a 422 into field errors, a 404 into a not-found error, and a failed connection into a "server down" error. |
| `api/types.ts` | TypeScript types for every answer in spec 7.4. |
| `api/hooks.ts` | Query keys and hooks for every list, record, timeline, the pipeline, the dashboard and `/api/meta`, and the mutations. After any change succeeds, all queries are marked stale, so every screen shows the change when you come back to it. The pipeline move is the exception (section 2, phase 5). |
| `lib/format.ts` | Money ("$12,500", "$1.2M"), percentages, dates ("Dec 5, 2026"), times ("2:30 PM"), "2 hours ago", "Yesterday", "12 days late", and follow-up due labels ("4 days overdue", "Today", "Tomorrow", "Thu, Dec 10"). |
| `lib/stages.ts` | Stage and status to badge styles and chart colours (spec 5.1, 5.5). Visual only: probabilities and open or closed come from `/api/meta`. |
| `lib/pipeline.ts` | A pure function that applies a move to the board data and works out the new column and board totals, for the update the screen shows before the save comes back. |
| `lib/timeline.ts` | How an entry reads ("Moved from Proposal to Negotiation", "Call"), and whether it can be edited. |
| `lib/tableState.ts` | Reads and writes a table's search, sort, order, page, page size and filters in the address. Takes a prefix, so the small tables on record pages keep their own state. |
| `lib/schemas.ts` | Zod schemas for the four forms, with the plain error messages ("Enter a name"). |
| `lib/deletes.ts` | Builds the delete question from the preview counts (spec 3.8), leaving out parts with a count of zero. |
| `components/layout/` | `AppShell.tsx` (skip link, sidebar, main area), `Sidebar.tsx` (wordmark, five links with icons, the Midnight pill with `aria-current`), `PageHeader.tsx` (title and main action). |
| `components/ui/` | `Button.tsx`, `IconButton.tsx` (32px, screen-reader label, tooltip), `Badge.tsx` (stage, status, Late), `Panel.tsx`, `Skeleton.tsx`, `EmptyState.tsx`, `ServerDown.tsx`, `Dialog.tsx` (Radix Dialog, always with a description), `ConfirmDialog.tsx` (Radix AlertDialog, Cancel focused, Raspberry delete button), `Toast.tsx`, `Tooltip.tsx`, `Menu.tsx` (Radix DropdownMenu), `Picker.tsx` (cmdk in a Radix Popover, searching the server as you type), `Field.tsx` (label, "(optional)", error linked with `aria-describedby`). |
| `components/table/` | `DataTable.tsx` (TanStack Table with sorting and paging done by the server), `SortHeader.tsx` (a button with `aria-sort`), `SearchBox.tsx` (300 ms pause, `/` puts the cursor in it), `Pager.tsx` ("1–25 of 312", Previous, Next, page numbers, page size), `NoResults.tsx`. |
| `components/forms/` | `FormDialog.tsx` (shared: opens, saves, shows the toast, asks "Discard your changes?"), `OrganizationForm.tsx` (industry suggestions with a native `datalist`), `ContactForm.tsx` (the organization-change warning in spec 3.7), `DealForm.tsx` (stage fills in probability; Won and Lost fill in today and lock probability; changing the organization clears a main contact who isn't there), `ActivityForm.tsx`. Dates use native `date` and `datetime-local` inputs. |
| `components/timeline/` | `Timeline.tsx` (activity form on top, entries, "Show older"), `TimelineEntry.tsx`. |
| `components/pipeline/` | `Board.tsx` (`DndContext`, sensors, the move mutation), `Column.tsx`, `DealCard.tsx`, `keyboard.ts` (the coordinate getter that moves a card to the next card or column), `announcements.ts` (what screen readers hear, spec 6). |
| `components/dashboard/` | `FigureTiles.tsx`, `Funnel.tsx`, `RevenueChart.tsx`, `WonLostChart.tsx`, `PipelineByStage.tsx`, `FollowUps.tsx`, `RecentActivity.tsx`. |
| `pages/` | `DashboardPage`, `OrganizationsPage`, `OrganizationPage`, `ContactsPage`, `ContactPage`, `DealsPage`, `DealPage`, `PipelinePage`, `NotFoundPage`. |
| `test/setup.ts` | Testing Library's matchers. |
| `**/*.test.ts(x)` | Vitest tests beside the code they test (section 4.2). |

### 1.4 End to end: `e2e/`

| File | What it holds |
| ---- | ------------- |
| `fixtures.ts` | Extends Playwright's `test`. Fails the test on any console error or warning, any uncaught page error, and any request to an address other than `localhost` or `127.0.0.1`. |
| `helpers.ts` | Creates records through the API on port 8100 with unique names; `dragCard()` with stepped mouse moves; reads today from `/api/meta`. |
| `*.spec.ts` | The tests in section 4.3. |

### 1.5 Docs

| File | Change |
| ---- | ------ |
| `docs/plan.md` | This file. |
| `docs/spec.md` *(changed)* | Section 7.4 gains `GET /api/meta` (phase 1). |
| `docs/STATUS.md` *(changed)* | How to install Node.js and uv on Mac, Linux and Windows, the five commands, and progress after each phase. |

## 2. Order of work

Nine phases. Each one ends with a check, and the next starts only when that check passes. Write each phase's tests alongside its code, and run them as you go. At the end of each phase, update `docs/STATUS.md`. Each phase end is a natural point for the student to commit.

The order puts the riskiest pieces early: the backend rules in phase 1, the large data set in phase 2 (so slow queries show up before screens depend on them), and keyboard drag and drop at the start of phase 5.

### Phase 0: skeleton and commands

1. Root `package.json` with the workspace and scripts, `pyproject.toml`, `.python-version`, `.gitignore`. Run `npm install` and `uv sync`.
2. Backend: `config.py`, `clock.py`, `db.py`, and `main.py` with only `GET /api/meta` answering `{ today }`.
3. Frontend: a Vite React TypeScript app in `frontend/` showing "Accountable" and today's date from `/api/meta` through the proxy.
4. One test in each runner: pytest calls `/api/meta`; Vitest renders the page; Playwright opens `/`, finds "Accountable", using the fixtures in `e2e/fixtures.ts`. Write `playwright.config.ts` in full now (section 4.3).
5. `docs/STATUS.md`: installing Node.js and uv on each system, and the commands.

**Done when:** `npm run setup` then `npm run dev` opens the browser on the page; Ctrl+C stops both servers; `npm test` runs all three runners and passes.

### Phase 1: backend tables and rules

1. `tables.py`, `stages.py`, `listing.py`, `schemas.py`.
2. Services and routes for organizations, contacts, deals (including move), activities, timelines, the pipeline and deletes, with every rule in spec 3. `apply_stage_change` first, then everything that calls it.
3. Error handlers with plain messages.
4. `GET /api/meta` gains the stage table. Add it to spec 7.4.
5. The pytest files in section 4.1 that cover these (all except `test_dashboard.py`, `test_seed.py` and `test_speed.py`).

**Done when:** `npm run test:backend` passes. Each rule in spec 3 has a test.

### Phase 2: sample data and the seed command

1. `seed/sample.py` and `seed/__main__.py`. `main.py` seeds a new database on start-up and leaves an existing one alone.
2. `seed/large.py` and `--large`.
3. `test_seed.py`, and `test_speed.py` for the list, search, sort, timeline and pipeline routes against the large data set.

**Done when:** pytest passes, including the speed tests; `npm run seed` resets the data; deleting `data/accountable.db` and running `npm run dev` brings the sample data back.

### Phase 3: frontend foundation

1. `styles/index.css` with the theme and fonts. Check in the browser's network panel that no font loads from the internet.
2. `AppShell`, `Sidebar`, `PageHeader`, `routes.tsx`, every page as a titled placeholder, `NotFoundPage`.
3. `api/client.ts`, `api/types.ts`, `api/hooks.ts`, the query client, `ServerDown`.
4. The `components/ui/` parts.
5. `lib/format.ts` and its tests.
6. `e2e/navigation.spec.ts` (section 4.3).

**Done when:** every address in spec 4.1 shows its page with the sidebar; an unknown one shows "Page not found"; stopping the backend shows the server message, and Try again recovers once it's back; Vitest and the navigation test pass, with no console warnings.

### Phase 4: tables, record pages, forms and deleting

1. `lib/tableState.ts` and the `components/table/` parts.
2. Organizations: table, page with its contacts and deals as small tables (each with an Add button that fills in the organization), form, delete.
3. Contacts: table with the status filter and counts, page (organization link, deals as main contact, a placeholder where the timeline goes), form with the organization-change warning, delete.
4. Deals: table with the stage filter and Late badge, page with the row of stages and the "Change stage" menu, form with the stage fill-ins and the main contact picker limited to the organization, delete.
5. Toasts after saving and deleting; back to the table after deleting from a record's page.
6. Vitest for `tableState`, `schemas`, `deletes`, `DataTable`, `DealForm` and `ContactForm`. End-to-end tests for organizations, contacts and deals.

**Done when:** those tests pass, and adding, searching, sorting, paging, editing and deleting work by hand on all three tables.

### Phase 5: pipeline

1. **Spike first.** A bare board with dnd-kit: cards move between columns with the mouse, and with the keyboard (Tab to a card, Space, arrow keys, Space; Escape cancels; Enter opens the deal), saving through `POST /api/deals/{id}/move`. Write the keyboard part of `e2e/keyboard.spec.ts` now and make it pass before any styling. If dnd-kit can't do this cleanly within the spike, switch to `@hello-pangea/dnd` (keyboard moves between lists built in), and note the swap and the reason in `docs/STATUS.md`, as spec 7.5 allows.
2. The full board: stage-colour column headings with count, value and expected revenue; the board header with open totals, which stays in view; columns that scroll on their own; cards with name, organization, value, close date and the Late badge; "See all won deals" and "See all lost deals"; an "Add deal" button in each column that opens the deal form at that stage; the keyboard hint.
3. The move: `lib/pipeline.ts` updates the card and every total at once; the save runs in the background; on failure the card goes back and a toast says so; after the save the board takes the backend's answer.
4. Screen-reader announcements.
5. Vitest for `lib/pipeline.ts`. `e2e/pipeline.spec.ts`.
6. Compare the board at 1440 × 900 with `docs/mockups/c-stages-pipeline.png`.

**Done when:** the pipeline and keyboard tests pass, and the board matches the mockup by eye.

### Phase 6: timelines and follow-ups

1. `Timeline`, `TimelineEntry` and `ActivityForm` on contact and deal pages. Deal entries on a contact's timeline name the deal as a link.
2. Edit and delete for notes, calls and emails; none for stage-change entries.
3. The Done checkbox, and "Show older".
4. Vitest for `lib/timeline.ts`. `e2e/timeline.spec.ts`.

**Done when:** those tests pass.

### Phase 7: dashboard

1. `services/dashboard.py`, `GET /api/dashboard`, `test_dashboard.py`, and the dashboard added to `test_speed.py`.
2. The layout from mockup C (spec 4.3): the funnel beside the four tiles; the revenue line chart and the won and lost bar chart; pipeline by stage, follow-ups and recent activity.
3. Text summaries for screen readers, figures on hover and keyboard focus, placeholders while loading, empty states.
4. `e2e/dashboard.spec.ts`.
5. Compare with `docs/mockups/c-stages-dashboard.png` at 1440 × 900.

**Done when:** those tests pass, and the dashboard matches the mockup by eye.

### Phase 8: speed, keyboard, look and the walkthrough

1. `e2e/speed.spec.ts` against the large data set. Fix anything over the limits in spec 7.6.
2. A keyboard pass over every screen, dialog, picker and menu. `e2e/accessibility.spec.ts`.
3. Every screen at 1440 × 900, 1280 × 720 and 1024 wide, checked against the mockup, the brand skill and spec 5: no border on one edge, no gradients apart from the fill under the revenue line, no light brand colour used as text.
4. `docs/STATUS.md`: how to run it, what's done, what's next.
5. The walkthrough in section 4.4.

**Done when:** `npm test` passes on a fresh clone, the walkthrough is done with no console errors, and every success criterion in `docs/intent.md` has its proof (section 4.5).

## 3. Risks

### 3.1 What could go wrong

Most damaging first.

| Risk | Why it matters | What we do |
| ---- | -------------- | ---------- |
| **Keyboard moves on the board** | dnd-kit's default keyboard handling moves a card by pixel steps and doesn't cross into another column reliably. Its default keys also start a drag on Enter, which the spec keeps for opening the deal. Criterion 8 depends on this. | `KeyboardSensor` with `keyboardCodes` set to start and end on Space only, cancel on Escape, and a custom coordinate getter (as in dnd-kit's multiple-containers example) that jumps to the next card or column. Built first in phase 5, proven by an end-to-end test, with `@hello-pangea/dnd` as the fallback. |
| **One stage rule, four routes** | A stage can change by adding a deal, the deal form, the "Change stage" menu and the board. If one route skips a rule, the probability, close date, furthest stage or timeline is wrong in a way that's hard to spot. | All four call `apply_stage_change`. Pytest checks each rule through each route. |
| **Form fill-ins against backend defaults** | The form fills in probability and close date when the stage changes, and the backend fills them in too. If they disagree, "what the form shows is what's saved" breaks. | One rule (section 3.2): the backend keeps a probability or close date it's sent and fills in only what's missing; Won is always 100% and Lost 0%. The form sends every field; the board and the menu send only the stage. |
| **Moves saving out of order** | Two quick moves can reach the backend in the wrong order, or a refetch can land mid-drag, and a card jumps. | Move mutations share a TanStack Query `scope`, so they save one after another. `cancelQueries` on the pipeline before each update on screen. Roll back and show a message on failure. |
| **Card positions run out of precision** | Halving the gap between two decimals about 50 times in the same spot makes them equal, and the order is lost. | Renumber the column when a gap gets below 1e-6. A pytest test makes 100 moves into the same gap. |
| **Foreign keys are off by default in SQLite** | Without them, deletes don't cascade and nothing complains, so orphaned activities pile up. | The connect listener in `db.py`. Pytest checks every cascade, and that an activity pointing at a missing deal is refused. This listener's `PRAGMA foreign_keys=ON` is the one line of SQL text in the app: SQLAlchemy Core has nothing for it. |
| **Dates and times** | Late, overdue, due soon, "this month", the 90-day and 12-month windows all depend on "today", and they break at midnight, month ends and year ends. | Only `clock.py` reads the time. Close and follow-up dates are plain dates compared with the computer's date; timestamps are stored in UTC and shown in local time. The frontend takes today from `/api/meta`. Pytest fixes the clock and tests the first and last day of a month and a year. |
| **Console noise from libraries** | Radix Dialog warns when a dialog has no description; Recharts warns when a chart has no size yet. Either one fails criterion 10. | Every dialog gets a description. Charts get a fixed height. The end-to-end fixture fails on any warning, so these show up the day they appear. |
| **Sample emails refused** | Pydantic's `EmailStr` uses email-validator, which can refuse reserved domains, and every sample address ends in `.example`. | No `EmailStr`. One simple pattern (something@something.something) in both Zod and Pydantic. Pytest checks that `ana.ruiz@northwind.example` is accepted. |
| **Speed with thousands of records** | Sorting organizations by computed columns, contact timelines that reach into deals, and a few hundred cards on the board could be slow. | The large data set and backend timing tests arrive in phase 2, before the screens. The indexes in spec 7.3. Cards use CSS `content-visibility: auto`. Measured again in the browser in phase 8. Columns aren't virtualised, because that fights drag and drop; only if phase 8 shows a need. |
| **Commands on Windows** | npm runs scripts in cmd.exe, Windows can't delete a file that's open, and Node resolves `localhost` to IPv6 first while uvicorn listens on `127.0.0.1`. | No shell-only syntax in scripts; Playwright's config sets environment variables. The seed drops tables instead of deleting the file. The Vite proxy targets `127.0.0.1`. Paths are built with `pathlib` from the repo root. |
| **The browser opens before the backend is ready** | `npm run dev` opens the page while uvicorn may still be starting, so the first fetch fails. | Queries retry 3 times with backoff before the "server isn't responding" message. |
| **Flaky end-to-end tests** | One shared database, simulated drags and timing. | One worker. A freshly seeded test database each run. Each test makes its own records with unique names, and checks what changed rather than fixed totals. Drags use stepped mouse moves. No fixed waits. |
| **Fonts from the internet** | The app must work offline. | Fontsource packages. The end-to-end fixture fails on any request that leaves this computer. |
| **Drifting from mockup C and the brand** | Easy to slip in a border on one edge, a gradient, or a light brand colour as text. | Colours only through the CSS variables in spec 5.1. By-eye checks against the PNGs in phases 5, 7 and 8. Axe checks contrast. |

### 3.2 Gaps in the spec, decided here

- **`GET /api/meta`** answers `{ today, stages: [{ key, label, open, probability }] }`. The deal form needs the usual probabilities and today, and the board needs them for its update before the save comes back. Taking them from the backend means the frontend keeps no copy of the rules. Added to spec 7.4 in phase 1.
- **Error answers:** 422 `{"errors": {"name": "Enter a name"}}`; 404 `{"error": "Deal not found"}`; 409 `{"error": "..."}` for changing or deleting a stage-change entry.
- **Explicit values win:** a `POST` or `PATCH` that includes probability or close date keeps them (apart from Won 100% and Lost 0%). Missing ones are filled in: the stage's usual probability on a stage change, today on a move to Won or Lost, 30 days from today on a new deal.
- **Where a card goes:** a new deal goes to the top of its column. A stage changed in the form or the menu also puts the card at the top of its new column. `before_deal_id` that isn't in the target column gets a 422.
- **Funnel:** the New to Negotiation rows count deals whose furthest stage is at least that stage; the Won row counts deals whose stage is Won now. The furthest stage never goes down, so a deal reopened after Won still counts towards the earlier rows. "Added in the last 12 months" goes by `created_at`. A deal added as Lost has New as its furthest stage.
- **Expected revenue totals** are the sum of value times probability, divided by 100 and rounded to the dollar once at the end. A single deal's figure is rounded on its own, so a column's total can differ by a dollar from the sum of its cards.
- **Contact status counts** follow the search box but not the status filter, so each count says how many rows that filter would show.
- **Delete counts of "activities"** include stage-change entries, since they're deleted too.
- **Dashboard follow-ups:** all overdue and due-soon follow-ups, in a panel that scrolls.
- **Small tables on record pages** keep their state in the address with a prefix, such as `contacts_q` and `deals_page`.
- **Refreshing after a change:** every successful change marks all queries stale. With one user that's cheap, and nothing shows old figures.
- **`npm run seed -- --large`** resets to the sample data first, then adds the large set.
- **Charts:** the line and bar charts use Recharts, with its keyboard layer for figures on focus. The funnel and the pipeline-by-stage bar are HTML and CSS: they're bars with labels, and a chart library would only get in the way. Lost deals in the won and lost chart are drawn as negative values below the centre line and labelled as positive numbers.
- **Activities in the future** are allowed (a planned call). Recent activity leaves them out, as the spec says.

### 3.3 Decided against

- **An ORM or raw SQL:** the stack asks for SQLAlchemy Core.
- **A test-only reset route in the API:** the tests use the seed command on their own database instead, so the app has no route that wipes data.
- **Storing deal activities on contacts:** a contact's timeline is worked out when it's shown (concern 2), so changing a deal's main contact needs no data change.
- **Live updates (WebSockets):** one user, so refetching after each change is enough.
- **Virtualised pipeline columns:** they make drag and drop much harder, and a few hundred cards don't need it.

### 3.4 What this could break

Little, since it's a new build on the `mvp` branch. Only `.gitignore`, `docs/spec.md` (one row) and `docs/STATUS.md` change among existing files. The tests use their own database (`data/e2e.db` and temporary files) and ports (8100 and 5180), so `npm test` can run while `npm run dev` is up without touching its data.

## 4. Proof

`npm test` runs sections 4.1 to 4.3 and fails if any test fails. Section 4.4 is done by a person, once, before the MVP is called done.

### 4.1 Backend unit tests (pytest, `backend/tests/`)

Each test gets a fresh database and a fixed "today".

- **`test_stages.py`**
  - The usual probability of each stage.
  - The furthest-stage order: Proposal beats Qualified, Won beats all, Lost never raises it.
  - Late: open with a close date before today. Not late on the close date itself. Closed deals are never late. Days late counted correctly.
- **`test_deals.py`**
  - A new deal defaults to New, 10%, close date 30 days from today, top of its column, furthest stage New.
  - A deal added at Proposal has furthest stage Proposal; added at Won gets 100% and today's close date; added at Lost gets 0%, today, furthest stage New.
  - A stage change, through each route (form `PATCH`, menu `PATCH` with only the stage, move), sets the usual probability, writes one "from, to" stage-change entry, and raises the furthest stage.
  - A probability set by hand is kept when other fields change, and replaced when the stage changes.
  - A `PATCH` with a stage change and an explicit probability keeps that probability.
  - Won is always 100% and Lost 0%, whatever is sent.
  - Moving to Won or Lost sets the close date to today unless one is sent. Moving back to an open stage keeps the close date, and the deal shows as late if that date has passed.
  - A `PATCH` that doesn't change the stage writes no entry.
  - The main contact must be at the deal's organization: refused on add, on change, and when the organization changes without clearing the contact.
  - Value must be a whole number of 0 or more; probability 0 to 100; name required.
- **`test_move.py`**
  - Moving above a given deal in another column, to the bottom of a column, and within its own column, each gives the right order afterwards.
  - A move changes only the moved row's position.
  - 100 moves into the same gap keep the order (renumbering kicks in).
  - Reordering in the same column writes no stage-change entry and leaves probability alone.
  - `before_deal_id` from another column gets a 422; an unknown deal gets a 404.
- **`test_contacts.py`**
  - A new contact is a Lead.
  - An address ending in `.example` is accepted; "ana@" is refused.
  - Changing a contact's organization clears them as main contact on deals with the old organization only, and the answer lists those deals.
  - Counts by status follow the search.
- **`test_organizations.py`**
  - `https://` is added to a website without a scheme and left alone when present.
  - Industries in use are distinct, sorted, without blanks.
  - List and read totals: contacts, open deals, open pipeline, expected revenue, won to date.
- **`test_activities.py`**
  - An activity needs exactly one of contact and deal.
  - A stage-change entry can't be added, changed or deleted through the API (409).
  - An activity can't be moved to another record.
  - Done can only be set with a follow-up date; clearing the follow-up date clears Done.
  - Description and "when" are required.
- **`test_timelines.py`**
  - A deal's timeline holds its activities and stage-change entries, newest first.
  - A contact's timeline holds their own activities and those of deals where they're the main contact now, each naming the deal.
  - Changing a deal's main contact moves its entries to the new contact's timeline.
  - `offset` and `limit` page through it, 30 at a time.
- **`test_listing.py`**
  - Search matches any part of each listed field, ignoring case, for all three tables; `%` and `_` are taken literally.
  - Each sortable column sorts both ways; an unknown column gets a 422.
  - Pages of 25, 50 and 100; any other size gets a 422; total is right; no row repeats or goes missing across pages when values tie.
  - Filters: contact status and organization; deal stage, `open`, `late`, organization and main contact.
  - A missing record gets a 404.
- **`test_pipeline.py`**
  - Six columns in order, cards in position order.
  - Open columns show every deal; Won and Lost show close dates up to 90 days ago, not 91.
  - Column totals cover the cards shown; board totals cover open deals only.
- **`test_deletes.py`**
  - Each delete preview gives the counts in spec 3.8.
  - Deleting an organization deletes its contacts, its deals, and all their activities, and nothing else.
  - Deleting a contact deletes their activities; their deals stay with no main contact; activities on those deals stay.
  - Deleting a deal deletes its activities and stage-change entries.
  - Foreign keys are on: an activity pointing at a missing deal is refused.
- **`test_dashboard.py`** (phase 7)
  - Revenue won and deals won this month and last month, including when this month is January.
  - Open pipeline value, count and late count; expected revenue and its rounding.
  - Revenue won by month: 12 months ending with this one, empty months as 0.
  - Won and lost counts by month for the same months.
  - Pipeline by stage: value, count and expected revenue for each open stage.
  - Funnel: count and value per row by furthest stage, the Won row by current stage, only deals added in the last 12 months, the step-to-step shares, and the share of value won.
  - Follow-ups: before today is overdue; today to today + 7 is due soon; today + 8 and done ones are left out; overdue first, then by date.
  - Recent activity: the 10 newest entries, stage changes included, future ones left out, each with its record.
  - Marking a deal won and adding a follow-up change the figures straight away.
- **`test_seed.py`**
  - Counts: about 15 organizations, about 50 contacts with every status, about 50 deals with every stage, 3 or 4 late deals.
  - Every main contact is at their deal's organization; some contacts have no organization.
  - Every deal's stage-change entries lead to its current stage; furthest stage, probability and close dates match its history.
  - Follow-ups exist that are overdue, due soon, later and done.
  - Every website and email ends in `.example`.
  - Two runs on the same day give the same records.
  - The reset brings back the sample data after changes and deletes.
  - Start-up seeds a new database and leaves an existing one as it is.
- **`test_persistence.py`**
  - A change made through the API is still there after the engine is thrown away and a new app opens the same file (a restart).
- **`test_speed.py`** (marked `speed`; on the large data set, built once per run)
  - Each table's first page, a search and a sort answer in under 300 ms.
  - A contact's timeline answers in under 300 ms.
  - The pipeline and the dashboard answer in under 1 second.

### 4.2 Frontend unit tests (Vitest, beside the code)

- **`lib/format.test.ts`**
  - "$12,500", "$0", "$1.2M", "$450K"; "75%".
  - "Dec 5, 2026", "2:30 PM", "2 hours ago", "Yesterday".
  - "1 day late", "12 days late".
  - "4 days overdue", "Today", "Tomorrow", "Thu, Dec 10".
- **`lib/pipeline.test.ts`**
  - A move to another open column updates both columns' counts, values and expected revenue (using the new stage's probability), and the board totals.
  - A move into Won or Lost takes the deal out of the open totals and clears its Late badge.
  - A move within a column changes the order only.
  - Rolling back restores the board exactly.
- **`lib/timeline.test.ts`**
  - A stage-change entry reads "Moved from Proposal to Negotiation" and can't be edited.
  - Notes, calls and emails get their labels and can be edited.
- **`lib/schemas.test.ts`**
  - Each form's required fields give their messages ("Enter a name").
  - The email pattern accepts `.example` addresses; value must be a whole number of 0 or more; probability 0 to 100.
- **`lib/tableState.test.ts`**
  - Search, sort, order, page, size and filters go into the address and come back out; defaults stay out of the address; bad values fall back to defaults; a prefix keeps two tables apart.
- **`lib/deletes.test.ts`**
  - Each example message in spec 3.8, and parts with a count of zero left out.
- **`components/table/DataTable.test.tsx`**
  - Clicking a heading sorts by it and sets `aria-sort`; clicking again reverses it.
- **`components/forms/DealForm.test.tsx`**
  - Choosing a stage fills in its probability, which can then be changed.
  - Choosing Won or Lost fills in today and makes probability read-only.
  - Changing the organization clears a main contact who isn't there.
- **`components/forms/ContactForm.test.tsx`**
  - Changing the organization shows "Ana Ruiz is the main contact on 2 deals with Northwind Logistics. Those deals will have no main contact."
- **`components/ui/ConfirmDialog.test.tsx`**
  - Cancel has the focus when it opens; Escape closes it.

### 4.3 End-to-end tests (Playwright, `e2e/`)

`playwright.config.ts`: `testDir: "e2e"`, one worker, the installed Chrome (`channel: "chrome"`), a 1440 × 900 window, `baseURL` `http://localhost:5180`, a trace kept on failure. Two web servers, never reused:

- Backend: `uv run python -m backend.seed && uv run uvicorn backend.main:app --host 127.0.0.1 --port 8100`, with `ACCOUNTABLE_DB=data/e2e.db`, ready when `http://127.0.0.1:8100/api/meta` answers. The seed gives every run fresh sample data.
- Frontend: `npm run dev -w frontend -- --port 5180 --strictPort`, with `ACCOUNTABLE_API_PORT=8100`.

Two projects: `app` runs every file except `speed.spec.ts`; `speed` depends on `app`, so it runs last. Every test uses `e2e/fixtures.ts`, so any console error or warning, page error, or request leaving this computer fails it.

- **`navigation.spec.ts`**
  - `/` opens the dashboard.
  - Each sidebar link opens its section with sample data showing, and is marked current.
  - Refresh and the back button keep you on the same page and rows.
  - An unknown address shows "Page not found" with a link to the dashboard.
  - With the API blocked, the server message and Try again show, and Try again recovers when it's unblocked.
- **`organizations.spec.ts`**
  - Add an organization; find it by searching; sort by each column; page through; edit it; everything still there after a refresh.
  - Its page shows its contacts and deals; "Add contact" there fills in the organization.
  - Delete one with contacts, deals and activities: the dialog gives the counts, Cancel keeps it, Delete removes it and its contacts and deals from their tables.
- **`contacts.spec.ts`**
  - Add a lead; the status filter and its counts; search; sort; page; edit the status to Customer.
  - The contact's page links to their organization, or says "No organization".
  - Changing their organization shows the warning, and after saving those deals have no main contact.
  - Delete: the dialog counts their activities and the deals that stay; afterwards the deals are still there with no main contact.
- **`deals.spec.ts`**
  - Add a deal; the main contact picker lists only that organization's contacts.
  - Search, sort, page; the stage filter including Open and Late.
  - Edit the stage: probability fills in; choosing Won fills in today's date; the table shows the new stage and probability.
  - A late deal shows "Late" and its days late in the table and on its page.
  - The "Change stage" menu moves a deal and its timeline gains the entry.
  - Delete from the deal's page goes back to the Deals table.
- **`pipeline.spec.ts`**
  - Drag a card to another column: its stage and probability change, the column and board totals change at once, and the Deals table shows both after.
  - Drag to Won: the close date becomes today.
  - Drag higher and lower in the same column, refresh: it's where it was dropped.
  - "Add deal" in the Proposal column makes a deal at Proposal at the top of that column.
  - Late cards show the Late badge.
  - With the move route made to fail, the card goes back and a message says so.
  - "See all won deals" opens the Deals table filtered to Won.
- **`keyboard.spec.ts`**
  - On the pipeline: Tab to a card, Space, arrow keys across a column and within one, Space; the card lands there, stays after a refresh, and the announcement names the stage and position. Escape cancels a move. Enter opens the deal.
  - Add, edit and delete an organization with the keyboard alone: focus stays in the dialog, Escape closes it, focus goes back to the button that opened it.
  - `/` puts the cursor in the search box; sort headings work with Enter; pickers work with typing, arrow keys and Enter.
  - The first Tab reaches "Skip to content".
- **`timeline.spec.ts`**
  - Log a call with a follow-up on a contact: it's at the top of their timeline.
  - Log a note on a deal: it shows in the deal's timeline and its main contact's timeline, naming the deal.
  - Edit and delete an activity; stage-change entries have no Edit or Delete.
  - Tick Done on a follow-up, untick it.
  - "Show older" loads more entries on a long timeline.
- **`dashboard.spec.ts`**
  - The four tiles, the funnel, the line chart, the bar chart, pipeline by stage, follow-ups and recent activity all show.
  - Mark a deal won: revenue won this month goes up by its value, deals won by one, and recent activity shows the stage change.
  - Add a follow-up due tomorrow: it shows as "Tomorrow"; tick Done: it goes.
  - An overdue follow-up is marked overdue.
  - Hovering and focusing a chart shows its figures.
  - "3 late" opens the Deals table filtered to late deals.
- **`accessibility.spec.ts`** (with `@axe-core/playwright`)
  - No serious or critical issues on each page, and with each form and delete dialog open. This covers labels and contrast.
- **`speed.spec.ts`** (the `speed` project)
  - Before: reseed the test database with `--large`. After: reseed with the normal sample.
  - A table's first page, a search and a sort show their rows in under 300 ms.
  - The pipeline shows its cards in under 1 second, and a moved card settles without waiting for the save.
  - The dashboard shows in under 1 second.

### 4.4 By hand in Chrome

Criterion 10 says passing tests isn't enough. Before the MVP is called done, someone does this once, with the console open:

1. On a fresh clone, follow `docs/STATUS.md`: install, `npm run setup`, `npm run dev`. The browser opens on the dashboard with sample data.
2. Use every section the way a salesperson would: add a lead, qualify them, add their organization, add a deal, log a call with a follow-up, drag the deal through the pipeline to Won, tick the follow-up done on the dashboard, delete a test organization.
3. Do the pipeline move and one add-and-edit with the keyboard only.
4. Stop `npm run dev`, start it again: every change is still there. Run `npm run seed`: the sample data is back.
5. Look at each screen at 1440 × 900 beside the mockup C screenshots, and at 1024 wide.
6. No errors or warnings in the console at any point.

### 4.5 Success criteria and their proof

| Criterion in `docs/intent.md` | Proof |
| ----------------------------- | ----- |
| 1. Setup, one command, sample data | `navigation.spec.ts`, `test_seed.py`, walkthrough step 1 |
| 2. Add, search, sort, page, edit, delete, persist; reset | `organizations`, `contacts`, `deals` specs; `test_listing.py`, `test_deletes.py`, `test_persistence.py`, `test_seed.py`; walkthrough step 4 |
| 3. Status filter, linked records | `contacts.spec.ts`, `organizations.spec.ts`, `test_contacts.py` |
| 4. Pipeline moves, close dates, totals, late | `pipeline.spec.ts`, `test_deals.py`, `test_move.py`, `test_pipeline.py`, `lib/pipeline.test.ts` |
| 5. Timelines and follow-ups | `timeline.spec.ts`, `dashboard.spec.ts`, `test_timelines.py`, `test_activities.py` |
| 6. Dashboard figures | `test_dashboard.py`, `dashboard.spec.ts` |
| 7. Look and feel | `accessibility.spec.ts` (contrast), by-eye checks in phases 5, 7 and 8, walkthrough step 5 |
| 8. Keyboard | `keyboard.spec.ts`, walkthrough step 3 |
| 9. Speed | `test_speed.py`, `speed.spec.ts` |
| 10. Used end to end in Chrome | The console fixture on every end-to-end test, and the walkthrough |
