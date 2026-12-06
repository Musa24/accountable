# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section. The toggle sits at the bottom of the sidebar, under the section links, as an icon and a label ("Dark mode" or "Light mode"). Page headers stay as they are.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Dark mode follows the brand skill: a `#04232E` page background, black panels and cards, and Sea Mist text.
- Sea Green, Marigold, Coral, Cerulean and Raspberry fills keep their exact brand values in dark mode.
- Midnight fills (the Negotiation stage, the Open pipeline tile and the current-section pill) get a lighter teal in dark mode, so they stand out from the dark page.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. axe's WCAG 2.2 AA checks run on every screen and dialog in dark mode too, as they already do in light mode.
4. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
