import { addDays, makeDeal, makeOrganization, shown, today, unique } from './api'
import { expect, test } from './fixtures'
import { columnTexts, expectSortedNumbers, rows, search, sortBy, table, toast } from './tables'

test("add a deal; the main contact picker lists only that organization's contacts", async ({ page }) => {
  const name = unique('Dock sensors')
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const add = page.getByRole('dialog', { name: 'Add deal' })
  await add.getByLabel('Name').fill(name)
  await expect(add.getByLabel('Main contact (optional)')).toBeDisabled()

  await add.getByLabel('Organization').click()
  await page.getByPlaceholder('Type to search').fill('Northwind')
  await page.getByRole('option', { name: /Northwind Logistics/ }).click()

  await add.getByLabel('Main contact (optional)').click()
  const list = page.getByRole('listbox')
  await expect(list.getByRole('option', { name: /Ana Ruiz/ })).toBeVisible()
  await expect(list.getByRole('option', { name: /Grace Holloway/ })).toBeVisible()
  await expect(list.getByRole('option', { name: /Aaron Pike/ })).toHaveCount(0)
  await list.getByRole('option', { name: /Ana Ruiz/ }).click()

  await add.getByLabel('Value (USD)').fill('25,000')
  await expect(add.getByLabel('Probability of close (%)')).toHaveValue('10')
  await add.getByRole('button', { name: 'Add deal' }).click()
  await expect(add).toBeHidden()
  await expect(toast(page, 'Deal saved')).toBeVisible()

  await search(page, 'deals', name)
  const row = rows(page, 'Deals')
  await expect(row).toHaveCount(1)
  for (const text of ['Northwind Logistics', 'Ana Ruiz', 'New', '$25,000', '10%', '$2,500']) {
    await expect(row.getByText(text, { exact: true })).toBeVisible()
  }
})

test('search, sort and page; the stage filter with Open and Late', async ({ page }) => {
  await page.goto('/deals')
  await search(page, 'deals', 'subscription')
  await expect
    .poll(async () => (await columnTexts(page, 'Deals', 'Name')).every((n) => /subscription/i.test(n)))
    .toBe(true)
  await search(page, 'deals', '')

  await sortBy(page, 'Deals', 'Value (USD)', 'asc')
  await expectSortedNumbers(page, 'Deals', 'Value (USD)', 'asc')
  await sortBy(page, 'Deals', 'Value (USD)', 'desc')
  await expectSortedNumbers(page, 'Deals', 'Value (USD)', 'desc')
  await page.getByRole('navigation', { name: 'Deals pages' }).getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText(/^26–\d+ of \d+$/)).toBeVisible()

  const stage = page.getByLabel('Stage', { exact: true })
  await stage.selectOption('late')
  await expect(page).toHaveURL(/stage=late/)
  await expect(page).not.toHaveURL(/page=2/)
  await expect
    .poll(async () => (await columnTexts(page, 'Deals', 'Close date')).every((t) => /Late/.test(t)))
    .toBe(true)
  expect(await rows(page, 'Deals').count()).toBeGreaterThanOrEqual(3)

  await stage.selectOption('open')
  await expect
    .poll(async () => (await columnTexts(page, 'Deals', 'Stage')).some((s) => s === 'Won' || s === 'Lost'))
    .toBe(false)

  await stage.selectOption('won')
  await expect.poll(async () => new Set(await columnTexts(page, 'Deals', 'Stage'))).toEqual(new Set(['Won']))

  await stage.selectOption('')
  await expect(page).not.toHaveURL(/stage=/)
})

test("editing the stage fills in probability, Won fills in today's date, and the table shows both", async ({
  page,
  request,
}) => {
  const day = await today(request)
  const org = await makeOrganization(request, { name: unique('Ember Foods') })
  const deal = await makeDeal(request, { name: unique('Cold room'), organization_id: org.id, value: 40000 })

  await page.goto('/deals')
  await search(page, 'deals', deal.name)
  await page.getByRole('button', { name: `Edit ${deal.name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Edit deal' })
  await edit.getByLabel('Stage').selectOption('proposal')
  await expect(edit.getByLabel('Probability of close (%)')).toHaveValue('50')
  await edit.getByLabel('Stage').selectOption('won')
  await expect(edit.getByLabel('Probability of close (%)')).toHaveValue('100')
  await expect(edit.getByLabel('Probability of close (%)')).toHaveAttribute('readonly')
  await expect(edit.getByLabel('Close date')).toHaveValue(day)
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()

  const row = rows(page, 'Deals')
  await expect(row.getByText('Won', { exact: true })).toBeVisible()
  await expect(row.getByText('100%', { exact: true })).toBeVisible()
  await expect(row.getByText(shown(day), { exact: true })).toBeVisible()
})

test('the edit form starts from the deal as it is now, after it moved elsewhere', async ({ page, request }) => {
  const org = await makeOrganization(request, { name: unique('Ivy Mills') })
  const deal = await makeDeal(request, { name: unique('Loom sensors'), organization_id: org.id, stage: 'proposal' })

  // Seen at Proposal, so the app has that copy; then it moves to Negotiation, as a drag on the board does.
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('list', { name: 'Stages' }).locator('[aria-current="step"]')).toHaveText('Proposal')
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  const moved = await request.post(`/api/deals/${deal.id}/move`, { data: { stage: 'negotiation' } })
  expect(moved.status()).toBe(200)

  await search(page, 'deals', deal.name)
  await page.getByRole('button', { name: `Edit ${deal.name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(edit.getByLabel('Stage')).toHaveValue('negotiation')
  await expect(edit.getByLabel('Probability of close (%)')).toHaveValue('75')

  // Saving another field leaves the stage where it is, with no new stage-change entry.
  await edit.getByLabel('Value (USD)').fill('12,000')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  const saved = await (await request.get(`/api/deals/${deal.id}`)).json()
  expect([saved.stage, saved.value]).toEqual(['negotiation', 12000])
  const timeline = await (await request.get(`/api/deals/${deal.id}/timeline`)).json()
  expect(timeline.items.filter((entry: { type: string }) => entry.type === 'stage_change')).toHaveLength(1)
})

test('a late deal says Late and how many days late, in the table and on its page', async ({ page, request }) => {
  const day = await today(request)
  const org = await makeOrganization(request, { name: unique('Fern Studio') })
  const deal = await makeDeal(request, {
    name: unique('Studio lights'),
    organization_id: org.id,
    stage: 'qualified',
    close_date: addDays(day, -5),
  })

  await page.goto('/deals')
  await search(page, 'deals', deal.name)
  await expect(table(page, 'Deals').getByText('Late', { exact: true })).toBeVisible()
  await expect(table(page, 'Deals').getByText('5 days late')).toBeVisible()

  await table(page, 'Deals').getByRole('link', { name: deal.name }).click()
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
  await expect(page.getByText('Late', { exact: true })).toBeVisible()
  await expect(page.getByText('5 days late')).toBeVisible()
})

test('the Change stage menu moves a deal and its timeline gains the entry', async ({ page, request }) => {
  const org = await makeOrganization(request, { name: unique('Grove Dairy') })
  const deal = await makeDeal(request, { name: unique('Milk line'), organization_id: org.id })

  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('list', { name: 'Stages' }).locator('[aria-current="step"]')).toHaveText('New')
  await page.getByRole('button', { name: 'Change stage' }).click()
  await page.getByRole('menuitem', { name: 'Negotiation' }).click()
  await expect(toast(page, 'Moved to Negotiation')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Stages' }).locator('[aria-current="step"]')).toHaveText('Negotiation')
  await expect(page.getByText('75%', { exact: true })).toBeVisible()
  const first = page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem').first()
  await expect(first).toContainText('Moved from New to Negotiation')
  await expect(first.getByRole('button')).toHaveCount(0)
})

test("deleting from the deal's page goes back to the Deals table", async ({ page, request }) => {
  const org = await makeOrganization(request, { name: unique('Hollow Pines') })
  const deal = await makeDeal(request, { name: unique('Cabin wifi'), organization_id: org.id })

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete deal' })
  await expect(confirm).toContainText(`Delete ${deal.name}? You can't undo this.`)
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL('/deals')
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  await expect(toast(page, 'Deal deleted')).toBeVisible()
  await search(page, 'deals', deal.name)
  await expect(page.getByText(`No deals match '${deal.name}'`)).toBeVisible()
})
