/**
 * Light and dark mode (spec 4.1 and 5.7): the button at the foot of the sidebar, the choice kept
 * after a reload, dark from the first frame, and charts, dialogs and messages following at once.
 */

import type { Locator, Page } from '@playwright/test'
import { makeContact, makeDeal, makeOrganization, unique } from './api.ts'
import { expect, test } from './fixtures.ts'
import { toast } from './tables.ts'

const KEY = 'accountable-mode'

/** Computed colours, as Chrome reports them. */
const COLOURS = {
  lightPage: 'rgb(240, 244, 245)',
  darkPage: 'rgb(4, 35, 46)',
  white: 'rgb(255, 255, 255)',
  black: 'rgb(0, 0, 0)',
  midnight: 'rgb(7, 59, 76)',
  liftedMidnight: 'rgb(43, 100, 102)',
  raised: 'rgb(12, 54, 68)',
  greenDark: 'rgb(4, 126, 94)',
  greenLight: 'rgb(93, 228, 193)',
}

const html = (page: Page) => page.locator('html')
const button = (page: Page, name: 'Dark mode' | 'Light mode') => page.getByRole('button', { name, exact: true })
const sections = (page: Page) => page.getByRole('navigation', { name: 'Sections' })

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(html(page)).toHaveCSS('background-color', mode === 'dark' ? COLOURS.darkPage : COLOURS.lightPage)
  // What makes Chrome draw its own parts, such as scrollbars and date pickers, in the mode.
  await expect(html(page)).toHaveCSS('color-scheme', mode === 'dark' ? 'dark' : 'normal')
  await expect(button(page, mode === 'dark' ? 'Light mode' : 'Dark mode')).toBeVisible()
}

/** Stores a choice the way an earlier visit would have, then loads the page again. */
async function storeAndReload(page: Page, value: string) {
  await page.evaluate(([key, stored]) => localStorage.setItem(key, stored), [KEY, value])
  await page.reload()
}

async function switchTo(page: Page, mode: 'light' | 'dark') {
  await button(page, mode === 'dark' ? 'Dark mode' : 'Light mode').click()
  await expect(button(page, mode === 'dark' ? 'Light mode' : 'Dark mode')).toBeFocused()
}

test('starts light, with a button that offers dark mode', async ({ page }) => {
  await page.goto('/')
  await expectMode(page, 'light')
  await expect(html(page)).not.toHaveAttribute('data-mode')
  await expect(page.getByRole('region', { name: 'Sales funnel' })).toHaveCSS('background-color', COLOURS.white)
})

test('switches at once, keeps the focus, and is remembered after a reload and on other pages', async ({ page }) => {
  await page.goto('/')
  const funnel = page.getByRole('region', { name: 'Sales funnel' })
  await expect(funnel).toBeVisible()

  await switchTo(page, 'dark')
  await expectMode(page, 'dark')
  await expect(funnel).toHaveCSS('background-color', COLOURS.black)

  await page.reload()
  await expectMode(page, 'dark')
  await expect(funnel).toHaveCSS('background-color', COLOURS.black)

  await sections(page).getByRole('link', { name: 'Pipeline' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pipeline' })).toBeVisible()
  await expectMode(page, 'dark')

  await switchTo(page, 'light')
  await page.reload()
  await expectMode(page, 'light')
})

test('works from the keyboard: Tab reaches it straight after the section links, Space and Enter switch it', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Sales funnel' })).toBeVisible()
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim())
  for (const name of ['Skip to content', 'Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dark mode']) {
    await page.keyboard.press('Tab')
    expect(await focused()).toBe(name)
  }

  await page.keyboard.press('Space')
  await expectMode(page, 'dark')
  await expect(button(page, 'Light mode')).toBeFocused()

  await page.keyboard.press('Enter')
  await expectMode(page, 'light')
  await expect(button(page, 'Dark mode')).toBeFocused()
})

test.describe('before the app runs', () => {
  // The blocked script shows in the console as a failed load.
  test.use({ allowConsole: [/Failed to load resource/] })

  test('a page opened in dark mode is dark without the app, from the script in index.html', async ({ page }) => {
    await page.goto('/')
    await expect(button(page, 'Dark mode')).toBeVisible()
    await page.route('**/src/main.tsx', (route) => route.abort())
    await storeAndReload(page, 'dark')

    await expect(html(page)).toHaveAttribute('data-mode', 'dark')
    await expect(html(page)).toHaveCSS('background-color', COLOURS.darkPage)
    await expect(page.locator('#root')).toBeEmpty()
  })
})

test('switching keeps what was typed and the address', async ({ page, request }) => {
  const org = await makeOrganization(request, { name: unique('Moth Works') })
  const deal = await makeDeal(request, { name: unique('Lamp audit'), organization_id: org.id })
  await page.goto(`/deals/${deal.id}`)
  const description = page.getByRole('form', { name: 'Log activity' }).getByLabel('Description')
  await description.fill('Half a note about the lamps')
  const address = page.url()

  await switchTo(page, 'dark')
  await expectMode(page, 'dark')
  await expect(description).toHaveValue('Half a note about the lamps')
  expect(page.url()).toBe(address)

  await switchTo(page, 'light')
  await expect(description).toHaveValue('Half a note about the lamps')
})

test('charts, column headings, dialogs and messages change with the mode at once, with no reload', async ({
  page,
  request,
}) => {
  const lightAndDark = async (target: Locator, property: string, light: string, dark: string) => {
    await expect(target).toHaveCSS(property, light)
    await switchTo(page, 'dark')
    await expect(target).toHaveCSS(property, dark)
    await switchTo(page, 'light')
    await expect(target).toHaveCSS(property, light)
  }

  // The revenue line: Recharts writes var() into the SVG, and Chrome resolves it again.
  await page.goto('/')
  const line = page.getByRole('application', { name: 'Revenue won by month' }).locator('.recharts-line-curve').first()
  await lightAndDark(line, 'stroke', COLOURS.greenDark, COLOURS.greenLight)

  // The Negotiation column heading, after moving to the pipeline without a reload.
  await sections(page).getByRole('link', { name: 'Pipeline' }).click()
  const heading = page.getByRole('region', { name: /^Negotiation/ }).locator('header')
  await lightAndDark(heading, 'background-color', COLOURS.midnight, COLOURS.liftedMidnight)

  // An open dialog. The page behind a dialog can't be used, so the switch comes first, then the dialog.
  await switchTo(page, 'dark')
  await page.getByRole('button', { name: 'Add deal', exact: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await expect(dialog).toHaveCSS('background-color', COLOURS.raised)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await switchTo(page, 'light')
  await page.getByRole('button', { name: 'Add deal', exact: true }).first().click()
  await expect(dialog).toHaveCSS('background-color', COLOURS.white)
  await page.keyboard.press('Escape')

  // The "Deal saved" message, switched while it shows.
  const org = await makeOrganization(request, { name: unique('Wren Supply') })
  const contact = await makeContact(request, { name: unique('Ida Wren'), organization_id: org.id })
  const deal = await makeDeal(request, {
    name: unique('Feeder rollout'),
    organization_id: org.id,
    contact_id: contact.id,
  })
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('dialog', { name: 'Edit deal' }).getByRole('button', { name: 'Save' }).click()
  await expect(toast(page, 'Deal saved')).toBeVisible()
  const message = page
    .getByRole('region', { name: /Notifications/ })
    .locator('li')
    .filter({ hasText: 'Deal saved' })
  await lightAndDark(message, 'background-color', COLOURS.midnight, COLOURS.liftedMidnight)
})

test('an odd stored value gives light mode', async ({ page }) => {
  await page.goto('/')
  await expect(button(page, 'Dark mode')).toBeVisible()
  await storeAndReload(page, 'purple')
  await expectMode(page, 'light')
  await expect(html(page)).not.toHaveAttribute('data-mode')
})

test('the button is on every screen, and in view without scrolling at 1024 × 720', async ({ page, request }) => {
  const org = await makeOrganization(request, { name: unique('Kite Labs') })
  const contact = await makeContact(request, { name: unique('Noor Kite'), organization_id: org.id })
  const deal = await makeDeal(request, { name: unique('Kite pilot'), organization_id: org.id })
  const paths = [
    '/',
    '/pipeline',
    '/organizations',
    '/contacts',
    '/deals',
    `/organizations/${org.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
    '/no-such-page',
  ]

  for (const size of [
    { width: 1440, height: 900 },
    { width: 1024, height: 720 },
  ]) {
    await page.setViewportSize(size)
    for (const path of paths) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(button(page, 'Dark mode'), `${path} at ${size.width} × ${size.height}`).toBeInViewport({
        ratio: 1,
      })
    }
  }
})
