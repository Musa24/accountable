# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it looks and how it's built. It follows the brand skill (`.claude/skills/brand/SKILL.md`) and `docs/TECH_STACK.md`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials well, and feels sharp, modern and professional.

It has five sections (Dashboard, Organizations, Contacts, Deals and Pipeline) and four kinds of record (organizations, contacts, deals and activities). It comes with sample data, so every screen looks alive the first time it starts.

## 1. Scope

One salesperson at a small business that sells software and services to other companies uses it every day, on their own laptop or desktop, in Chrome. Nobody else can reach it, and no other systems are involved.

What it promises:

- It runs locally. After a one-time setup command, one command starts it, on Mac, Linux and Windows, with no internet connection. Node.js and uv must be installed first (section 9).
- Every change is kept: it's still there after a browser refresh and after a restart.
- One command resets the data to the sample data.
- It stays quick with a few thousand records of each kind (section 7.6).
- It's tested in Google Chrome. Current versions of Edge, Safari and Firefox should work, but aren't tested.
- Everything can be done with the keyboard alone, and every form field has a label (section 6).

Not in the product yet: sign-in, user accounts or several people sharing the same data; a record of who did what; use from other computers; following the computer's own light or dark setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## 2. Records

Every record also keeps when it was added and last changed.

### 2.1 Organization

A company we do business with. An organization has many contacts and many deals.

| Field    | Rules |
| -------- | ----- |
| Name     | Required. Up to 200 characters. |
| Website  | Optional. `https://` is added if it's left off. Shown as a link that opens in a new tab if it starts with `http://` or `https://`, and as plain text otherwise. |
| Industry | Optional. Free text, with suggestions from industries already in use. |
| Notes    | Optional. Several lines. |

### 2.2 Contact

A person we deal with. A lead is a contact with the Lead status, so there's no separate list of leads.

| Field        | Rules |
| ------------ | ----- |
| Name         | Required. One field for the full name. |
| Email        | Optional. Must look like an email address. Shown as a `mailto:` link. |
| Phone        | Optional. Free text. Shown as a `tel:` link. |
| Job title    | Optional. |
| Organization | Optional, so a new lead can be added before we know their company. |
| Status       | Lead, Qualified or Customer. Required. A new contact starts as Lead. Only the salesperson changes it. |

### 2.3 Deal

A potential sale.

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

Something that happened, or needs to happen, with a contact or deal.

| Field          | Rules |
| -------------- | ----- |
| Type           | Note, Call or Email. The app also writes Stage change entries (section 3.4). |
| Relates to     | One contact or one deal, set by where it's logged. It can't be moved to another record. |
| Description    | Required. Several lines. |
| When           | Date and time it happened. Required. Now by default. It can be in the future, such as a planned call. |
| Follow-up date | Optional. |
| Done           | Only for activities with a follow-up date. Off by default. |

## 3. Rules

### 3.1 Stages and probability

| Stage       | Open or closed | Usual probability | Colour (sections 5.1 and 5.7) |
| ----------- | -------------- | ----------------- | -------------------- |
| New         | Open           | 10%               | Cerulean |
| Qualified   | Open           | 25%               | Marigold |
| Proposal    | Open           | 50%               | Coral |
| Negotiation | Open           | 75%               | Midnight |
| Won         | Closed         | 100%              | Sea Green |
| Lost        | Closed         | 0%                | Midnight grey |

- When a deal's stage changes on the board or from the "Change stage" menu, its probability becomes the new stage's usual probability.
- In the deal form, choosing another stage fills in that stage's probability. The salesperson can change it before saving, and what the form shows is what's saved.
- A new deal takes its stage's usual probability unless the form gives another.
- A probability set by hand on an open deal is kept until the stage next changes.
- Won is always 100% and Lost always 0%. The probability field is read-only for them, and the backend ignores any other value sent.
- **Expected revenue** of an open deal is its value times its probability, rounded to the dollar. Closed deals have none.
- **Expected revenue totals**, for a pipeline column, the board or the dashboard, add up value times probability over the deals and round to the dollar once at the end. So a total can differ by a dollar from the sum of the rounded figures on its cards.

### 3.2 Close dates and late deals

- When a deal moves to Won or Lost on the board or from the "Change stage" menu, its close date becomes today. In the deal form, choosing Won or Lost fills in today's date, and the salesperson can change it before saving.
- A closed deal's close date can still be edited.
- Moving a deal from Won or Lost back to an open stage keeps its close date, so it shows as late until the salesperson sets a new one.
- **Late:** an open deal with a close date before today. It shows the word "Late" in a Raspberry badge and how many days late it is ("12 days late") in the Deals table, on its pipeline card and on its page. Closed deals are never late.

### 3.3 Today

"Today" is the date on the computer Accountable runs on. The backend works out what's late, overdue, due soon and "this month", so every screen agrees.

### 3.4 Stage-change entries and furthest stage

- Every time a deal's stage changes, by any route, the app adds a Stage change entry to the deal: "Moved from Proposal to Negotiation", timed at the moment of the change.
- Adding a deal isn't a stage change and adds nothing. Nor does reordering cards within a column.
- Stage-change entries can't be edited or deleted by hand, so the history stays true. They go when their deal is deleted.
- Each deal stores the furthest stage it has reached, in the order New, Qualified, Proposal, Negotiation, Won. Lost isn't in that order, so a lost deal keeps the furthest open stage it reached. A deal added at Proposal has reached Proposal, and one added as Lost has reached New. The furthest stage never goes down, so a deal reopened after Won still counts as having reached every stage. The funnel uses this (section 4.3).

### 3.5 Timelines

- **Deal timeline:** activities logged on the deal, and its stage-change entries.
- **Contact timeline:** activities logged on the contact, and everything in the timelines of deals where they're the main contact now. Entries from a deal name the deal, as a link. It's worked out when it's shown, so when a deal's main contact changes, the deal's entries move to the new main contact, and deleting a contact never deletes anything logged on a deal.
- Newest first, by "When". The first 30 entries load, and a "Show older" button loads 30 more.
- Each entry shows its type, description, when, and, if it has one, its follow-up date with a Done checkbox that saves straight away. An overdue follow-up says so in Raspberry ("4 days overdue").
- Notes, calls and emails have Edit and Delete buttons. Stage-change entries don't.

### 3.6 Follow-ups

- A follow-up is an activity with a follow-up date that isn't done.
- **Overdue:** follow-up date before today. **Due soon:** today or within the next 7 days.
- The dashboard lists every overdue and due-soon follow-up, overdue first, then by date.
- Ticking Done, on the dashboard or in a timeline, takes it off the dashboard. It can be unticked in the timeline.

### 3.7 Linked records

- A deal must have an organization. Its main contact, if any, must be at that organization; the backend refuses a deal that breaks this.
- In the deal form, the main contact picker lists only contacts at the chosen organization. Changing the organization clears a main contact who isn't there.
- Changing a contact's organization clears them as main contact on deals with their old organization. The contact form warns first, for example "Ana Ruiz is the main contact on 2 deals with Northwind Logistics. Those deals will have no main contact."

### 3.8 Deleting

Deleting always asks first, in a dialog that names the record and says what happens to linked records, with numbers. Parts with a count of zero are left out. Cancel has the focus. The delete button is Raspberry.

| Deleting a   | Also deletes | Stays | Example message |
| ------------ | ------------ | ----- | --------------- |
| Organization | Its contacts and deals, and all their activities | Nothing linked | "Delete Northwind Logistics? This also deletes 4 contacts, 3 deals and 27 activities. You can't undo this." |
| Contact      | Activities logged on the contact | Deals where they're the main contact, with no main contact | "Delete Ana Ruiz? This also deletes 6 activities. 2 deals stay, with no main contact. You can't undo this." |
| Deal         | Its activities and stage-change entries | Its organization and contact | "Delete Annual subscription, 40 seats? This also deletes 5 activities. You can't undo this." |
| Activity     | Nothing | Everything else | "Delete this call? You can't undo this." |

The counts of activities include stage-change entries, since they go too. After deleting a record from its own page, the app goes back to that record's table.

## 4. Screens

Designed for a 1440 × 900 window. Everything works from 1280 × 720, and down to 1024 pixels wide. At 1024 the pipeline board scrolls sideways inside itself, and the Contacts and Deals tables scroll sideways inside their panels; the page itself never scrolls sideways.

### 4.1 Layout and navigation

- A sidebar on the left with the Accountable wordmark and links to Dashboard, Organizations, Contacts, Deals and Pipeline, each with an icon and its name. The sidebar sits on the page background, with no panel behind it. The current section is a solid Midnight pill (Lifted Midnight in dark mode) with white text and a Sea Green icon, not a line on one edge.
- **Light and dark mode:** a button at the foot of the sidebar, below the section links, switches between them. It names the mode it switches to: a moon icon and "Dark mode" in light mode, a sun icon and "Light mode" in dark mode. It looks like a sidebar link that isn't the current one, and comes after the section links in the tab order. The switch happens at once, with no reload, so nothing on the page is lost, and the focus stays on the button. Section 5.7 has the rest.
- Each page has a header with its title and its main action, such as "Add deal".
- Every page has its own address, so refresh, the back button and bookmarks work: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Anything else, including a record that doesn't exist, shows a "Page not found" page with a link to the dashboard.
- Tables keep their search, sort, page and filter in the address, so a refresh shows the same rows. The smaller tables on a record's page do too, with a prefix to keep them apart, such as `contacts_q` and `deals_page`.

### 4.2 Tables

The Organizations, Contacts and Deals tables, and the smaller tables on record pages, share this behaviour:

- **Search box** above the table. It matches any part of the fields listed for that table, ignoring case, accented letters included ("örebro" finds "Örebro"), and updates as you type (after a short pause). A new search goes back to page 1.
- **Sorting:** click a column heading to sort by it, and click again to reverse. An arrow shows the column and direction. Default: name, A to Z.
- **Pages:** 25 rows a page, with 50 and 100 to choose from. The pager shows "1–25 of 312", Previous, Next and page numbers.
- **Add:** the page header's Add button opens an empty form.
- **Each row:** the name links to the record's page. The row ends with Edit and Delete buttons, labelled for the record, such as "Edit Northwind Logistics".
- **No results:** "No deals match 'acme'", with a button to clear the search.
- Searching, sorting and paging are done by the database, so they stay quick with thousands of records.

### 4.3 Dashboard

The landing page, titled "Dashboard", with today's date. It answers "how are sales going?" at a glance. It shows:

| Part | What it shows |
| ---- | ------------- |
| Revenue won this month | Total value of deals won with a close date this calendar month, with last month's total beside it. |
| Deals won this month | How many, with last month's number. |
| Open pipeline | Total value of open deals, with how many there are and how many are late. "3 late" links to the Deals table showing late deals. |
| Expected revenue | Total expected revenue of open deals. |
| Revenue won by month (line chart) | Value won in each of the last 12 calendar months, this month included, by close date. This month's stretch of the line is dashed and marked "so far". |
| Deals won and lost by month (bar chart) | Number won and number lost in each of the same 12 months: won as bars above a centre line, lost as bars below it, so good and bad months are easy to compare. |
| Pipeline by stage | One bar split into the open stages, each part in its stage colour and sized by value. Below it, a key that gives each stage's total value, number of deals and expected revenue. |
| Sales funnel | For New, Qualified, Proposal, Negotiation and Won: the number and total value of deals added in the last 12 months that reached at least that stage, with the share of value that got from one stage to the next. Its heading also shows the share of the value added that was won ("41% of the value added was won"). |
| Follow-ups | Every overdue and due-soon follow-up (section 3.6). Each shows the description, the contact or deal it's on (as a link), and when it's due ("4 days overdue", "Today", "Tomorrow", "Thu, Dec 10"). Overdue ones are marked in Raspberry. Each has a Done checkbox. The list scrolls once it's taller than the panels beside it. |
| Recent activity | The 10 newest timeline entries across every record, not counting ones planned for later, with the record each is on and how long ago ("2 hours ago"). |

- **The funnel counts** a deal towards New to Negotiation if its furthest stage (section 3.4) is at least that stage, so a deal lost at Proposal counts towards New, Qualified and Proposal. The Won row counts deals that are Won now. "Added in the last 12 months" means added on or after this date a year ago (February 29 becomes February 28).
- Charts show a month's exact figures on hover, or when you Tab to the chart and use the arrow keys. Each has a short text summary for screen readers.
- Marking a follow-up done, winning a deal or logging an activity shows on the dashboard straight away when you come back to it.
- **Arrangement**, from mockup C (section 5.6). Columns refer to a 12-column grid.
  - First row: the sales funnel (8 columns) beside the four figures, stacked as tiles (4 columns).
  - Second row: revenue won by month (7 columns) and deals won and lost by month (5 columns).
  - Third row: pipeline by stage, follow-ups and recent activity, 4 columns each.
  - Below 1180 wide the panels stack, with follow-ups and recent activity side by side.
- **Funnel:** one row per stage. On the left, the stage name and number of deals. In the middle, a bar in the stage colour, centred so the rows form a funnel shape. On the right, the value and the share of the stage before.
- **Figure tiles:**
  - Revenue won this month: solid Sea Green with Midnight text.
  - Deals won this month: a Sea Green tint.
  - Open pipeline: solid Midnight (Lifted Midnight in dark mode) with white text, and a Raspberry "3 late" pill.
  - Expected revenue: the panel colour, white in light mode and black in dark mode.

  Each tile has its label on the left and its figure on the right.

### 4.4 Organizations

- **Table columns:** Name, Industry, Website, Contacts (how many), Open deals (how many), Open pipeline (value). All sortable.
- **Search fields:** name, industry, website.
- **Organization page:** name, industry, website and notes; its open pipeline, expected revenue and value won to date. Then its contacts and its deals, each as a small table with its own "Add contact" or "Add deal" button, which fills in this organization. The deals table leaves out the Organization column. Edit and Delete in the page header. Below 1180 wide the panels stack.

### 4.5 Contacts

- **Table columns:** Name, Organization, Job title, Email, Phone, Status. All sortable.
- **Search fields:** name, email, phone, job title, organization name.
- **Status filter:** All, Lead, Qualified, Customer, with the number in each, above the table. The numbers follow the search box but not the status filter, so each says how many rows that filter would show.
- **Contact page:** name, status, job title, organization (as a link, or "No organization"), email and phone. Then the deals where they're the main contact, as a small table without the Organization and Main contact columns, and their timeline with the activity form (section 4.8). If they have an organization, an "Add deal" button opens the deal form with their organization and them as main contact. Edit and Delete in the page header. Below 1320 wide the panels stack.

### 4.6 Deals

- **Table columns:** Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date (with the Late badge). All sortable.
- **Search fields:** name, organization name, main contact name.
- **Stage filter:** All stages, Open, Late, then each stage.
- **Deal page:** name, stage, value, probability, expected revenue, close date (with the Late badge), organization and main contact as links. A row of the six stages shows where the deal is, and a "Change stage" menu moves it. Then its timeline with the activity form. Edit and Delete in the page header. Below 1180 wide the panels stack.

### 4.7 Pipeline

- **Columns:** New, Qualified, Proposal, Negotiation, Won, Lost, left to right. Each column's header is a solid block of its stage colour (the badge colours in section 5.5), showing the stage name, how many deals, total value and, for open columns, expected revenue. The count sits in a pill: a lighter wash behind Midnight text and a darker one behind white text, so it reads at least as well as the heading (4.5:1 or more). Won and Lost say "Closed in the last 90 days" in its place. There's no background behind the rest of the column; the cards sit on the page.
- **Board header:** total value, expected revenue and number of the open deals.
- **Won and Lost columns** show deals closed in the last 90 days, and end with "See all won deals" or "See all lost deals", which opens the Deals table with that filter. Over time most deals end up won or lost, and thousands of cards would be slow to draw and no use to scroll through. The four open columns show every deal. Each column's totals cover the deals it shows.
- **Cards:** deal name (up to two lines), organization, value, close date, and the Late badge if late. Clicking a card opens the deal's page. Cards are the panel colour (white in light mode, black in dark mode), rounded and outline-free, with no shadow. A card being dragged has a shadow, and in dark mode the raised surface (section 5.7), so it stands out from the black cards under it.
- **Dragging:** drag a card to any place in any column. It stays exactly where it's dropped, after a refresh too. Dropping in another column changes the stage, with all the rules in section 3. The card and every total update at once, and the change saves in the background. Quick moves save one after another, in the order they were made. If saving fails, the board goes back and a message says "Couldn't move Annual subscription, 40 seats. It's back where it was."
- **Keyboard:** Tab to a card, Space to pick it up, arrow keys to move it within and between columns, Space to drop, Escape to cancel. Enter opens the deal. A short hint above the board says how.
- **Adding:** each column has an "Add deal" button. The form opens with that stage, and the new card goes to the top of the column.
- **Other routes:** a deal whose stage changes in the deal form or the "Change stage" menu goes to the top of its new column.
- Each column scrolls on its own, and the board header stays in view. All six columns fit from 1280 wide; below that the board scrolls sideways.

### 4.8 Forms and dialogs

- Add and edit forms open in a dialog over the current page, with the focus on the first field. Saving closes it, updates the page and shows a short message, such as "Deal saved".
- An edit form waits for a fresh copy of the record before it shows, so it never saves values that have changed since the page loaded, such as a stage changed on the board. If the record can't be loaded, the form says so and offers only Cancel.
- Every field has a visible label. Optional fields say "(optional)".
- Organization and contact pickers are searchable lists, so they work with thousands of records.
- Errors show under the field, in plain words ("Enter a name"), and the first one gets the focus.
- Closing a form with unsaved changes asks "Discard your changes?"
- **Activity form**, at the top of each timeline: Note, Call or Email; description; when (now by default); follow-up date (optional). "Log activity" saves it. While "When" is left alone it keeps up with the clock, and saving uses the moment of saving. Editing an activity uses the same fields, plus Done.

### 4.9 Loading, empty and error states

- While loading, panels show grey placeholder shapes, not spinners.
- Empty states say what's missing and offer the next step: "No contacts yet" with "Add contact". Empty charts say "No deals won in the last 12 months", "No deals won or lost in the last 12 months" or "No open deals".
- If the backend can't be reached: "Accountable's server isn't responding. Check that `npm run dev` is still running." with a Try again button.
- No errors or warnings in the browser's console in normal use.

## 5. Visual design

The brand skill comes first, and this section follows it. Accountable has a light mode, the default, and a dark mode. Sections 5.1 and 5.2 give light mode's colours and surfaces, and section 5.7 says what changes in dark mode. Everything else applies to both.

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

Sea Green (1.9:1), Marigold (1.6:1) and Coral (2.4:1) on white are too light for text or thin chart lines, and white text on Cerulean (4.0:1) or Raspberry (3.6:1) falls short of WCAG AA for normal-size text. So the brand colours are fills with Midnight text, and each darker shade reaches 4.5:1 on white and on the page background. Also:

- **Muted text** (secondary labels, table headings): `#456C79`, 5.2:1 on the page background.
- **Lost in charts:** `#77939D`, a grey made from Midnight that reaches 3:1 on white.
- **Soft tints** for badges and highlights: each brand colour mixed with 82% white, with Midnight text (over 9:1).

### 5.2 Surfaces and shapes

- Page background `#F0F4F5`. Panels and cards white, rounded, no outline and no shadow. Corner sizes: 20px for panels, 18px for figure tiles, 16px for pipeline column headings, 14px for pipeline cards, 10px for inputs.
- The sidebar and the pipeline columns sit on the page background, with no panel behind them.
- No border on one edge of any panel, card, row or menu item. No ruled line across the top of the page. Table rows are separated by spacing and a hover tint, not lines.
- Flat colour. Gradients only where they add something, such as a light fill under the revenue line, and never on buttons or panels.
- Colours, including the charts' and the shadows on menus, pickers and a dragged card, are defined once, as CSS variables in one file, each with its light value and, where it differs, its dark value. Components use the variables by role, such as panel, text or muted text, and never check the mode themselves, so nothing outside that file changes with it.

### 5.3 Type

- **Instrument Sans** for headings and body. Base size 14px for tables and forms, 15px for longer text. Page titles 28px bold, panel titles 16px semibold, the funnel's title 20px.
- **Instrument Serif** for at most one accent line per screen. It's bundled, but no screen uses it yet.
- **JetBrains Mono** for numbers: money, counts, percentages and dates in tables, tiles and charts, with figures lined up in columns. Large figures in the dashboard tiles use it at 28 to 32px.
- The fonts come from npm (the Fontsource packages) and ship with the app, so nothing loads from the internet.

### 5.4 Numbers, dates and words

- Money always shows its currency: "$12,500". Tiles and chart axes may shorten it, "$1.2M" or "$450K", with the full amount on hover. Money headings say "(USD)".
- Percentages: "75%".
- Dates: "Dec 5, 2026". Times: "2:30 PM". Recent times: "2 hours ago", "Yesterday".
- Labels are short and plain: "Add deal", "Log activity", "Late", "Due soon". No exclamation marks, no jargon.

### 5.5 Components

- **Buttons:** fully rounded pills, like the sidebar's current section. Primary in Sea Green with Midnight text; secondary in a Midnight tint with Midnight text; destructive in dark Raspberry with white text. Icon buttons are 32px square with a label for screen readers and a tooltip.
- **Badges:** small rounded pills. Stage badges use the stage colour (dark shade and white text for New, Sea Mist and Midnight text for Lost). Status badges: Lead Cerulean, Qualified Marigold, Customer Sea Green.
- **Stage colours** follow meaning rather than the brand's order of colours, so Raspberry stays for things that need attention: late deals, overdue follow-ups and deleting. The same colours run from the funnel to the pipeline's column headings, so each stage looks the same everywhere.
- **Focus ring:** 2px Cerulean outline, 2px away from the element, on everything you can tab to.
- **Icons:** one outline icon set (Lucide), 16 or 20px.
- **Charts:** brand colours in the order the stages use them. Gridlines faint, axis text muted, values labelled where they fit.

### 5.6 Mockups

The dashboard and the pipeline follow mockup C, Stage colours: `docs/mockups/c-stages.html`, with its screenshots `c-stages-dashboard.png` and `c-stages-pipeline.png`, at 1440 × 900. The stage colours carry the design: a large funnel leads the dashboard beside bold figure tiles, and the pipeline's column headings are solid stage colours. Sections 4.1, 4.3, 4.7, 5.2 and 5.5 describe its layout.

`docs/mockups/` also holds A, Midnight (`a-midnight.html`) and B, Compact (`b-compact.html`), two directions that weren't chosen. The mockups share their sample figures (`shared.js`) and fonts (`fonts/`).

The mockups are light mode only. Dark mode keeps the same layout, with the colours in section 5.7.

### 5.7 Dark mode

Dark mode follows the brand skill's dark surfaces: a deep teal page, black panels and Sea Mist text.

- **Switching:** the button at the foot of the sidebar (section 4.1). The choice is kept in the browser, so it survives a refresh and a restart, and `npm run seed` doesn't change it. A page opened in dark mode is dark from the first frame, with no flash of light mode.
- **Everything follows the mode:** every page, panel, table, form, dialog, menu, picker, tooltip, chart, message and loading placeholder, and the parts Chrome draws itself, such as scrollbars and the date pickers.

| Part | Light mode | Dark mode |
| ---- | ---------- | --------- |
| Page background | `#F0F4F5` | `#04232E` |
| Panels, cards, white figure tiles and inputs | White | Black `#000000` |
| Raised surfaces: dialogs, menus, pickers and a card being dragged | White, with a shadow on menus, pickers and a dragged card | `#0C3644` |
| Text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Muted text | `#456C79` | `#93ADB5` |
| Midnight fills | Midnight `#073B4C` | Lifted Midnight `#2B6466` |
| Text, links and thin chart lines in a brand colour | The darker shades (section 5.1) | The lighter shades (below) |
| Soft tints | Each brand colour mixed with 82% white | Each brand colour mixed with 75% of the page background |

- **Raised surfaces:** a shadow barely shows on black, so dialogs, menus, pickers and a card being dragged sit on a lighter surface instead, which keeps them apart from the black panels and cards behind them.
- **Lifted Midnight** replaces every solid Midnight block: the Negotiation stage (funnel, pipeline-by-stage bar, column heading and badge), the Open pipeline tile, the current section in the sidebar and the wordmark's mark, the current page in the pager, the chosen status filter, the confirm button in "Discard your changes?", stage-change icons in timelines, tooltips (the charts' too), messages and the "Skip to content" link. White text on it reaches 6.7:1 and Sea Mist 4.6:1. It's greener than New's dark Cerulean, so the two stages still look different, and it reaches 3.1:1 against black, enough for a chart bar.
- **Fills that stay the same:** Sea Green, Marigold, Coral, Cerulean and Raspberry fills keep their brand values, and so do Sea Mist fills and the darker shades used as fills with white text (New and Lead badges, Late and overdue badges, delete buttons). Text on Sea Green, Marigold, Coral and Sea Mist fills stays Midnight, since Sea Mist text on them wouldn't be readable.
- **Lighter shades** for text, links and thin chart lines: each brand colour mixed with 35% white, as the brand skill asks.

  | Name      | Lighter shade | Used for |
  | --------- | ------------- | -------- |
  | Sea Green | `#5DE4C1`     | Text, the revenue line |
  | Marigold  | `#FFD786`     | Text |
  | Coral     | `#FAB49F`     | Text |
  | Cerulean  | `#64B3CD`     | Links |
  | Raspberry | `#F587A1`     | Error text and overdue text |

- **Soft tints**, such as `#05504A` for Sea Green, carry Sea Mist text at over 6:1. Secondary buttons use a Midnight tint lighter than the raised surface, so they still show in a dialog. The status filter's options take the same tint on hover, `#15424F`, so their muted counts reach 4.6:1. Hover tints, quiet fills, placeholder shapes, gridlines and the charts' centre line are a little lighter than the surface they sit on, where in light mode they're a little darker.
- **Charts:** the same stage fills, with Lifted Midnight for Negotiation and `#77939D` for Lost (6.4:1 on black). The revenue line uses the lighter Sea Green, with the same light fill under it.
- **Focus ring:** Cerulean in both modes: 5.3:1 on black, 4.1:1 on the page and 3.3:1 on raised surfaces.
- **Contrast:** the same rules as light mode. Every text colour reaches 4.5:1 on every surface it's used on, raised surfaces and tints included, and chart marks and the focus ring reach 3:1. Sea Mist text is 11.2:1 on the page, 14.4:1 on black and 8.9:1 on raised surfaces; muted text 6.9:1, 8.9:1 and 5.5:1; the lighter shades at least 6.9:1 on the page and 5.4:1 on raised surfaces.

## 6. Keyboard and accessibility

- Everything can be done with the keyboard alone, in a sensible tab order, with the focus ring always visible. A "Skip to content" link comes first.
- Table headings are buttons that sort, and say which way they're sorted to screen readers.
- Dialogs take the focus, keep it inside, close with Escape, and give it back to the button that opened them. After deleting a table row, whose Delete button has gone, the focus goes to the table, or to the search box if that was the last row.
- In a timeline, "Show older" moves the focus to the first of the older entries, and after a delete the focus goes to the list. On the dashboard, ticking a follow-up Done moves the focus to the next one.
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
- The backend holds every rule in section 3, and the frontend never works out stage, probability, close date or delete effects on its own. The pipeline updates the screen before the save comes back, using the same sums as the backend, then takes the backend's answer. The frontend gets today, a new deal's close date and the stage table from `GET /api/meta`.
- After any change, the frontend marks every query stale, so nothing shows old figures. There are no live updates; with one user, refetching is enough.
- Each request runs in one transaction, committed before the answer is sent, so a refetch straight after a save sees it. Transactions that may write start with `BEGIN IMMEDIATE`, so two saves at once, or a save during a reset, wait their turn rather than fail. That and the foreign-keys `PRAGMA` are the only SQL text in the app; SQLAlchemy Core has nothing for either.
- When the database file doesn't exist, the backend creates it and fills it with the sample data, in one transaction, so a first start stopped part way seeds again next time. Start-up also adds any index an older database lacks.
- SQLite's foreign-key checks are turned on for every connection, and the deletes in section 3.8 cascade through them.
- Search compares text through Python's `casefold`, registered on each connection, because SQLite's `lower()` only handles A to Z.
- The API has no route that wipes data. The tests reset their own database with the seed command.
- Light or dark mode belongs to the browser, not the data: the frontend keeps it in the browser's local storage, and the backend knows nothing of it. A short script in `index.html` sets the mode before the page first draws, and the stylesheet is linked there rather than loaded by the app, so dark mode never flashes light. Light mode is used when nothing is stored, or when what's stored isn't a mode.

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

JSON under `/api`. Lists accept `q`, `sort`, `order`, `page`, `page_size` and their filters, and return `{ items, total, page, page_size }`. A page past the end is just empty.

Errors:

- **422** `{"errors": {"name": "Enter a name"}}`: invalid input, with a plain message for each field.
- **404** `{"error": "Deal not found"}`: a missing record, or an id in the address that can't name one, such as `abc` or a number too big for SQLite. Such an id in a body or a filter gets a 422.
- **409** `{"error": "..."}`: a refused action, such as changing or deleting a stage-change entry.

A `POST` or `PATCH` that sends a probability or close date keeps it (apart from Won at 100% and Lost at 0%). Missing ones are filled in by section 3: the stage's usual probability on a stage change, today on a move to Won or Lost, and 30 days from today on a new deal.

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
| `GET`, `PATCH`, `DELETE /api/deals/{id}` | Read, change, delete. A stage change in a `PATCH` applies section 3 and puts the deal at the top of its new column. |
| `GET /api/deals/{id}/delete-preview` | Counts. |
| `GET /api/deals/{id}/timeline` | Timeline, as for contacts. |
| `POST /api/deals/{id}/move` | Body `{ stage, before_deal_id }`: put the deal just above that deal in that column, or at the bottom if `before_deal_id` is left out. A `before_deal_id` that isn't in that column gets a 422. Applies section 3 if the stage changed. |
| `GET /api/pipeline` | Every column with its cards and totals, and the board's totals (section 4.7). |
| `POST /api/activities` | Log an activity on a contact or deal. |
| `PATCH`, `DELETE /api/activities/{id}` | Change or delete. Refused for stage-change entries. |
| `GET /api/dashboard` | Every figure in section 4.3 in one answer. |
| `GET /api/meta` | `{ today, default_close_date, stages: [{ key, label, open, probability }] }`: today's date, a new deal's close date (30 days from today), and the stage table, so the frontend keeps no copy of the rules. |

### 7.5 Libraries

Popular, well-supported libraries, as `docs/TECH_STACK.md` asks.

| Job | Library |
| --- | ------- |
| Routes | React Router |
| Fetching, caching, quick updates | TanStack Query |
| Tables (sorting, paging with the server) | TanStack Table |
| Charts | Recharts, for the line and bar charts. The funnel and the pipeline-by-stage bar are plain HTML and CSS, since they're bars with labels. |
| Pipeline drag and drop, with keyboard | dnd-kit |
| Dialogs, menus, popovers, tooltips | Radix UI |
| Searchable pickers | cmdk |
| Forms and checks | React Hook Form with Zod |
| Dates | date-fns |
| Icons | Lucide |
| Fonts | Fontsource |
| Styling | Tailwind CSS, with every colour as a CSS variable that has a light and a dark value (section 5.2). Dark mode needs no library of its own. |
| Backend | FastAPI, SQLAlchemy Core, Pydantic, Uvicorn |
| Running both servers, and every test suite, from one command | concurrently |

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
- Dates are set from the day the data is loaded, so the app always looks current after a reset. The same command on the same day always gives the same records.

## 9. Commands and setup

| Command | Does |
| ------- | ---- |
| `npm run setup` | Once, after cloning: installs the JavaScript and Python packages. |
| `npm run dev` | Starts the backend and the frontend together, and opens Accountable in the browser. Ctrl+C stops both. |
| `npm run seed` | Resets the data to the sample data. |
| `npm run seed -- --large` | Resets to the sample data, then adds records up to the numbers in section 7.6, to check speed. |
| `npm test` | Runs pytest, then the type check and Vitest, then Playwright, all three even when one fails, and fails if any test fails. A table at the end gives each one's exit code. |
| `npm run check` | Runs every check: Prettier, ESLint, ruff format, ruff check, tsc, ty, gitleaks, then the three test suites with at least 80% unit test coverage. All run even when one fails; it fails if any fails, and a table at the end gives each one's exit code. |
| `npm run check:quick` | The same checks without Playwright. |
| `npm run format` | Fixes the formatting of the frontend, `e2e/` and the backend (Prettier and ruff format). |

`docs/STATUS.md` explains how to install Node.js, uv and gitleaks on Mac, Linux and Windows, then these commands. `README.md` is the course's own guide, not the app's.

## 10. Testing

- **Backend (pytest):** every rule in section 3: probabilities, close dates, late, stage-change entries, furthest stage, timelines, follow-up windows, linked-record checks, delete cascades and their counts. Also search, sorting and paging, every dashboard figure, moves on the board, two saves at once, and the sample data.
- **Frontend (Vitest):** formatting money and dates, form checks, table state in the address, board totals and keyboard moves, how timeline entries read, dashboard figures, the forms and dialogs, and the mode button.
- **End to end (Playwright, installed Chrome):** every section and action a salesperson uses, including dragging a card and refreshing, moving a card and adding, editing and deleting with the keyboard alone, switching to dark mode and back with the choice kept after a reload, axe's WCAG 2.2 AA checks on every screen and dialog in light and in dark mode, every screen at 1024 wide, and no console errors on any screen. A separate `speed` project checks section 7.6 on the large data set.
- The tests use their own database (`data/e2e.db` and temporary files) and ports (8100 and 5180), so they never touch your data or a running app.
- **Coverage:** pytest and Vitest each fail below 80% unit test coverage: pytest counts lines and branches in `backend/`, Vitest counts statements, branches, functions and lines in `frontend/src`.
- **Code checks (`npm run check`):** Prettier and ESLint (typescript-eslint, React Hooks and jsx-a11y recommended rules) for the frontend and `e2e/`; ruff format and ruff check for the backend; at most 15 cyclomatic complexity per function (ESLint's `complexity`, ruff's C901); tsc and ty; gitleaks over the files and the git history.
- **CI (`.github/workflows/ci.yml`):** on every push to any branch, GitHub Actions runs gitleaks first, then `npm run check` with the Google Chrome on its Ubuntu runner. When the checks fail, the run keeps the Playwright report to download. It uses no secrets.
- Passing tests isn't enough on its own: a change is also used end to end in Chrome, the way a salesperson would, with each screen checked by eye, in both modes, and the console open.
