# Status

No code yet, so there's nothing to run.

## Done

- **Plan:** `docs/intent.md` updated after the interview. It now covers what deleting does to linked records, which links are required, stage probabilities, close dates on won and lost deals, which timelines an activity shows in, the follow-up window, sample data, scale, setup, browsers and keyboard use.
- **Design, spec:** `docs/spec.md` written: rules, screens, visual design from the brand skill, architecture, API, sample data, commands and testing. All 8 concerns at its top are agreed.
- **Design, mockups:** three mockups of the dashboard and pipeline in `docs/mockups/`, each an HTML file with a screenshot of each screen beside it. They share the same sample figures (`shared.js`) and bundled fonts (`fonts/`), so they work offline.
  - A, Midnight (`a-midnight.html`): a Midnight sidebar, roomy white panels and large figures.
  - B, Compact (`b-compact.html`): a white sidebar and denser panels; the whole dashboard fits on one screen.
  - C, Stage colours (`c-stages.html`): a large sales funnel leads the dashboard, with bold figure tiles and solid stage-colour headings on the pipeline.

- **Design, chosen mockup:** C, Stage colours. `docs/spec.md` records the choice and what C brings in section 5.6, and sections 4.1, 4.3, 4.7, 5.2 and 5.5 now describe its layout, sidebar, pipeline headings, corners and buttons.

- **Build, plan:** `docs/plan.md` written: the files that change, nine phases of work (skeleton, backend rules, sample data, frontend foundation, tables and forms, pipeline, timelines, dashboard, finishing), the risks with what we do about each, the gaps in the spec and what the plan decides for them, and the proof (pytest, Vitest and Playwright tests, a walkthrough by hand, and which tests prove each success criterion).

## Next

- **Build:** question `docs/plan.md`, then implement it phase by phase, starting with phase 0.
