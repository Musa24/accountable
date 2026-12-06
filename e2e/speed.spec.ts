/**
 * Speed with thousands of records (spec 7.6). This is the `speed` project, which runs after the
 * others: it loads the large data set into the test database first and puts the sample data back
 * after.
 *
 * Times are taken in the page: from the click or key press to the frame where the rows or cards
 * are on screen. A search is timed from when it runs, after its 300 ms pause for typing. Each
 * screen is reached through the sidebar from "Page not found", which loads no data, so the time
 * is for fetching and drawing the data, not for the dev server sending the app's code.
 */

import { execFileSync } from 'node:child_process'
import path from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

test.describe.configure({ mode: 'serial' })

function seed(large: boolean) {
  execFileSync('uv', ['run', 'python', '-m', 'backend.seed', ...(large ? ['--large'] : [])], {
    cwd: path.dirname(test.info().config.configFile!),
    env: { ...process.env, ACCOUNTABLE_DB: 'data/e2e.db' },
    stdio: 'pipe',
  })
}

test.beforeAll(() => seed(true))
test.afterAll(() => seed(false))

type Arg = Record<string, string>
type Check = (arg: Arg) => boolean

/**
 * Milliseconds from the first pointer or key press during `act` (or, with `started`, from the
 * frame where that turns true) to the frame where `ready` is true. Infinity after 10 seconds.
 * The checks run in the page, so they can only use what's passed in `arg`.
 */
async function timed(page: Page, act: () => Promise<unknown>, ready: Check, arg: Arg = {}, started?: Check) {
  await page.evaluate(
    ({ readySource, startedSource, arg }) => {
      const ready = new Function('arg', `return (${readySource})(arg)`) as (a: typeof arg) => boolean
      const started = startedSource
        ? (new Function('arg', `return (${startedSource})(arg)`) as (a: typeof arg) => boolean)
        : null
      const timing = new Promise<number>((resolve) => {
        const installed = performance.now()
        let start: number | null = null
        const mark = () => {
          if (start === null && !started) start = performance.now()
        }
        document.addEventListener('pointerdown', mark, true)
        document.addEventListener('keydown', mark, true)
        const tick = () => {
          const now = performance.now()
          if (start === null && started?.(arg)) start = now
          if (start !== null && ready(arg)) resolve(now - start)
          else if (now - installed > 10_000) resolve(Number.POSITIVE_INFINITY)
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      ;(window as unknown as { timing: Promise<number> }).timing = timing
    },
    { readySource: ready.toString(), startedSource: started?.toString() ?? '', arg },
  )
  await act()
  return page.evaluate(() => (window as unknown as { timing: Promise<number> }).timing)
}

// Checks that run in the page.
const rowsShown: Check = ({ prefix }) => {
  const table = document.querySelector('main table')
  return (
    !!table &&
    table.getAttribute('aria-busy') !== 'true' &&
    table.querySelectorAll(`tbody tr a[href^="${prefix}"]`).length >= 25
  )
}
const pageShown: Check = ({ prefix, range }) => {
  const table = document.querySelector('main table')
  const rows = table?.querySelectorAll(`tbody tr a[href^="${prefix}"]`).length ?? 0
  return (
    !!table &&
    table.getAttribute('aria-busy') !== 'true' &&
    rows >= 25 &&
    !!document.querySelector('main')?.textContent?.includes(range)
  )
}
const sortShown: Check = ({ prefix, heading }) => {
  const table = document.querySelector('main table')
  const th = [...(table?.querySelectorAll('th') ?? [])].find((cell) => cell.textContent?.trim() === heading)
  const rows = table?.querySelectorAll(`tbody tr a[href^="${prefix}"]`).length ?? 0
  return th?.getAttribute('aria-sort') === 'ascending' && table?.getAttribute('aria-busy') !== 'true' && rows >= 25
}
const searchRan: Check = ({ term }) => new URL(location.href).searchParams.get('q') === term
const searchShown: Check = ({ prefix, term }) => {
  const table = document.querySelector('main table')
  const rows = [...(table?.querySelectorAll('tbody tr') ?? [])]
  return (
    table?.getAttribute('aria-busy') !== 'true' &&
    rows.length > 0 &&
    rows.every(
      (row) =>
        !!row.querySelector(`a[href^="${prefix}"]`) && row.textContent!.toLowerCase().includes(term.toLowerCase()),
    )
  )
}

const TABLES = [
  { link: 'Organizations', prefix: '/organizations/', heading: 'Open pipeline (USD)' },
  { link: 'Contacts', prefix: '/contacts/', heading: 'Organization' },
  { link: 'Deals', prefix: '/deals/', heading: 'Value (USD)' },
]

const LIMIT = { table: 300, screen: 1000, drop: 500 }

function sidebar(page: Page, link: string) {
  return page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: link })
}

for (const t of TABLES) {
  test(`${t.link}: the first page, the next page, a sort and a search each show in under ${LIMIT.table} ms`, async ({
    page,
  }) => {
    await page.goto('/no-such-page')
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()

    const table = page.getByRole('table', { name: t.link, exact: true })
    const times: Record<string, number> = {}
    times.first = await timed(page, () => sidebar(page, t.link).click(), rowsShown, { prefix: t.prefix })
    await expect(table.locator('tbody tr')).toHaveCount(25)

    const pager = page.getByRole('navigation', { name: `${t.link} pages` })
    times.next = await timed(page, () => pager.getByRole('button', { name: 'Next' }).click(), pageShown, {
      prefix: t.prefix,
      range: '26–50 of',
    })

    const heading = table.getByRole('columnheader', { name: t.heading, exact: true })
    times.sort = await timed(page, () => heading.getByRole('button').click(), sortShown, {
      prefix: t.prefix,
      heading: t.heading,
    })

    // The first word of a name on this page: it matches some rows but not all.
    const name = await table.locator(`tbody tr a[href^="${t.prefix}"]`).nth(9).innerText()
    const term = name.split(/[\s,]+/)[0]
    const box = page.getByRole('searchbox', { name: `Search ${t.link.toLowerCase()}` })
    times.search = await timed(page, () => box.fill(term), searchShown, { prefix: t.prefix, term }, searchRan)

    console.log(
      `${t.link} (ms): ${JSON.stringify(Object.fromEntries(Object.entries(times).map(([k, v]) => [k, Math.round(v)])))}`,
    )
    for (const [what, ms] of Object.entries(times)) expect(ms, `${t.link}, ${what}`).toBeLessThan(LIMIT.table)
  })
}

test(`the pipeline shows its cards in under ${LIMIT.screen} ms, and a moved card settles without waiting for the save`, async ({
  page,
}) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  const shown = await timed(
    page,
    () => sidebar(page, 'Pipeline').click(),
    () => document.querySelectorAll('[aria-roledescription="movable deal"]').length > 0,
  )
  const cards = await page.locator('[aria-roledescription="movable deal"]').count()
  console.log(`Pipeline: ${cards} cards in ${Math.round(shown)} ms`)
  expect(shown).toBeLessThan(LIMIT.screen)

  // Hold the save, move a card from New to Qualified with the keyboard, and drop it.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })
  const card = page.getByRole('list', { name: 'New deals' }).locator('[aria-roledescription="movable deal"]').first()
  const id = (await card.getAttribute('data-deal-id'))!
  await card.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  const header = page.getByRole('region', { name: 'Qualified' }).locator('header')
  const before = (await header.textContent())!

  // Settled: the card is in Qualified, the column's figures have changed, and the move has ended.
  const settled = await timed(
    page,
    () => page.keyboard.press('Space'),
    ({ id, before }) => {
      const heading = [...document.querySelectorAll('section h2')].find((h) => h.textContent === 'Qualified')
      const text = heading?.closest('section')?.querySelector('header')?.textContent
      return (
        !!document.querySelector(`ol[aria-label="Qualified deals"] [data-deal-id="${id}"]`) &&
        text !== before &&
        !document.querySelector('[aria-pressed="true"][aria-roledescription="movable deal"]')
      )
    },
    { id, before },
  )
  console.log(`Pipeline: a moved card settled in ${Math.round(settled)} ms, with its save held`)
  // The save never answers, so settling at all shows the card doesn't wait for it. The time is a
  // guard against getting slower: on the large board (about 560 cards) dnd-kit re-renders every
  // card a few times per drop, which takes about 300 ms in dev mode on a busy laptop and about
  // 70 ms in a production build.
  expect(settled).toBeLessThan(LIMIT.drop)

  const saved = page.waitForResponse((response) => /\/api\/deals\/\d+\/move$/.test(response.url()))
  release()
  expect((await saved).ok()).toBe(true)
})

test(`the dashboard shows in under ${LIMIT.screen} ms`, async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  const shown = await timed(
    page,
    () => sidebar(page, 'Dashboard').click(),
    () =>
      document.querySelectorAll('main svg.recharts-surface').length === 2 && !!document.querySelector('#funnel-title'),
  )
  console.log(`Dashboard: ${Math.round(shown)} ms`)
  expect(shown).toBeLessThan(LIMIT.screen)
})
