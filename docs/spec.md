# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that `docs/plan.md` can be built from. It follows the brand skill (`.claude/skills/brand/SKILL.md`) and `docs/TECH_STACK.md`. It doesn't repeat the intent's reasons; it says what the app does.

Status: the concerns below are agreed, and mockup C is chosen (section 5.6).

## Concerns

Each concern was answered by agreeing with its recommendation, and the rest of this spec follows the answer.

1. **A few thousand deals won't fit on one board.** Over time most deals end up Won or Lost, so those two columns would hold thousands of cards. That's slow to draw and no use to scroll through.
   *Agreed:* the Won and Lost columns show deals closed in the last 90 days, with a link to the rest in the Deals table. The four open columns show every deal. Each column's totals cover the deals it shows.

2. **Deal activities on a contact's timeline when the main contact changes.** An activity logged on a deal shows on its main contact's timeline. If the deal's main contact changes later, the old activities could stay with the old person or move to the new one.
   *Agreed:* a contact's timeline is worked out when it's shown, from the deals where they're the main contact now. The old activities move with the deal to the new main contact. This keeps the delete rules simple: deleting a contact never deletes anything logged on a deal.

3. **A contact who moves to another organization.** A deal's main contact must be at the deal's organization. If a contact's organization changes, they may still be the main contact on deals with their old organization.
   *Agreed:* the contact form warns, for example "Ana Ruiz is the main contact on 2 deals with Northwind Logistics. Those deals will have no main contact." Saving clears the main contact on those deals, as deleting the contact would.

4. **Some brand colours are hard to read as small text.** Against WCAG AA (4.5:1 for normal text, 3:1 for large text and graphics):
   - Sea Green (1.9:1), Marigold (1.6:1) and Coral (2.4:1) on white are too light for text, as the brand says, and too light for thin chart lines.
   - The brand's white text on Cerulean (4.0:1) and on Raspberry (3.6:1) falls short for normal-size text.

   *Agreed:* use the brand colours as they are for fills with Midnight text (buttons, badges, chart bars). Use a darker shade of each for text, thin lines, and fills that carry white text (section 5.1). Charts also show their figures as text, so nothing depends on telling colours apart.

5. **Six stages, five brand colours.** The brand orders its colours Sea Green, Marigold, Coral, Cerulean, Raspberry, and gives pipeline stages as the example. In that order New would be green, and Won or Lost would get Raspberry, which the brand keeps for alerts.
   *Agreed:* colour the stages by meaning: New Cerulean, Qualified Marigold, Proposal Coral, Negotiation Midnight, Won Sea Green, Lost a grey made from Midnight. Raspberry stays for things that need attention: late deals, overdue follow-ups and deleting.

6. **What "how much value reaches each stage" means in the funnel.** It could mean the value sitting in each stage now, or the value of deals that got at least that far.
   *Agreed:* the value of deals that got at least that far, which is what a funnel usually shows. Each deal remembers the furthest stage it reached, so a deal lost at Proposal counts towards New, Qualified and Proposal. The funnel covers deals added in the last 12 months.

7. **Stage-change entries can't be edited or deleted.** The intent says activities can be edited and deleted, but stage-change entries are written by the app.
   *Agreed:* they can't be edited or deleted by hand, so the history stays true. They go when their deal is deleted.

8. **Fonts without an internet connection.** The brand's fonts come from Google Fonts, but the app must work offline.
   *Agreed:* install the same fonts from npm (the Fontsource packages), so they ship with the app and nothing loads from the internet.

## 1. Scope

In the MVP: the five sections, four kinds of record, sample data, and the commands described in `docs/intent.md`.

Not in the MVP: everything under "Not in the MVP" and "Open questions" in `docs/intent.md`. That includes sign-in, several users, dark mode, phone layouts, imports and exports, and use from other computers.

One salesperson uses it on their own laptop or desktop, every day, in Chrome. Nobody else can reach it.

## 2. Records

Every record also keeps when it was added and last changed.

### 2.1 Organization

| Field    | Rules |
| -------- | ----- |
| Name     | Required. Up to 200 characters. |
| Website  | Optional. Shown as a link that opens in a new tab. `https://` is added if it's left off. |
| Industry | Optional. Free text, with suggestions from industries already in use. |
| Notes    | Optional. Several lines. |

### 2.2 Contact

| Field        | Rules |
| ------------ | ----- |
| Name         | Required. One field for the full name. |
| Email        | Optional. Must look like an email address. Shown as a `mailto:` link. |
| Phone        | Optional. Free text. Shown as a `tel:` link. |
| Job title    | Optional. |
| Organization | Optional. |
| Status       | Lead, Qualified or Customer. Required. A new contact starts as Lead. Only the salesperson changes it. |

### 2.3 Deal

| Field                | Rules |
| -------------------- | ----- |
| Name                 | Required. For example "Annual subscription, 40 seats". |
| Organization         | Required. |
| Main contact         | Optional. Must be a contact at the deal's organization. |
| Stage                | Required. New by default, or the column's stage when added on the board. |
| Value (USD)          | Required. Whole US dollars, 0 or more. |
| Probability of close | Whole percent, 0 to 100. Filled in from the stage (section 3.1). |
| Close date           | Required. The expected close date while the deal is open, and the actual one once it's won or lost. 30 days from today by default. |

A deal also stores its place in its pipeline column and the furthest stage it has reached (section 3.4). Neither is shown in a form.

### 2.4 Activity

| Field          | Rules |
| -------------- | ----- |
| Type           | Note, Call or Email. The app also writes Stage change entries (section 3.4). |
| Relates to     | One contact or one deal, set by where it's logged. It can't be moved to another record. |
| Description    | Required. Several lines. |
| When           | Date and time it happened. Required. Now by default. |
| Follow-up date | Optional. |
| Done           | Only for activities with a follow-up date. Off by default. |

## 3. Rules

### 3.1 Stages and probability

| Stage       | Open or closed | Usual probability | Colour (section 5.2) |
| ----------- | -------------- | ----------------- | -------------------- |
| New         | Open           | 10%               | Cerulean |
| Qualified   | Open           | 25%               | Marigold |
| Proposal    | Open           | 50%               | Coral |
| Negotiation | Open           | 75%               | Midnight |
| Won         | Closed         | 100%              | Sea Green |
| Lost        | Closed         | 0%                | Midnight grey |

- When a deal's stage changes, by any route, its probability becomes the new stage's usual probability.
- A probability set by hand on an open deal is kept until the stage next changes.
- In the deal form, choosing another stage fills in that stage's probability. The salesperson can change it before saving, and what the form shows is what's saved.
- Won is always 100% and Lost always 0%. The probability field is read-only for them.
- **Expected revenue** of an open deal is its value times its probability. Closed deals have none.

### 3.2 Close dates and late deals

- When a deal moves to Won or Lost, by any route, its close date becomes today. In the deal form, choosing Won or Lost fills in today's date, and the salesperson can change it before saving.
- A closed deal's close date can still be edited.
- Moving a deal from Won or Lost back to an open stage keeps its close date.
- **Late:** an open deal with a close date before today. It shows the word "Late" in a Raspberry badge and how many days late it is ("12 days late") in the Deals table, on its pipeline card and on its page. Closed deals are never late.

### 3.3 Today

"Today" is the date on the computer Accountable runs on. The backend works out what's late, overdue, due soon and "this month", so every screen agrees.

### 3.4 Stage-change entries and furthest stage

- Every time a deal's stage changes, by any route, the app adds a Stage change entry to the deal: "Moved from Proposal to Negotiation", timed at the moment of the change.
- Reordering cards within a column isn't a stage change and adds nothing.
- Stage-change entries can't be edited or deleted (concern 7).
- Each deal stores the furthest stage it has reached, in the order New, Qualified, Proposal, Negotiation, Won. Lost isn't in that order, so a lost deal keeps the furthest open stage it reached. A deal added at Proposal has reached Proposal. The funnel uses this (concern 6).

### 3.5 Timelines

- **Deal timeline:** activities logged on the deal, and its stage-change entries.
- **Contact timeline:** activities logged on the contact, and everything in the timelines of deals where they're the main contact now (concern 2). Entries from a deal name the deal, as a link.
- Newest first, by "When". The first 30 entries load, and a "Show older" button loads 30 more.
- Each entry shows its type, description, when, and, if it has one, its follow-up date with a Done checkbox.
- Notes, calls and emails have Edit and Delete buttons. Stage-change entries don't.

### 3.6 Follow-ups

- A follow-up is an activity with a follow-up date that isn't done.
- **Overdue:** follow-up date before today. **Due soon:** today or within the next 7 days.
- The dashboard lists overdue follow-ups and those due soon, overdue first, then by date.
- Ticking Done, on the dashboard or in a timeline, takes it off the dashboard. It can be unticked in the timeline.

### 3.7 Linked records

- A deal must have an organization. Its main contact, if any, must be at that organization; the backend refuses a deal that breaks this.
- In the deal form, the main contact picker lists only contacts at the chosen organization. Changing the organization clears a main contact who isn't there.
- Changing a contact's organization clears them as main contact on deals with their old organization, after a warning in the form (concern 3).

### 3.8 Deleting

Deleting always asks first, in a dialog that names the record and says what happens to linked records, with numbers. Parts with a count of zero are left out. Cancel has the focus. The delete button is Raspberry.

| Deleting a   | Also deletes | Stays | Example message |
| ------------ | ------------ | ----- | --------------- |
| Organization | Its contacts and deals, and all their activities | Nothing linked | "Delete Northwind Logistics? This also deletes 4 contacts, 3 deals and 27 activities. You can't undo this." |
| Contact      | Activities logged on the contact | Deals where they're the main contact, with no main contact | "Delete Ana Ruiz? This also deletes 6 activities. 2 deals stay, with no main contact. You can't undo this." |
| Deal         | Its activities and stage-change entries | Its organization and contact | "Delete Annual subscription, 40 seats? This also deletes 5 activities. You can't undo this." |
| Activity     | Nothing | Everything else | "Delete this call? You can't undo this." |

After deleting a record from its own page, the app goes back to that record's table.

## 4. Screens

Designed for a 1440 × 900 window. Everything works from 1280 × 720, and down to 1024 pixels wide with the pipeline scrolling sideways.

### 4.1 Layout and navigation

- A sidebar on the left with the Accountable wordmark and links to Dashboard, Organizations, Contacts, Deals and Pipeline, each with an icon and its name. The sidebar sits on the page background, with no panel behind it. The current section is a solid Midnight pill with white text and a Sea Green icon, not a line on one edge.
- Each page has a header with its title and its main action, such as "Add deal".
- Every page has its own address, so refresh, the back button and bookmarks work: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Anything else shows a "Page not found" page with a link to the dashboard.
- Tables keep their search, sort, page and filter in the address, so a refresh shows the same rows.

### 4.2 Tables

The Organizations, Contacts and Deals tables, and the smaller tables on record pages, share this behaviour:

- **Search box** above the table. It matches any part of the fields listed for that table, ignoring case, and updates as you type (after a short pause). A new search goes back to page 1.
- **Sorting:** click a column heading to sort by it, and click again to reverse. An arrow shows the column and direction. Default: name, A to Z.
- **Pages:** 25 rows a page, with 50 and 100 to choose from. The pager shows "1–25 of 312", Previous, Next and page numbers.
- **Add:** the page header's Add button opens an empty form.
- **Each row:** the name links to the record's page. The row ends with Edit and Delete buttons, labelled for the record, such as "Edit Northwind Logistics".
- **No results:** "No deals match 'acme'", with a button to clear the search.
- Searching, sorting and paging are done by the database, so they stay quick with thousands of records.

### 4.3 Dashboard

The landing page, titled "Dashboard", with today's date. It shows:

| Part | What it shows |
| ---- | ------------- |
| Revenue won this month | Total value of deals won with a close date this calendar month, with last month's total beside it. |
| Deals won this month | How many, with last month's number. |
| Open pipeline | Total value of open deals, with how many there are and how many are late. "3 late" links to the Deals table showing late deals. |
| Expected revenue | Total expected revenue of open deals. |
| Revenue won by month (line chart) | Value won in each of the last 12 calendar months, this month included, by close date. |
| Deals won and lost by month (bar chart) | Number won and number lost in each of the same 12 months: won as bars above a centre line, lost as bars below it. |
| Pipeline by stage | One bar split into the open stages, each part in its stage colour and sized by value. Below it, a key that gives each stage's total value, number of deals and expected revenue. |
| Sales funnel | For New, Qualified, Proposal, Negotiation and Won: the number and total value of deals added in the last 12 months that reached at least that stage, with the share of value that got from one stage to the next. Its heading also shows the share of the value added that was won ("41% of the value added was won"). |
| Follow-ups | Overdue and due-soon follow-ups (section 3.6). Each shows the description, the contact or deal it's on (as a link), and when it's due ("4 days overdue", "Today", "Tomorrow", "Thu, Dec 10"). Overdue ones are marked in Raspberry. Each has a Done checkbox. |
| Recent activity | The 10 newest timeline entries across every record, not counting future ones, with the record each is on and how long ago ("2 hours ago"). |

- Charts show exact figures on hover and on keyboard focus, and each has a short text summary for screen readers.
- Marking a follow-up done, winning a deal or logging an activity shows on the dashboard straight away when you come back to it.
- **Arrangement**, from mockup C. Columns refer to a 12-column grid.
  - First row: the sales funnel (8 columns) beside the four figures, stacked as tiles (4 columns).
  - Second row: revenue won by month (7 columns) and deals won and lost by month (5 columns).
  - Third row: pipeline by stage, follow-ups and recent activity, 4 columns each.
- **Funnel:** one row per stage. On the left, the stage name and number of deals. In the middle, a bar in the stage colour, centred so the rows form a funnel shape. On the right, the value and the share of the stage before.
- **Figure tiles:**
  - Revenue won this month: solid Sea Green with Midnight text.
  - Deals won this month: a Sea Green tint.
  - Open pipeline: solid Midnight with white text, and a Raspberry "3 late" pill.
  - Expected revenue: white.

  Each tile has its label on the left and its figure on the right.

### 4.4 Organizations

- **Table columns:** Name, Industry, Website, Contacts (how many), Open deals (how many), Open pipeline (value). All sortable.
- **Search fields:** name, industry, website.
- **Organization page:** name, industry, website and notes; its open pipeline, expected revenue and value won to date. Then its contacts and its deals, each as a small table with its own "Add contact" or "Add deal" button, which fills in this organization. Edit and Delete in the page header.

### 4.5 Contacts

- **Table columns:** Name, Organization, Job title, Email, Phone, Status. All sortable.
- **Search fields:** name, email, phone, job title, organization name.
- **Status filter:** All, Lead, Qualified, Customer, with the number in each, above the table.
- **Contact page:** name, status, job title, organization (as a link, or "No organization"), email and phone. Then the deals where they're the main contact, and their timeline with the activity form (section 4.8). Edit and Delete in the page header.

### 4.6 Deals

- **Table columns:** Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date (with the Late badge). All sortable.
- **Search fields:** name, organization name, main contact name.
- **Stage filter:** All stages, Open, Late, then each stage.
- **Deal page:** name, stage, value, probability, expected revenue, close date (with the Late badge), organization and main contact as links. A row of the six stages shows where the deal is, and a "Change stage" menu moves it. Then its timeline with the activity form. Edit and Delete in the page header.

### 4.7 Pipeline

- **Columns:** New, Qualified, Proposal, Negotiation, Won, Lost, left to right. Each column's header is a solid block of its stage colour (the badge colours in section 5.5), showing the stage name, how many deals, total value and, for open columns, expected revenue. There's no background behind the rest of the column; the cards sit on the page.
- **Board header:** total value, expected revenue and number of the open deals.
- **Won and Lost columns** show deals closed in the last 90 days, and end with "See all won deals" or "See all lost deals", which opens the Deals table with that filter (concern 1).
- **Cards:** deal name (up to two lines), organization, value, close date, and the Late badge if late. Clicking a card opens the deal's page. Cards are white, rounded and outline-free, with no shadow.
- **Dragging:** drag a card to any place in any column. It stays exactly where it's dropped, after a refresh too. Dropping in another column changes the stage, with all the rules in section 3. The card and every total update at once, and the change saves in the background. If saving fails, the card goes back and a message says so.
- **Keyboard:** Tab to a card, Space to pick it up, arrow keys to move it within and between columns, Space to drop, Escape to cancel. Enter opens the deal. A short hint above the board says how.
- **Adding:** each column has an "Add deal" button. The form opens with that stage, and the new card goes to the top of the column.
- Each column scrolls on its own, and the board header stays in view.

### 4.8 Forms and dialogs

- Add and edit forms open in a dialog over the current page. Saving closes it, updates the page and shows a short message, such as "Deal saved".
- Every field has a visible label. Optional fields say "(optional)".
- Organization and contact pickers are searchable lists, so they work with thousands of records.
- Errors show under the field, in plain words ("Enter a name"), and the first one gets the focus.
- Closing a form with unsaved changes asks "Discard your changes?"
- **Activity form**, at the top of each timeline: Note, Call or Email; description; when (now by default); follow-up date (optional). "Log activity" saves it. Editing an activity uses the same fields, plus Done.

### 4.9 Loading, empty and error states

- While loading, panels show grey placeholder shapes, not spinners.
- Empty states say what's missing and offer the next step: "No contacts yet" with "Add contact". Empty charts say "No deals won in the last 12 months".
- If the backend can't be reached: "Accountable's server isn't responding. Check that `npm run dev` is still running." with a Try again button.
- No errors or warnings in the browser's console in normal use.

## 5. Visual design

The brand skill comes first, and this section follows it. The three mockups explore different directions inside these rules.

### 5.1 Colours

| Name      | Brand colour | Use as it is | Darker shade | Use the darker shade for |
| --------- | ------------ | ------------ | ------------ | ------------------------ |
| Sea Green | `#06D6A0`    | Primary buttons, Won, Customer, chart fills, with Midnight text | `#047E5E` | Text, chart lines |
| Marigold  | `#FFC145`    | Qualified, chart fills, with Midnight text | `#8C6A26` | Text |
| Coral     | `#F78C6B`    | Proposal, chart fills, with Midnight text | `#A35C47` | Text |
| Cerulean  | `#118AB2`    | Focus ring, chart fills | `#0F789B` | Links, New and Lead badges with white text |
| Raspberry | `#EF476F`    | Small alert marks, chart fills | `#C63B5C` | Late and overdue badges, delete buttons and error text, with white text |
| Midnight  | `#073B4C`    | Text, Negotiation | | |
| Sea Mist  | `#CDD8DB`    | Lost badge background, with Midnight text | | |

Every darker shade reaches 4.5:1 on white and on the page background. Also:

- **Muted text** (secondary labels, table headings): `#456C79`, 5.2:1 on the page background.
- **Lost in charts:** `#77939D`, a grey made from Midnight that reaches 3:1 on white.
- **Soft tints** for badges and highlights: each brand colour mixed with 82% white, with Midnight text (over 9:1).

### 5.2 Surfaces and shapes

- Page background `#F0F4F5`. Panels and cards white, rounded, no outline and no shadow. Corner sizes: 20px for panels, 18px for figure tiles, 16px for pipeline column headings, 14px for pipeline cards, 10px for inputs.
- The sidebar and the pipeline columns sit on the page background, with no panel behind them.
- No border on one edge of any panel, card, row or menu item. No ruled line across the top of the page. Table rows are separated by spacing and a hover tint, not lines.
- Flat colour. Gradients only where they add something, such as a light fill under the revenue line, and never on buttons or panels.
- Colours are defined once as CSS variables, so dark mode can be added later.

### 5.3 Type

- **Instrument Sans** for headings and body. Base size 14px for tables and forms, 15px for longer text. Page titles 28px bold, panel titles 16px semibold, the funnel's title 20px.
- **Instrument Serif** for at most one accent line per screen, such as a one-line summary on the dashboard.
- **JetBrains Mono** for numbers: money, counts, percentages and dates in tables, tiles and charts, with figures lined up in columns. Large figures in the dashboard tiles use it at 28 to 32px.
- Fonts are bundled with the app from npm (concern 8).

### 5.4 Numbers, dates and words

- Money always shows its currency: "$12,500". Tiles and chart axes may shorten it, "$1.2M" or "$450K", with the full amount on hover. Money headings say "(USD)".
- Percentages: "75%".
- Dates: "Dec 5, 2026". Times: "2:30 PM". Recent times: "2 hours ago", "Yesterday".
- Labels are short and plain: "Add deal", "Log activity", "Late", "Due soon". No exclamation marks, no jargon.

### 5.5 Components

- **Buttons:** fully rounded pills, like the sidebar's current section. Primary in Sea Green with Midnight text; secondary in a Midnight tint with Midnight text; destructive in dark Raspberry with white text. Icon buttons are 32px square with a label for screen readers and a tooltip.
- **Badges:** small rounded pills. Stage badges use the stage colour (dark shade and white text for New, Sea Mist and Midnight text for Lost). Status badges: Lead Cerulean, Qualified Marigold, Customer Sea Green.
- **Focus ring:** 2px Cerulean outline, 2px away from the element, on everything you can tab to.
- **Icons:** one outline icon set (Lucide), 16 or 20px.
- **Charts:** brand colours in the order the stages use them. Gridlines faint, axis text muted, values labelled where they fit.

### 5.6 Mockups

`docs/mockups/` holds three mockups of the dashboard and the pipeline, made at 1440 × 900. Each is an HTML file, with a screenshot of each screen beside it. They share the same sample figures (`shared.js`) and bundled fonts (`fonts/`).

- **A, Midnight** (`a-midnight.html`): a Midnight sidebar, roomy white panels and large figures.
- **B, Compact** (`b-compact.html`): a white sidebar and denser panels, so the whole dashboard fits on one screen.
- **C, Stage colours** (`c-stages.html`): the stage colours carry the design. A large funnel leads the dashboard, beside bold figure tiles, and the pipeline's column headings are solid stage colours.

**Chosen mockup: C, Stage colours.** The build follows `c-stages-dashboard.png` and `c-stages-pipeline.png`, as described in sections 4.1, 4.3, 4.7, 5.2 and 5.5.

What C does that the others don't:

- **Funnel first.** The funnel is the first thing on the dashboard, and the "41% of the value added was won" figure answers "how are sales going?" at a glance.
- **The stage colours do the work.** The same colours run from the funnel to the pipeline's column headings, so each stage is recognisable everywhere.
- **Bold figure tiles.** The tiles stand out without crowding the charts.
- **Won and lost together.** With won deals above the line and lost deals below, it's easy to compare good months and bad months.

## 6. Keyboard and accessibility

- Everything can be done with the keyboard alone, in a sensible tab order, with the focus ring always visible. A "Skip to content" link comes first.
- Table headings are buttons that sort, and say which way they're sorted to screen readers.
- Dialogs take the focus, keep it inside, close with Escape, and give it back to the button that opened them.
- Pickers and menus work with the arrow keys, Enter and Escape, and you can type to search.
- The pipeline's keyboard moves are in section 4.7. Screen readers hear where the card is: "Picked up Annual subscription, 40 seats. Proposal, position 3 of 7."
- Every form field has a visible label linked to it. Errors are linked to their field.
- Colour is never the only signal: late deals say "Late", overdue follow-ups say "overdue", and charts have text figures.
- `/` puts the cursor in the search box on table pages.

## 7. Architecture

### 7.1 Overview

```
Chrome  ->  React app (Vite, localhost:5173)
                |  /api/* is passed through to the backend
            FastAPI (127.0.0.1:8000)
                |  SQLAlchemy Core
            SQLite file: data/accountable.db
```

- Both servers listen on this computer only, because there's no sign-in.
- The backend holds every rule in section 3, and the frontend never works out stage, probability, close date or delete effects on its own. The pipeline updates the screen before the save comes back, then takes the backend's answer.
- When the database file doesn't exist, the backend creates it and fills it with the sample data.
- SQLite's foreign-key checks are turned on for every connection, and the deletes in section 3.8 cascade through them.

### 7.2 Where things go

```
package.json, package-lock.json    npm scripts and workspaces
pyproject.toml, uv.lock            Python packages
backend/                           FastAPI app, tables, rules, sample data
frontend/                          React app (npm workspace)
e2e/                               Playwright tests
data/                              the database (ignored by git)
```

### 7.3 Data

All tables have `id` (whole number), `created_at` and `updated_at`.

| Table | Columns |
| ----- | ------- |
| `organizations` | `name`, `website`, `industry`, `notes` |
| `contacts` | `name`, `email`, `phone`, `job_title`, `organization_id` (may be empty; deleting the organization deletes the contact), `status` |
| `deals` | `name`, `organization_id` (required; deleting the organization deletes the deal), `contact_id` (may be empty; deleting the contact empties it), `stage`, `value` (whole dollars), `probability` (whole percent), `close_date`, `position` (place in its column), `furthest_stage` |
| `activities` | `type` (note, call, email or stage_change), `contact_id` or `deal_id` (exactly one; deleting that record deletes the activity), `description`, `occurred_at`, `follow_up_date`, `done`, `from_stage` and `to_stage` (stage changes only) |

- Stage-change entries store their two stages, and the app writes the sentence when it shows them.
- `position` is a decimal number. A dropped card takes a number between its new neighbours, so a move changes one row. A column is renumbered only when two numbers get too close.
- Indexes on every `_id` column, on the columns tables sort by, on `(stage, position)`, on `close_date`, `follow_up_date` and `occurred_at`.

### 7.4 API

JSON under `/api`. Lists accept `q`, `sort`, `order`, `page`, `page_size` and their filters, and return `{ items, total, page, page_size }`. Invalid input gets a 422 with a message for each field; a missing record gets a 404.

| Method and path | Does |
| --------------- | ---- |
| `GET /api/organizations` | List. Includes contact count, open deal count and open pipeline. |
| `POST /api/organizations` | Add. |
| `GET`, `PATCH`, `DELETE /api/organizations/{id}` | Read with totals, change, delete. |
| `GET /api/organizations/{id}/delete-preview` | Counts of what deleting would remove. |
| `GET /api/industries` | Industries in use, for suggestions. |
| `GET /api/contacts` | List. Filters: `status`, `organization_id`. Includes counts by status. |
| `POST /api/contacts` | Add. |
| `GET`, `PATCH`, `DELETE /api/contacts/{id}` | Read, change, delete. A `PATCH` that changes the organization reports which deals lost their main contact. |
| `GET /api/contacts/{id}/delete-preview` | Counts. |
| `GET /api/contacts/{id}/timeline` | Timeline, newest first, with `offset` and `limit`. |
| `GET /api/deals` | List. Filters: `stage` (a stage, `open` or `late`), `organization_id`, `contact_id`. |
| `POST /api/deals` | Add. Applies section 3 and puts it at the top of its column. |
| `GET`, `PATCH`, `DELETE /api/deals/{id}` | Read, change, delete. A stage change in a `PATCH` applies section 3. |
| `GET /api/deals/{id}/delete-preview` | Counts. |
| `GET /api/deals/{id}/timeline` | Timeline, as for contacts. |
| `POST /api/deals/{id}/move` | Body `{ stage, before_deal_id }`: put the deal just above that deal in that column, or at the bottom if `before_deal_id` is left out. Applies section 3 if the stage changed. |
| `GET /api/pipeline` | Every column with its cards and totals, and the board's totals (section 4.7). |
| `POST /api/activities` | Log an activity on a contact or deal. |
| `PATCH`, `DELETE /api/activities/{id}` | Change or delete. Refused for stage-change entries. |
| `GET /api/dashboard` | Every figure in section 4.3 in one answer. |
| `GET /api/meta` | `{ today, default_close_date, stages: [{ key, label, open, probability }] }`: today's date, a new deal's close date (30 days from today), and the stage table, so the frontend keeps no copy of the rules. |

### 7.5 Libraries

Popular, well-supported libraries, as `docs/TECH_STACK.md` asks. The plan can swap one for an equally mature library if it says why.

| Job | Library |
| --- | ------- |
| Routes | React Router |
| Fetching, caching, quick updates | TanStack Query |
| Tables (sorting, paging with the server) | TanStack Table |
| Charts | Recharts |
| Pipeline drag and drop, with keyboard | dnd-kit |
| Dialogs, menus, popovers, tooltips | Radix UI |
| Searchable pickers | cmdk |
| Forms and checks | React Hook Form with Zod |
| Dates | date-fns |
| Icons | Lucide |
| Fonts | Fontsource |
| Styling | Tailwind CSS, with the brand colours as CSS variables |
| Backend | FastAPI, SQLAlchemy Core, Pydantic, Uvicorn |
| Running both servers from one command | concurrently |

### 7.6 Speed

With 3,000 organizations, 3,000 contacts, 3,000 deals and 20,000 activities on a recent laptop:

- A table page, search or sort shows its rows in under 300 ms.
- The pipeline loads in under 1 second, and a moved card settles at once.
- The dashboard loads in under 1 second.

`npm run seed -- --large` loads that much data to check this.

## 8. Sample data

- A small business that sells software subscriptions and implementation work to other companies. Deals from about $5,000 to $150,000, named like real ones: "Annual subscription, 40 seats", "Implementation and data migration", "Renewal 2027", "Training package".
- About 15 organizations in several industries, such as software, healthcare, manufacturing, retail, financial services, logistics and education.
- About 50 contacts at every status, a few with no organization.
- About 50 deals at every stage: deals won and lost over the past 12 months, spread so every chart has shape; open deals closing over the next few months; and 3 or 4 running late.
- Activities on most contacts and deals, stage-change entries that match each deal's history, follow-ups overdue, due soon, later and done, and furthest stages that match the history.
- Names are made up. Websites and email addresses end in `.example`, so none belongs to a real business.
- Dates are set from the day the data is loaded, so the app always looks current after a reset. The same command always gives the same records.

## 9. Commands and setup

| Command | Does |
| ------- | ---- |
| `npm run setup` | Once, after cloning: installs the JavaScript and Python packages. |
| `npm run dev` | Starts the backend and the frontend together, and opens Accountable in the browser. |
| `npm run seed` | Resets the data to the sample data. |
| `npm run seed -- --large` | Loads thousands of records, to check speed. |
| `npm test` | Runs every test and fails if any fails. |

`docs/STATUS.md` explains how to install Node.js and uv on Mac, Linux and Windows, then these commands. `README.md` stays as it is.

## 10. Testing

- **Backend (pytest):** every rule in section 3: probabilities, close dates, late, stage-change entries, furthest stage, timelines, follow-up windows, linked-record checks, delete cascades and their counts. Also search, sorting and paging, every dashboard figure, and moves on the board.
- **Frontend (Vitest):** formatting money and dates, form checks, board totals after a move, and how timeline entries read.
- **End to end (Playwright, installed Chrome):** each success criterion in `docs/intent.md` that a browser can check, including dragging a card and refreshing, moving a card with the keyboard alone, and no console errors on any screen.
- The tests use their own database and ports, so they never touch your data or a running app.

## 11. Success criteria and where they're met

| Criterion in `docs/intent.md` | Sections |
| ----------------------------- | -------- |
| 1. Setup, one command, sample data | 8, 9 |
| 2. Add, search, sort, page, edit, delete; reset | 3.8, 4.2, 4.4 to 4.6, 9 |
| 3. Status filter, linked records | 4.4 to 4.6 |
| 4. Pipeline moves, close dates, totals, late | 3.1, 3.2, 4.7 |
| 5. Timelines and follow-ups | 3.4 to 3.6, 4.8 |
| 6. Dashboard figures | 4.3 |
| 7. Look and feel | 5 |
| 8. Keyboard | 4.7, 6 |
| 9. Speed with thousands of records | 4.2, 7.3, 7.6 |
| 10. Used end to end in Chrome | 10 |
