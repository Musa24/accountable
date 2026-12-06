/**
 * axe on every screen, and with each form, delete dialog and picker open: no serious or critical
 * issues (spec 6). This covers labels, names, roles and colour contrast.
 */

import AxeBuilder from '@axe-core/playwright'
import type { APIRequestContext, Locator, Page } from '@playwright/test'
import { makeActivity, makeContact, makeDeal, makeOrganization, unique } from './api.ts'
import { expect, test } from './fixtures.ts'
import { rows } from './tables.ts'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Runs axe on the page as it is now and fails on any serious or critical issue, listing each one. */
async function expectNoSeriousIssues(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  const report = serious.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n${v.nodes
        .slice(0, 5)
        .map((n) => `    ${n.target.join(' ')}: ${n.failureSummary?.split('\n').slice(1).join(' ')}`)
        .join('\n')}`,
  )
  expect(report, `axe on ${where}`).toEqual([])
}

type Records = { organization: number; contact: number; deal: number }

async function makeRecords(request: APIRequestContext): Promise<Records> {
  const organization = await makeOrganization(request, { name: unique('Axe Works'), industry: 'Tools' })
  const contact = await makeContact(request, {
    name: unique('Ada Axe'),
    organization_id: organization.id,
    email: 'ada@axe.example',
  })
  const deal = await makeDeal(request, {
    name: unique('Axe audit'),
    organization_id: organization.id,
    contact_id: contact.id,
    stage: 'proposal',
  })
  await makeActivity(request, { deal_id: deal.id, type: 'note', description: 'Sent the audit plan' })
  return { organization: organization.id, contact: contact.id, deal: deal.id }
}

const SCREENS: { name: string; path: (r: Records) => string; ready: (page: Page) => Locator }[] = [
  { name: 'Dashboard', path: () => '/', ready: (page) => page.locator('main svg.recharts-surface').nth(1) },
  {
    name: 'Pipeline',
    path: () => '/pipeline',
    ready: (page) => page.locator('[aria-roledescription="movable deal"]').first(),
  },
  { name: 'Organizations', path: () => '/organizations', ready: (page) => rows(page, 'Organizations').first() },
  { name: 'Contacts', path: () => '/contacts', ready: (page) => rows(page, 'Contacts').first() },
  { name: 'Deals', path: () => '/deals', ready: (page) => rows(page, 'Deals').first() },
  {
    name: 'an organization',
    path: (r) => `/organizations/${r.organization}`,
    ready: (page) => page.getByRole('heading', { level: 1, name: /Axe Works/ }),
  },
  {
    name: 'a contact',
    path: (r) => `/contacts/${r.contact}`,
    ready: (page) => page.getByRole('list', { name: 'Timeline entries' }),
  },
  {
    name: 'a deal',
    path: (r) => `/deals/${r.deal}`,
    ready: (page) => page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem').first(),
  },
  {
    name: 'Page not found',
    path: () => '/no-such-page',
    ready: (page) => page.getByRole('heading', { name: 'Page not found' }),
  },
]

test.describe('every screen', () => {
  for (const screen of SCREENS) {
    test(`${screen.name}: no serious or critical issues`, async ({ page, request }) => {
      const records = await makeRecords(request)
      await page.goto(screen.path(records))
      await expect(screen.ready(page)).toBeVisible()
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
      await expectNoSeriousIssues(page, screen.name)
    })
  }
})

test.describe('forms and dialogs', () => {
  for (const [path, noun] of [
    ['/organizations', 'organization'],
    ['/contacts', 'contact'],
    ['/deals', 'deal'],
  ] as const) {
    test(`Add ${noun}: empty, with its errors showing, and asking to discard changes`, async ({ page }) => {
      await page.goto(path)
      await expect(page.locator('main tbody tr').first()).toBeVisible()
      await page.getByRole('button', { name: `Add ${noun}` }).click()
      const dialog = page.getByRole('dialog', { name: `Add ${noun}` })
      await expect(dialog).toBeVisible()
      await expectNoSeriousIssues(page, `the Add ${noun} form`)

      // Saving the empty form shows the errors, in the error colour.
      await dialog.getByRole('button', { name: `Add ${noun}` }).click()
      await expect(dialog.getByText('Enter a name')).toBeVisible()
      await expectNoSeriousIssues(page, `the Add ${noun} form with errors`)

      // Escape with something typed asks first.
      await dialog.getByLabel('Name').fill('Half typed')
      await page.keyboard.press('Escape')
      const discard = page.getByRole('alertdialog', { name: 'Discard your changes?' })
      await expect(discard).toBeVisible()
      await expectNoSeriousIssues(page, 'the discard prompt')
    })
  }

  test('a picker, open with matches', async ({ page }) => {
    await page.goto('/contacts')
    await expect(rows(page, 'Contacts').first()).toBeVisible()
    await page.getByRole('button', { name: 'Add contact' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add contact' })
    await dialog.getByLabel('Organization (optional)').click()
    await page.getByPlaceholder('Type to search').fill('North')
    await expect(page.getByRole('option', { name: /Northwind/ }).first()).toBeVisible()
    await expectNoSeriousIssues(page, 'the organization picker')
  })

  for (const [kind, noun] of [
    ['organizations', 'organization'],
    ['contacts', 'contact'],
    ['deals', 'deal'],
  ] as const) {
    test(`Edit and Delete on ${noun === 'organization' ? 'an' : 'a'} ${noun}`, async ({ page, request }) => {
      const records = await makeRecords(request)
      const id = { organizations: records.organization, contacts: records.contact, deals: records.deal }[kind]
      await page.goto(`/${kind}/${id}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      await page.getByRole('button', { name: 'Edit', exact: true }).click()
      const edit = page.getByRole('dialog', { name: `Edit ${noun}` })
      await expect(edit.getByLabel('Name')).toBeVisible()
      await expectNoSeriousIssues(page, `the Edit ${noun} form`)
      await page.keyboard.press('Escape')
      await expect(edit).toBeHidden()

      // The delete dialog names what goes with the record.
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      const confirm = page.getByRole('alertdialog', { name: `Delete ${noun}` })
      await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
      await expectNoSeriousIssues(page, `the Delete ${noun} dialog`)
    })
  }

  test('editing and deleting a timeline entry', async ({ page, request }) => {
    const records = await makeRecords(request)
    await page.goto(`/deals/${records.deal}`)
    const entry = page
      .getByRole('list', { name: 'Timeline entries' })
      .getByRole('listitem')
      .filter({ hasText: 'Sent the audit plan' })

    await entry.getByRole('button', { name: /^Edit note/ }).click()
    const edit = page.getByRole('dialog', { name: 'Edit note' })
    await expect(edit.getByLabel('Description')).toBeVisible()
    await expectNoSeriousIssues(page, 'the Edit note form')
    await page.keyboard.press('Escape')
    await expect(edit).toBeHidden()

    await entry.getByRole('button', { name: /^Delete note/ }).click()
    await expect(page.getByRole('alertdialog', { name: 'Delete note' })).toBeVisible()
    await expectNoSeriousIssues(page, 'the Delete note dialog')
  })
})
