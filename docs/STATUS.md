# Status

## Running Accountable

### 1. Install Node.js, uv and gitleaks (once)

Accountable needs Node.js 24 or later (26 is the current LTS) and uv, which installs Python for you. You also need Google Chrome.

**Mac**

1. Node.js: download the LTS installer from https://nodejs.org and run it. Or, with Homebrew: `brew install node`.
2. uv: in Terminal, run `curl -LsSf https://astral.sh/uv/install.sh | sh`, then open a new Terminal window.

**Linux**

1. Node.js: follow https://nodejs.org/en/download (the nvm option works on any distribution), or use your distribution's package if it's version 24 or later.
2. uv: run `curl -LsSf https://astral.sh/uv/install.sh | sh`, then open a new terminal.

**Windows**

1. Node.js: download the LTS installer from https://nodejs.org and run it, keeping the default options.
2. uv: in PowerShell, run `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`, then open a new PowerShell window.

**gitleaks**, which `npm run check` uses to look for secrets: on Mac, `brew install gitleaks`. On Linux and Windows, download it from https://github.com/gitleaks/gitleaks/releases and put it on your PATH.

Check them with `node --version`, `uv --version` and `gitleaks version`.

### 2. The commands

Run these in the `accountable` folder.

| Command | Does |
| ------- | ---- |
| `npm run setup` | Once, after cloning: installs the JavaScript and Python packages. |
| `npm run dev` | Starts the backend and the frontend together and opens Accountable in the browser. Ctrl+C stops both. |
| `npm run seed` | Resets the data to the sample data. |
| `npm run seed -- --large` | Loads thousands of records, to check speed. |
| `npm test` | Runs every test (pytest, Vitest, then Playwright in Chrome), all three even when one fails, and fails if any fails. A table at the end gives each one's exit code. |
| `npm run check` | Runs every check before you call work done: formatting, lint, complexity, type checks, secrets, then every test with at least 80% unit test coverage. All run even when one fails; it fails if any fails. |
| `npm run check:quick` | The same checks without Playwright. |
| `npm run format` | Fixes the formatting. |

The data lives in `data/accountable.db`. The tests use their own database (`data/e2e.db` and temporary files) and their own ports (8100 and 5180), so `npm test` can run while `npm run dev` is up.

`npm run setup` also installs a git pre-commit hook: each commit formats the staged files, then runs lint, types and gitleaks, in a few seconds. `git commit --no-verify` skips it.

## Done

- **Plan:** `docs/intent.md` (now `docs/changes/mvp/intent.md`) updated after the interview. It now covers what deleting does to linked records, which links are required, stage probabilities, close dates on won and lost deals, which timelines an activity shows in, the follow-up window, sample data, scale, setup, browsers and keyboard use.
- **Design, spec:** `docs/spec.md` written: rules, screens, visual design from the brand skill, architecture, API, sample data, commands and testing. All 8 concerns at its top are agreed.
- **Design, mockups:** three mockups of the dashboard and pipeline in `docs/mockups/`, each an HTML file with a screenshot of each screen beside it. They share the same sample figures (`shared.js`) and bundled fonts (`fonts/`), so they work offline.
  - A, Midnight (`a-midnight.html`): a Midnight sidebar, roomy white panels and large figures.
  - B, Compact (`b-compact.html`): a white sidebar and denser panels; the whole dashboard fits on one screen.
  - C, Stage colours (`c-stages.html`): a large sales funnel leads the dashboard, with bold figure tiles and solid stage-colour headings on the pipeline.
- **Design, chosen mockup:** C, Stage colours. `docs/spec.md` records the choice and what C brings in section 5.6, and sections 4.1, 4.3, 4.7, 5.2 and 5.5 now describe its layout, sidebar, pipeline headings, corners and buttons.
- **Build, plan:** `docs/plan.md` (now `docs/changes/mvp/plan.md`) written: the files that change, nine phases of work (skeleton, backend rules, sample data, frontend foundation, tables and forms, pipeline, timelines, dashboard, finishing), the risks with what we do about each, the gaps in the spec and what the plan decides for them, and the proof (pytest, Vitest and Playwright tests, a walkthrough by hand, and which tests prove each success criterion).

### Build progress

- **Phase 0, skeleton and commands:** root `package.json` with the npm scripts, `pyproject.toml` and `uv.lock`, `.python-version`, `data/` ignored. The backend answers `GET /api/meta` with today's date. The frontend (Vite, React, TypeScript) shows "Accountable" and today's date through the `/api` proxy. One test in each runner, and `playwright.config.ts` written in full. `npm run dev` starts both servers and Ctrl+C stops both.
  - Versions differ from the plan in one place: the dev group uses `httpx2` in place of `httpx`, because Starlette's test client now asks for `httpx2` and warns on `httpx`.
- **Phase 1, backend tables and rules:** the four tables with their foreign keys, checks and indexes; the stage table; search, sort and paging for every list; every route in spec 7.4 except the dashboard; plain error answers (422 with a message per field, 404, 409). Every stage change, from the form, the menu or the board, goes through `apply_stage_change`. `GET /api/meta` gives today and the stage table, and spec 7.4 now lists it. 178 pytest tests cover the rules in spec 3.
  - Each request's transaction commits before the answer is sent (`Depends(..., scope="function")`), so a refetch straight after a save always sees it.
  - The engine starts every transaction itself (`db.py`): `BEGIN IMMEDIATE` for anything that may write, plain `BEGIN` for GET requests. Creating and dropping tables is part of a transaction too, so a reset is all or nothing. This replaced Python's `autocommit=False` after the review below.

- **Phase 2, sample data and the seed command:** `backend/seed/sample.py` makes 15 organizations, 50 contacts and 51 deals (21 won and 10 lost over the past 12 months, 20 open with 3 late) and about 270 activities. Each deal's history is generated first, and its stage, close date, furthest stage and stage-change entries come from it. Same records on the same day; dates move with today. `npm run seed` resets the data in one transaction; a new database is seeded on start-up; `--large` adds records up to 3,000 organizations, contacts and deals and 20,000 activities in about a second. On the large set, each list, search and sort answers in under 25 ms, and the pipeline in about 30 ms.

- **Phase 3, frontend foundation:** the theme in `styles/index.css` (every colour in spec 5.1 as a CSS variable, the bundled fonts, corners, the focus ring); the app shell with the skip link and the sidebar's Midnight pill; a route for every address in spec 4.1 and "Page not found" for anything else; the API client, types and query hooks; the shared UI parts (buttons, badges, dialogs, toasts, tooltips, menus, the searchable picker, fields); `lib/format.ts`. When the backend can't be reached (a network failure, or the dev proxy's 502), every page shows the server message with Try again.
  - Radix gives the focus back only to its own Trigger, so `useReturnFocus` gives it back to whichever button opened a dialog. `ConfirmDialog.test.tsx` caught this.
  - Vite 8 refuses to start a second dev server for the same project, so the end-to-end frontend server runs with `--bypass-lock`. Without it, `npm test` fails while `npm run dev` is up.

- **Phase 4, tables, record pages, forms and deleting:** the Organizations, Contacts and Deals tables (search after a short pause, sort by any column, pages of 25, 50 or 100, all kept in the address; the status filter with counts; the stage filter with Open and Late; "/" puts the cursor in the search box). Each record's page: an organization's figures, contacts and deals as small tables with their own Add buttons; a contact's details and deals; a deal's row of stages, figures, Late badge and "Change stage" menu. Add and edit forms in dialogs, with plain errors under each field, searchable organization and contact pickers, "Discard your changes?", the deal form's stage fill-ins and the contact form's organization-change warning. Delete dialogs give the counts from the backend; deleting from a record's page goes back to its table. Toasts after saving and deleting.
  - Tests: Vitest for `tableState`, `schemas`, `deletes`, `DataTable`, `DealForm` and `ContactForm` (55 in all); Playwright for organizations, contacts and deals, plus navigation now checks sample rows and that refresh and back keep the same rows (19 in all).
  - The `DealForm` test caught that the organization and contact pickers weren't linked to their labels: `Field` added the id by cloning its child, and for the pickers that child is react-hook-form's `Controller`, which drops it. `Field` now also takes a function child that gets the id and ARIA props.
  - A table shows `aria-busy` while it still has the previous search's or sort's rows on screen.
  - The timelines on contact and deal pages are placeholders until phase 6.

- **Phase 5, pipeline:** the board from mockup C: six columns with solid stage-colour headings (count, value, and expected revenue or "Closed in the last 90 days"), the open totals and the keyboard hint above, each column scrolling on its own under them, cards with name, organization, value, close date and the Late badge, "Add deal" in each column (the form opens at that stage; the new card goes to the top), and "See all won deals" and "See all lost deals". Cards move with the mouse, or with the keyboard: Tab to a card, Space, arrow keys within and between columns, Space to drop, Escape to cancel, Enter to open the deal. Screen readers hear "Picked up X. Proposal, position 3 of 7." and where the card is after each key.
  - dnd-kit did the keyboard moves cleanly, so `@hello-pangea/dnd` wasn't needed. The keyboard sensor starts and drops on Space only, and the arrow keys move the card in the board data (`keyboard.ts`) rather than by measuring the screen, which stays reliable while each column scrolls on its own.
  - A move changes the card and every total at once (`lib/pipeline.ts`, the same sums as the backend), then saves in the background. Moves share a TanStack Query `scope`, so two quick moves save in order. If a save fails, the board goes back and a message says "Couldn't move X. It's back where it was." After the last save, the board refetches.
  - Cards skip drawing while off screen (`content-visibility: auto`, as the plan says). That clips whatever a card draws outside its own box, so with the drag transform on an inner element the other cards vanished mid-drag and the focus ring showed only at its corners (seen in screenshots, though the tests passed). The list item itself now moves, and its padding holds the focus ring.
  - All six columns fit from 1280 wide, and below that the board scrolls sideways (spec 5). The columns share one grid, so the headings stay level when "Closed in the last 90 days" wraps at 1280.
  - Tests: Vitest for `lib/pipeline.ts` and the keyboard moves and announcements (68 in all); Playwright `pipeline.spec.ts` (8, including two quick moves saving in order, checked to fail without the shared scope), the pipeline part of `keyboard.spec.ts` (3), and navigation now checks a sample card on the board (30 Playwright tests in all).
  - Seen once, in one `npm test` run: `organizations.spec.ts` "add, search, sort, page and edit" failed a `toBeVisible` check while the whole run was slow (34 s for a test that takes 8 s). It hasn't happened again in two full runs and six repeats of that test. If it comes back, keep `test-results/` and read the trace before changing anything.

- **Phase 6, timelines and follow-ups:** contact and deal pages have their timeline: the activity form on top (Note, Call or Email; description; when, now by default; follow-up date), then entries newest first with their type, when, description, and the follow-up with a Done checkbox that saves straight away. Overdue follow-ups say "4 days overdue" in Raspberry. Stage changes read "Moved from Proposal to Negotiation" and have no Edit or Delete; notes, calls and emails can be edited (the same fields plus Done) and deleted. On a contact's timeline, entries from their deals name the deal as a link. "Show older" loads 30 more and moves the focus to the first of them; after a delete the focus goes to the list.
  - TanStack Query hands its answers to React a tick after its promises resolve (`setTimeout(0)`), which the tests caught twice: the Done box flicked back for a moment after a click, and the focus after "Show older" went nowhere because the older entries weren't on screen yet. The box now holds what was ticked until the save and refetch finish, and the focus moves once the entries are drawn.
  - Found on the way: the contact page's "Deals as main contact" table was wider than its panel. A main contact is always at the deal's organization, so that table now leaves out the Organization column, the page stacks into one column below 1320 wide, and details lay out side by side when their panel is wide.
  - Tests: Vitest for `lib/timeline.ts` (71 in all); Playwright `timeline.spec.ts` (5), and the deals spec's Change stage test now checks the timeline gains the entry (35 Playwright tests in all).

- **Phase 7, dashboard:** `GET /api/dashboard` and the dashboard from mockup C. The sales funnel sits beside four figure tiles: revenue won and deals won this month, each with last month's figure; the open pipeline, whose late count links to the Deals table filtered to late deals; and expected revenue. Below them, revenue won by month as a line chart, with this month dashed and marked "so far", and deals won and lost by month as bars above and below a centre line. The last row has the open pipeline by stage as one split bar with a key, follow-ups (overdue, then due in the next 7 days, each with a Done checkbox), and the 10 newest timeline entries. A chart shows a month's figures on hover, or when you Tab to it and use the arrow keys. Below 1180 wide the panels stack, with follow-ups and recent activity side by side.
  - The backend works out every figure in one request, in about 24 ms on the large set.
  - Each chart has a short text summary for screen readers ("$1,035,500 won from January 2026 to December 2026. The most was ..."). Recharts' own `desc` prop came out as an empty description in Chrome, so each chart points at a hidden summary paragraph with `aria-describedby` instead.
  - The follow-ups list takes the height that the panels beside it give the row, and scrolls past that (plan 3.2). After you tick Done, the focus moves to the next follow-up.
  - Tests: pytest `test_dashboard.py` (10) and the dashboard in `test_speed.py` (205 in all); Vitest for `lib/dashboard.ts` (75 in all); Playwright `dashboard.spec.ts` (6), and navigation now checks the dashboard shows the funnel (41 Playwright tests in all, all passing in 2.2 minutes).

- **Phase 8, finishing:** speed on the large data set, the rest of the keyboard tests, axe on every screen and dialog, every screen at three widths, and the walkthrough.
  - **Speed** (`speed.spec.ts`, the `speed` project, on the large set with about 560 cards on the board): a table's first page, next page, sort and search each show in about 100 to 220 ms; the pipeline in about 450 ms; the dashboard in about 450 ms. Times are taken in the dev server, which is several times slower than a production build.
    - Tables first took over 300 ms. Each row's Edit and Delete buttons had their own Radix tooltip, which cost about 4 ms a row in dev mode. One shared tooltip (`TooltipLayer` in `Tooltip.tsx`) now shows for anything with `data-tooltip`, and the table body only redraws when its rows change.
    - A dropped card on the large board settles in about 300 to 450 ms in dev mode (about 70 ms in a production build), because dnd-kit redraws every card a few times per drop. Memoizing the cards and dropping dnd-kit's `MeasuringStrategy.Always` (which measured every column on every render) took off some of it. The test checks the card settles while its save is held back, with a 500 ms limit as a guard against it getting slower.
  - **Keyboard** (`keyboard.spec.ts`, 4 more): an organization added, edited and deleted with the keyboard alone, with the focus kept in each dialog and given back after; "/"; sort headings with Enter; a picker with typing, the arrow keys and Enter, including arrow keys used before the search answers.
  - **Accessibility** (`accessibility.spec.ts`, 17): axe with the WCAG 2.2 AA rules on every screen, and with each add form (empty, with its errors showing, and asking to discard), edit form, delete dialog, timeline edit and delete, and an open picker. No serious or critical issues. Checked that it does catch light text on white and an unlabelled input.
  - **Every screen at 1440 × 900, 1280 × 720 and 1024 wide:** a script went over every element's computed style (no border on one edge, no gradients, no light brand colour as text), and the screenshots were checked by eye. At 1024 wide the Contacts and Deals tables are wider than their panel and scroll sideways inside it; the page itself doesn't move.
  - **The walkthrough (plan 4.4),** scripted in Chrome with the console watched. Nothing is committed yet, so step 1 used a copy of the files a commit would include rather than a clone: `npm run setup` took 13 s, and a new database seeded itself on start-up. Then a salesperson's day (add a lead, qualify them, add their organization, add a deal, log a call with a follow-up, drag the deal to Won, tick the follow-up done on the dashboard, delete a test organization), a pipeline move and an add-and-edit with the keyboard only, a restart that kept everything, and `npm run seed` bringing the sample back. No console errors or warnings.
  - Fixed on the way, each with a test that fails without the fix:
    - A card couldn't be picked up again for about 300 ms after a drop: dnd-kit's drag overlay stayed on top of it while sliding into place, and took the press. The walkthrough found this; the pipeline tests only ever dragged once per page. The overlay now ignores presses.
    - At 1024 wide the Contacts, Deals and Pipeline pages scrolled sideways by 30 to 155 px. Screen-reader-only text in the tables and the board is positioned against the page, so the boxes that scroll them didn't clip it. Those boxes are now `relative`, and navigation checks every screen at 1024.
    - Form dialogs opened with the focus on the Close button, so you had to Tab before typing. They now start on the first field.
    - Closing an edit dialog that had opened before its record loaded left the focus on the page rather than the Edit button. The loading dialog now hands the button it remembered to the form's dialog (`returnFocus.ts`, `Dialog.test.tsx`).
    - In a picker, the list shows the last results until the search answers, and the arrow keys work on those. If the answer left out the highlighted option, cmdk highlighted nothing, so Enter did nothing. The full test run found this: the picker test pressed ArrowDown before the search answered and reached an organization made by another spec. The picker now moves the highlight to the first option. `keyboard.spec.ts` holds the search back to check it; jsdom didn't show the problem, so the Vitest for the picker doesn't prove the fix.
  - Tests: 205 pytest, 79 Vitest, 69 Playwright (64 in `app`, 5 in `speed`).

- **`npm test` made reliable:** it now runs all three suites one after another with `concurrently` (`-m 1 --timings`), so a pytest failure no longer stops Vitest and Playwright from running, and it still exits 1 if any test fails. `AGENTS.md` now says to run it and how to read a failure.
  - Three failures came up on this 8 GB Mac while it was swapping hard (about 5 GB of everyday Chrome and 1.3 GB of VS Code, load averages of 40 to 68 during runs). Each was traced before anything changed:
    - `dashboard.spec.ts` "marking a deal won" ran past Playwright's 30 s limit. The trace showed two page loads of 9 and 10 s: the dev server sends each module on its own, about 230 requests a page. The test timeout is now 60 s. It guards against a hang and checks no speed; `speed.spec.ts` does that.
    - `keyboard.spec.ts` "arrow keys used before the search answers" ran past 60 s, 38 s of it in one `goto`. Its `page.route` took a function as the URL matcher, and Playwright can't run a function in the browser, so it stopped all 118 of the page's requests and asked the test process about each one. It now matches with a RegExp and stops 2. `navigation.spec.ts` "server is down" had the same pattern and is fixed the same way. Use a glob or RegExp with `page.route`, never a function.
    - `ContactForm.test.tsx` "warns when the organization changes" ran past Vitest's 5 s default. It takes under 1 s on its own, but its neighbour went from 99 ms to 1,752 ms between two identical runs. Vitest's `testTimeout` is now 15 s. Fewer Vitest workers made no clear difference to swapping, so that stays at the default.
  - The speed limits are unchanged. Two speed runs failed while the machine was swapping: one table's first page took 1,076 ms and 1,596 ms, with the backend waiting 789 ms and 1,588 ms on that first request. Straight after a large reseed, outside the tests, the backend answers the same request in 5 to 7 ms. All 5 passed once memory was freed.
  - Last full run: 205 pytest, 79 Vitest, 69 Playwright, all passing; Playwright took 4.8 minutes.

- **Checked against mockup C:** the dashboard and pipeline at 1440 × 900, screenshotted with Playwright and measured element by element against `c-stages.html` (sizes, padding, positions). Everything now lines up to within a pixel or two, apart from the sample data, which moves with today's date.
  - The main cause: `index.css` set `font-size: 14px` on `html`, so every Tailwind spacing and text class, which are in rem, came out at 0.875 of its size: panel padding 21px instead of 24, panel titles 14px instead of 16, the wordmark 17.5px instead of 20. The 14px now goes on `body`, as in the mockup.
  - Also fixed: the header's action is centred beside the title (bottom-aligned only on the pipeline); panel headers align on the baseline; the funnel's spacing; chart panels at the mockup's height; pipeline column headings, cards and the board's bottom edge; the note icon (`FileText`) and the stage-change icon (`ArrowRightLeft`); the counts in the won and lost key in the number font.
  - The compact Late badge (pipeline cards and the Deals table) had never been compact: it added `text-[11px] leading-4 px-2` to a class list that already had `text-[12px] leading-5 px-2.5`, and with Tailwind the stylesheet's order decides which wins, not the order in `className`. It now has its own class list.
  - Pages outside the mockup also take the 16px rem. Table cells now have 8px sides (`px-2`), so the Deals table fits as it did before. At 1280 wide the pipeline's cards are a few pixels narrower, so close dates go onto a second line; a date now stays in one piece.
  - Cards are now the mockup's width (178px at 1440). Each list item keeps its 4px padding for the focus ring (phase 5), and the card list reaches 2px past its column instead (`-mx-0.5`), with 2px of padding on the board so the last column doesn't make it scroll sideways.
  - Tests: 205 pytest, 79 Vitest and all 64 `app` Playwright tests pass. One speed run failed a table step at 333ms. Run back to back with and without these changes, the code without them failed too (335ms) and the next run with them passed every step, so it was the machine (load average 17 to 27, just after a restart).

- **Review fixes** (the review of `mvp` against `docs/REVIEW.md`). Each fix has a test that fails without it:
  - **An edit form could undo a stage change.** It opened from the cached copy of the record, which could be out of date. The deal form sends every field, so after a deal moved on the board, an edit opened from the Deals table sent the old stage and moved it back. The deal, contact and organization forms now wait for a copy fetched since they opened (`freshRecord` in `api/hooks.ts`). Proved in Chrome first, then covered by `DealForm.test.tsx` and `deals.spec.ts`. The contact form's organization-change warning was never affected, because it reads the record on every render.
  - **Two saves at once: one failed with a 500 instead of waiting.** Each transaction read before it wrote, and SQLite refuses at once, without waiting, a transaction that has read and then asks to write while another write is under way. Write transactions now start with `BEGIN IMMEDIATE`, so saves and seeds wait their turn (`test_locking.py`). With the `PRAGMA`, that's the only SQL text in the app; SQLAlchemy Core has nothing for either.
  - **"When" on a new activity was the time the page opened.** It now keeps up with the clock while left alone, and saving uses the moment of saving (`ActivityForm.test.tsx`).
  - **Empty charts said nothing.** Revenue won by month, deals won and lost, and pipeline by stage now say "No deals won in the last 12 months", "No deals won or lost in the last 12 months" and "No open deals".
  - **The funnel covered 11 to 12 months.** It started on the 1st of the month 11 months back. It now covers the last 12 months from this date a year ago, as spec 4.3 says; on February 29 it starts on February 28.
  - **Search ignored case only for A to Z.** SQLite's `lower()` leaves "Ö" alone, so "örebro" didn't find "Örebro". Search now compares both sides through Python's `casefold`, registered on each connection. On the large set a search takes 12 to 31 ms, 1 to 3 ms more than before.
  - **Focus after deleting a table row went to the top of the page.** The row and its Delete button had gone, so the dialog had nothing to give it back to. It now goes to the table, or to the search box if that was the last row.
  - **Ids bigger than SQLite can store gave a 500.** An address such as `/api/deals/100000000000000000000`, or `/api/deals/abc`, now gets a 404. Such an id in a body or a filter gets a 422, and a page or offset far past the end is just empty.
  - **A first start stopped part way left the database empty for good.** The tables and the sample data now load in one transaction, so the next start seeds again. Start-up also adds any index an older database lacks.
  - **A form whose record failed to load had a Save button** that reloaded the page and lost the table's search. It now shows the problem and Cancel.
  - **Smaller mismatches with the spec and plan:** adding a deal and changing its stage now share one function for the stage rules (`arriving_at` in `services/deals.py`). The chart colours and the menu, picker and dragged-card shadows come from the CSS variables. The deal form takes a new deal's close date from `GET /api/meta` (`default_close_date`; spec 7.4 updated), not its own copy of the 30 days. Inputs' focus ring sits 2px away like the rest. `deals.probability` has an index. A website is a link only if it starts with `http://` or `https://`.
  - Tests: 225 pytest, 89 Vitest, 71 Playwright (66 in `app`, 5 in `speed`).

- **Harness, docs reorganized:** `docs/intent.md` and `docs/plan.md` moved into `docs/changes/mvp/`, the folder for the `mvp` branch. `docs/spec.md` rewritten to describe the whole product as it stands: it opens with the problem from the intent, folds the eight agreed concerns into the sections they shaped, and takes in the decisions from section 3.2 of the MVP plan and the behaviour added during the build and the review fixes (error answers, card placement, funnel counting, rounding of totals, focus after deletes and "Show older", fresh records in edit forms, case-insensitive search beyond A to Z, transactions). Nothing in it points to the intent any more, and its old section 11 (where each intent criterion is met) is gone. Sections 1 to 10 keep their numbers, because code comments cite them. `AGENTS.md` now says to read the spec first and only the current change's folder. `docs/REVIEW.md` flags code the spec doesn't describe. No code changed.

- **Harness, `npm run check`:** one command runs every check one after another and fails if any fails: Prettier, ESLint (typescript-eslint, React Hooks and jsx-a11y recommended, complexity 15 at most, no warnings allowed), ruff format, ruff check (its default rules plus C901 at 15), tsc (now also over `e2e/` and `playwright.config.ts`), ty (warnings fail too), gitleaks over the files and the git history (the git-ignored `.env` is allowed), then the three test suites. pytest and Vitest each fail below 80% coverage. `npm run check:quick` skips Playwright; `npm run format` fixes formatting. Settings and the reasons behind them are in `docs/changes/harness/plan.md`.
  - Fixed what the checks found, with no rule weakened and no disable or ignore comments. Functions over the complexity limit were split into named steps: the three record forms (one shared `errorMessages` helper), the API client, `writeTableState`, `ContactPage` and the seed's `load_sample` (checked to give exactly the same sample data, row by row). The Patch models' `# type: ignore` comments are gone: a field that may be left out but not null is now `T | MISSING`, Pydantic's own sentinel. The picker's combobox has `aria-controls` and `aria-expanded`, and no longer sets state in an effect. The activity form uses `useWatch`. Unused `name_of()` in `services/organizations.py` is deleted.
  - Frontend unit coverage went from 39% to 99% of statements (97% of branches), with behaviour tests for the board, tables, pages, dashboard, timeline, forms, API hooks and shared UI. The backend went from 95% to 99%, including the seed command.
  - Tests: 265 pytest, 431 Vitest, 71 Playwright, all passing.

- **Harness, hooks:** three hooks run checks on their own. Details and how each was tested are in `docs/changes/harness/plan.md`.
  - **Git pre-commit** (lefthook, `lefthook.yml`): formats the staged files, then runs ESLint and ruff on them, tsc and ty on the whole project, and gitleaks on the staged changes. No tests, so a commit takes 3 to 7 seconds. `npm run setup` installs it.
  - **Claude Code, end of a turn** (`.claude/hooks/check-on-stop.mjs`): runs `npm run check:quick` and sends the failing checks' output back to Claude, blocking it once, then lets it stop. It skips the run, which takes about 3 minutes, when the files are the same as at its last passing run.
  - **Claude Code, `.env`** (`.claude/hooks/protect-env.mjs`): denies any file edit to `.env` and any shell command that names it.
  - The hook scripts are in Prettier's and ESLint's scope.

- **Harness, CI:** `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch: it installs gitleaks (checked against a pinned SHA-256) and scans the files and history first, then installs Node 26 and the latest uv and runs `npm run check` with the runner's Google Chrome. If the checks fail, it uploads `playwright-report/`. No secrets. `playwright.config.ts` now also writes the HTML report when `CI` is set; local runs are unchanged. Details in `docs/changes/harness/plan.md`.
  - Checked locally: Prettier parses and passes the workflow; tsc and ESLint pass on the config; one e2e spec run with `CI=1` wrote `playwright-report/index.html`, and without `CI` wrote nothing. The workflow hasn't run on GitHub yet.

- **Harness, improve step:** `docs/IMPROVE.md` lists the steps for improving the harness after each change. `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge.

## Next

- **The first CI run:** push the branch to a GitHub repo you can push to and watch the `check` job. `speed.spec.ts` has time limits and hasn't run on GitHub's runner yet.

- **By hand, once it's committed:** the walkthrough in section 4.4 of `docs/changes/mvp/plan.md` on a real clone, in your own Chrome with the console open.
- **`speed.spec.ts` depends on how much memory is free.** On this 8 GB Mac it fails while other apps hold most of the memory and it swaps: a different table step each time, with the time in the browser or in the first request after the backend sat idle, not in the queries. If it fails, close other apps and run `npx playwright test --project=speed --no-deps` before changing code.
