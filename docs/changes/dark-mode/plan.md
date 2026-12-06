# Plan: dark mode

This plan builds what `intent.md` asks for, as `docs/spec.md` now describes it (sections 4.1, 5.2, 5.7, 7.1 and 10). It adds no dependencies. The mode is CSS variables, local storage and a few lines of script, and the proof uses Vitest and Playwright as they're installed today, including Playwright's own screenshot comparison.

## Files that change

### Colours

`frontend/src/styles/index.css`:

- New tokens named by role, each with a light value equal to what that role uses today:

  | Token | Role | Light value (today's) |
  | ----- | ---- | --------------------- |
  | `--color-midnight` | Solid Midnight fills | `#073B4C` |
  | `--color-on-bright` | Text on Sea Green, Marigold, Coral and Sea Mist fills. Midnight in both modes | `#073B4C` |
  | `--color-raised` | Dialogs, menus and pickers | `#FFFFFF` |
  | `--color-scrim` | The backdrop behind dialogs | Midnight at 40% |
  | `--color-shadow` | What the two shadows are made from | Midnight |
  | `--color-green-text`, `--color-marigold-text`, `--color-coral-text`, `--color-link`, `--color-raspberry-text` | Text, links and thin chart lines in a brand colour | The darker shades |

- The `-dark` tokens stay, for fills only: New and Lead badges, Late badges, delete buttons, the ticked checkbox.
- `.link`, `.input[aria-invalid='true']` and the two shadows move to the new tokens.
- A `:root[data-mode='dark']` block gives each token its dark value, all in this one file, with `color-scheme: dark` so Chrome draws scrollbars and date pickers dark. The values from spec 5.7 go in as they are. The spec doesn't set these, so they start here and the contrast test checks them:

  | Token | Dark value | Why |
  | ----- | ---------- | --- |
  | `--color-well` | Sea Mist at 8% | Shows on black and on the raised surface |
  | `--color-hover` | Sea Mist at 5% | Row hover |
  | `--color-grid` | Sea Mist at 12% | Faint gridlines |
  | `--color-edge` | `#6A8892` | Checkbox outline: 5.5:1 on black, 3.4:1 on raised |
  | `--color-midnight-soft` | `#1C4E5D` | Secondary buttons: Sea Mist text 6.3:1, and lighter than the raised surface |
  | `--color-midnight-tint` | `#245A6B` | Their hover: Sea Mist text 5.3:1 |
  | `--color-scrim` | Black at 60% | |
  | `--color-shadow` | Black | |

### The switch

| File | Change |
| ---- | ------ |
| `frontend/index.html` | A short inline script in `<head>`. If local storage holds `accountable-mode` = `dark`, it sets `data-mode="dark"` on `<html>` before anything draws. It's wrapped in `try`, so blocked storage means light mode. |
| `frontend/src/lib/mode.ts` (new) | `readMode()` and `setMode(mode)`: the same key, attribute and rules as the inline script, which a comment points to. |
| `frontend/src/components/layout/ModeToggle.tsx` (new) | The button: Lucide's Moon and "Dark mode", or Sun and "Light mode". It's styled like a sidebar link that isn't the current one. |
| `frontend/src/components/layout/Sidebar.tsx` | Becomes a full-height column with the button at its foot, outside the "Sections" nav. The current-section pill and the wordmark's mark use `bg-midnight`. |

### Components moved to the role tokens

Light mode must look exactly the same after these changes.

- **Midnight fills**, `bg-ink` to `bg-midnight`:
  - `AppShell.tsx` (skip link)
  - `ConfirmDialog.tsx` (confirm button)
  - `Tooltip.tsx`, `Toast.tsx`
  - `Pager.tsx` (current page)
  - `ContactsTable.tsx` (chosen status filter)
  - `FigureTiles.tsx` (Open pipeline)
  - `chartParts.tsx` (chart tooltip)
  - `TimelineEntry.tsx` (stage-change icon)
  - `lib/stages.ts` (Negotiation's `solid`, and its `fill` becomes `var(--color-midnight)`)
- **Text on bright fills**, `text-ink` to `text-on-bright`:
  - `lib/stages.ts` (Qualified, Proposal, Won and Lost stages; Qualified and Customer statuses)
  - `Button.tsx` (primary)
  - `FigureTiles.tsx` (Revenue won tile)
  - `NotFoundPage.tsx` (the Sea Green link)
- **Raised surfaces**, `bg-panel` to `bg-raised`, and backdrops, `bg-ink/40` to `bg-scrim`: `Dialog.tsx`, `ConfirmDialog.tsx`, `Menu.tsx`, `Picker.tsx`.
- **Text in a darker shade** moves to the text tokens:
  - `text-raspberry-dark` in `Field.tsx`, `Badge.tsx`, `IconButton.tsx`, `DealCard.tsx`, `FollowUps.tsx`, `ActivityForm.tsx` and `TimelineEntry.tsx`
  - `text-cerulean-dark` in `RecordLink.tsx`, `Column.tsx`, `ContactsTable.tsx`, `DealsTable.tsx` and `OrganizationsTable.tsx`
- **Charts:** in `chartParts.tsx`, `CHART.greenDark` becomes `CHART.greenLine` (`var(--color-green-text)`), and `RevenueChart.tsx` uses it for the line and its dots.

### Tests

- `frontend/src/test/setup.ts`: after each test, clear local storage and remove `data-mode` from `<html>`.
- New: `frontend/src/lib/mode.test.ts`, `frontend/src/components/layout/ModeToggle.test.tsx`, `frontend/src/styles/contrast.test.ts`.
- Changed: `frontend/src/components/layout/AppShell.test.tsx`.
- New: `e2e/mode.spec.ts`. Changed: `e2e/accessibility.spec.ts`.

No existing unit test checks colour classes, so the class changes above don't break any.

### Docs

- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`.
- `docs/STATUS.md`: dark mode done.
- `docs/spec.md`: already describes the result. It changes again only if a colour value changes during the work, in the same commit as `index.css` and the contrast test.

### Not committed

`tmp/light-baseline/` (`tmp/` is git-ignored) holds a Playwright config and spec, and the screenshots they take:

- They screenshot every screen and dialog in light mode.
- They use their own database, `data/baseline.db`, and ports 8200 and 5280, so they never touch the dev database or the e2e servers.
- They prove light mode doesn't change, and they take the four screenshots above.

## Order of work

Each phase ends with `npm run check:quick` passing, so it can be committed on its own.

### Phase 0: baseline

1. Run `npm run check` on the branch as it is, so the work starts from green.
2. Write the baseline spec in `tmp/light-baseline/`. It covers:
   - the nine screens in `accessibility.spec.ts`
   - the Add deal form, a delete dialog, an open picker and the Change stage menu
   - a chart tooltip, and a message after saving (taken last, since it changes the data)

   It uses only sample-data records, so names don't change between runs. It freezes the browser clock with `page.clock.setFixedTime` and masks anything that still moves.
3. Capture with `--update-snapshots`, then run again with nothing changed. The second run must show no differences, or the comparison can't be trusted.

### Phase 1: tokens by role, light mode unchanged

1. Add the new tokens to `index.css` with today's values.
2. Move the components listed under "Components moved to the role tokens".
3. Write `contrast.test.ts` for light mode, with the check that colours stay in one place. It guards the rest of the work.
4. Run the baseline comparison. It must show no differences.

Done when a grep finds no `bg-ink` class (with or without an opacity) and no `text-*-dark` class, and the baseline is unchanged.

### Phase 2: dark values

1. Add the `:root[data-mode='dark']` block: spec 5.7's values, and the starting values above.
2. Extend `contrast.test.ts` to dark mode.
3. Set `data-mode="dark"` on `<html>` by hand in Chrome's dev tools, then go through each screen and dialog. Where a colour doesn't read, change it in `index.css`, spec 5.7 and the contrast test together.

Done when the contrast test passes in both modes and the baseline comparison still shows no differences.

### Phase 3: the switch

1. Write `lib/mode.ts` and its tests.
2. Add the inline script to `index.html`.
3. Build `ModeToggle`, put it at the sidebar's foot, and write its tests and the `AppShell` tests.

Done when the button works in Chrome, a reload keeps the choice, and dark mode doesn't flash light while the page loads.

### Phase 4: end to end

1. Write `e2e/mode.spec.ts`.
2. Run `accessibility.spec.ts` in both modes, and add a message and a chart tooltip to it.
3. Fix what axe finds by changing token values, never with a one-off class. Any value that changes goes into spec 5.7 and the contrast test too.

Done when `npm run test:e2e` passes.

### Phase 5: check by eye and record

1. Go through every screen and dialog in both modes, at 1440 × 900 and at 1024 wide, with the console open. Also drag a card in dark mode, open a date picker and scroll a long table.
2. Run the baseline comparison one last time. The sample data follows the date, so if it's a different day from Phase 0, first take the baseline again from the last commit before Phase 1.
3. Take the four screenshots at 1440 × 900 with the baseline setup (fresh sample data), and save them in `docs/changes/dark-mode/`.
4. Run `npm run check`.
5. Update `docs/STATUS.md`.

Then Deploy: the review fixes, `docs/IMPROVE.md`, and the merge, as `AGENTS.md` says.

## Risks

1. **Light mode changes by accident.** Phase 1 changes classes in about 25 files, splitting `ink` and the `-dark` shades by role. A wrong guess (a fill left as `bg-ink`, text left on a `-dark` token) looks the same in light mode and breaks in dark. *Mitigation:* Phase 1 is a pure refactor, checked pixel by pixel against the baseline. Dark values only arrive in Phase 2, where the axe checks and the eye check catch the wrong guesses.
2. **A colour switches when it shouldn't, or doesn't when it should,** such as Sea Mist text on a Sea Green button. *Mitigation:* the grep checks in Phase 1, axe on every screen and dialog in dark mode, and the eye check.
3. **axe doesn't see everything.** It doesn't check non-text contrast (chart bars, the focus ring, checkbox outlines), and it marks text over a see-through fill as "needs review" rather than failing it. *Mitigation:* `contrast.test.ts` checks those pairs from the token values, laying each see-through fill over each surface it sits on.
4. **Dark mode flashes light while the page loads,** because React would set the mode too late. *Mitigation:* the inline script in `index.html`, and an end-to-end test that blocks the app's script and still finds a dark page.
5. **The inline script and `mode.ts` disagree** on the key or the values. *Mitigation:* the end-to-end reload test goes through both.
6. **Local storage is blocked, or holds something odd.** *Mitigation:* both readers fall back to light mode. Unit tests cover both cases.
7. **Charts don't recolour without a reload.** Recharts writes `var()` into SVG attributes, and Chrome should resolve them again when a variable changes. *Mitigation:* an end-to-end test checks the revenue line's colour before and after switching, without a reload.
8. **Things that float lose their edge on black.** Dialogs, menus and pickers get the raised surface. A dragged card stays black, with a black shadow, over black cards. *Mitigation:* the Phase 5 drag check. If it doesn't stand out, the lifted card gets the raised surface, and spec 4.7 and 5.7 say so.
9. **The spec's dark values haven't been seen on screen.** Lifted Midnight (`#2B6466`) and New's dark Cerulean (`#0F789B`) are close in brightness, and inputs keep a Sea Mist border, which may look harsh on black. *Mitigation:* the Phase 2 and 5 looks. A change goes into `index.css`, spec 5.7 and the contrast test together.
10. **Tailwind 4 drops theme variables it doesn't see used.** A token used only inside a `var()` string could disappear in light mode. *Mitigation:* write each token in full where it's used, as `chartParts.tsx` already does. The end-to-end colour checks fail if one is missing.
11. **The end-to-end run gets longer,** because `accessibility.spec.ts` runs twice. `speed.spec.ts` doesn't change.
12. **The baseline or screenshots touch the user's data.** *Mitigation:* they never run against `npm run dev`'s database, and `npm run seed` is never run on it. They use `data/baseline.db` and their own ports.
13. **Unit tests leak state.** jsdom keeps local storage and the `data-mode` attribute between tests in a file. *Mitigation:* `setup.ts` clears both after each test.

## Proof

### Unit tests (Vitest)

`frontend/src/lib/mode.test.ts`

- With nothing stored, the mode is light.
- With `dark` stored, it's dark.
- With anything else stored (`purple`, an empty string), it's light.
- `setMode('dark')` sets `data-mode="dark"` on `<html>` and stores `dark`. `setMode('light')` removes the attribute and stores `light`.
- When local storage throws on reading or writing, the mode reads as light, switching still changes the page, and nothing is thrown.

`frontend/src/components/layout/ModeToggle.test.tsx`

- In light mode it shows "Dark mode" with a moon. Clicking turns the page dark and the button into "Light mode" with a sun. Clicking again turns it back.
- The focus stays on the button after each switch.
- Enter and Space both switch it.
- When the page is already dark as it mounts (as the inline script leaves it), it shows "Light mode".

`frontend/src/components/layout/AppShell.test.tsx` (added cases)

- The button is there on every route, including Page not found.
- It's outside the "Sections" nav, and comes after the last section link in the tab order.

`frontend/src/styles/contrast.test.ts` (reads `index.css` with Vite's `?raw`)

- In both modes, worked out from the token values:
  - Text, muted text and the text shades reach 4.5:1 on the page, panels and raised surfaces, and on quiet fills laid over each.
  - White and Sea Mist on the Midnight fill, Midnight on Sea Green, Marigold, Coral and Sea Mist, white on the darker-shade fills, and text on every tint all reach 4.5:1.
  - Chart lines and Lost reach 3:1 against panels, and so does the focus ring on the page, panels and raised surfaces.
- In dark mode, every stage fill and the checkbox outline also reach 3:1 against black panels.
- Light mode's values are still today's (spec 5.1 and 5.2), so light mode can't drift at the token level.
- Colours stay in one place: no hex or `rgb()` colour in any `.ts` or `.tsx` file under `frontend/src` outside tests, no arbitrary colour classes such as `bg-[#…]`, and no Tailwind `dark:` variant.

### End-to-end tests (Playwright)

`e2e/mode.spec.ts` (new)

1. **Starts light:** with nothing stored, the page background is `#F0F4F5` and the button says "Dark mode".
2. **Switches and is remembered after a reload** (success criterion 2):
   - Clicking turns the page background to `#04232E` and a panel to black, and the button says "Light mode" and keeps the focus.
   - After a reload, it's still dark.
   - Going to Pipeline from the sidebar keeps it dark.
   - Switching back to light and reloading gives light.
3. **Keyboard only:** Tab reaches the button straight after the section links. Space switches the mode and Enter switches it back.
4. **Dark from the first frame:** with `dark` stored and the app's script blocked, the page is already dark. This proves the inline script works without React.
5. **Nothing is lost:** text typed into the activity form on a deal page is still there after a switch, and the address hasn't changed.
6. **Charts, dialogs and messages follow, at once:** in dark mode, without a reload:
   - the revenue line is the lighter Sea Green
   - the Negotiation column heading is Lifted Midnight
   - an open dialog is the raised surface
   - the "Deal saved" message is Lifted Midnight

   Switching back brings back the light values.
7. **An odd stored value** (`purple`) gives light mode.
8. **On every page:** the button shows on all nine screens. At 1024 × 720 it's in view without scrolling.

`e2e/accessibility.spec.ts` (changed)

- Every existing case, on all nine screens and every form, dialog and picker, runs in light mode and in dark mode (success criterion 3). Dark mode is set by storing the choice before the page loads.
- New cases, in both modes: a message after saving, and a chart tooltip shown with the keyboard.

The other end-to-end suites still run in light mode and don't change. They show the class changes broke nothing a salesperson does.

### Other checks

- **Light mode unchanged:** the baseline comparison shows no differences after Phase 1, after Phase 2 and at the end.
- **`npm run check` passes** (success criterion 1).
- **Screenshots:** the dashboard and pipeline in both modes, in `docs/changes/dark-mode/` (success criterion 4).
- **By eye:** every screen and dialog in both modes, at 1440 × 900 and 1024 wide, with the console open.

| Intent constraint | What proves it |
| ----------------- | -------------- |
| Light is the default, and the choice is remembered | `mode.test.ts`; `mode.spec.ts` 1, 2 and 7 |
| Light mode looks exactly as it does today | Baseline comparison; `contrast.test.ts` (light values unchanged) |
| Colours stay in one place | `contrast.test.ts` (no colours outside `index.css`, no `dark:`) |
| Dark text meets the contrast rules | `contrast.test.ts`; axe in dark mode on every screen and dialog |
| Charts, dialogs and messages follow the mode | `mode.spec.ts` 6; the new axe cases |
| No new dependencies | `package.json` and `pyproject.toml` unchanged |
