import { expect, test } from './fixtures'

const SECTIONS = [
  { link: 'Organizations', path: '/organizations', heading: 'Organizations', shows: 'Bluefin Health' },
  { link: 'Contacts', path: '/contacts', heading: 'Contacts', shows: 'Ana Ruiz' },
  { link: 'Deals', path: '/deals', heading: 'Deals', shows: 'Analytics add-on' },
  { link: 'Pipeline', path: '/pipeline', heading: 'Pipeline', shows: 'Pilot program' },
  { link: 'Dashboard', path: '/', heading: 'Dashboard', shows: 'Sales funnel' },
]

test('/ opens the dashboard', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  await expect(page).toHaveTitle('Dashboard · Accountable')
})

test('each sidebar link opens its section and is marked current', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Sections' })
  for (const section of SECTIONS) {
    await nav.getByRole('link', { name: section.link }).click()
    await expect(page).toHaveURL(section.path)
    await expect(page.getByRole('heading', { level: 1, name: section.heading })).toBeVisible()
    await expect(nav.getByRole('link', { name: section.link })).toHaveAttribute('aria-current', 'page')
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1)
    if (section.shows)
      await expect(page.getByRole('main').getByText(section.shows, { exact: true }).first()).toBeVisible()
  }
})

test('at 1024 wide no screen scrolls sideways; the pipeline board scrolls inside itself (spec 5)', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  const pageWidth = () => page.evaluate(() => document.documentElement.scrollWidth)
  for (const section of SECTIONS) {
    await page.goto(section.path)
    await expect(page.getByRole('main').getByText(section.shows, { exact: true }).first()).toBeVisible()
    expect(await pageWidth(), section.link).toBe(1024)
  }
  // The board is wider than its space, so it scrolls on its own.
  await page.goto('/pipeline')
  const board = page.getByRole('region', { name: 'New' }).locator('xpath=..')
  await expect(board.getByRole('region', { name: 'Lost' })).toBeAttached()
  expect(await board.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
})

test('refresh and the back button keep you on the same page and rows', async ({ page }) => {
  await page.goto('/contacts')
  await page
    .getByRole('group', { name: 'Status' })
    .getByRole('button', { name: /^Customer / })
    .click()
  await page.getByRole('columnheader', { name: 'Organization' }).getByRole('button').click()
  await expect(page.getByRole('columnheader', { name: 'Organization' })).toHaveAttribute('aria-sort', 'ascending')
  const contacts = page.getByRole('table', { name: 'Contacts' })
  await expect(contacts).not.toHaveAttribute('aria-busy', 'true')
  const firstRow = contacts.locator('tbody tr').first()
  await expect(firstRow.getByText('Customer', { exact: true })).toBeVisible()
  const first = await firstRow.getByRole('link').first().innerText()

  await page.reload()
  await expect(page).toHaveURL(/status=customer/)
  await expect(page.getByRole('columnheader', { name: 'Organization' })).toHaveAttribute('aria-sort', 'ascending')
  await expect(firstRow.getByRole('link').first()).toHaveText(first)

  await firstRow.getByRole('link').first().click()
  await expect(page.getByRole('heading', { level: 1, name: first })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/status=customer/)
  await expect(firstRow.getByRole('link').first()).toHaveText(first)

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Status' }).getByRole('button', { name: /^Customer / })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('an unknown address shows Page not found with a link to the dashboard', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await page.getByRole('link', { name: 'Go to the dashboard' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
})

test.describe('when the server is down', () => {
  test.use({ allowConsole: [/Failed to load resource/] })

  test('the server message and Try again show, and Try again recovers', async ({ page }) => {
    // Only the API: Vite also serves the app's own modules from /src/api/. A RegExp, not a function,
    // so Playwright matches it in the browser instead of stopping every module request to ask this process.
    const isApi = /^https?:\/\/[^/]+\/api\//
    await page.route(isApi, (route) => route.abort())
    await page.goto('/')
    await expect(page.getByText("Accountable's server isn't responding.")).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('npm run dev')).toBeVisible()
    await page.unroute(isApi)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
    await expect(page.getByText("Accountable's server isn't responding.")).toBeHidden()
  })
})

test('the first Tab reaches Skip to content', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
})
