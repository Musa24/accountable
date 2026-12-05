import { addDays, makeDeal, makeOrganization, shown, today, unique } from './api.ts'
import {
  announcement,
  boardData,
  card,
  cardList,
  columnHeading,
  columnOf,
  dealData,
  drag,
  namesIn,
} from './board.ts'
import { expect, test } from './fixtures.ts'
import { columnTexts, rows, search, toast } from './tables.ts'

const usd = (n: number) => `$${n.toLocaleString('en-US')}`

test('drag a card to another column: stage, probability and every total change at once, and the Deals table agrees', async ({
  page,
  request,
}) => {
  const organization = await makeOrganization(request, { name: unique('Drift Cargo') })
  const deal = await makeDeal(request, {
    name: unique('Pointer move'),
    organization_id: organization.id,
    stage: 'qualified',
    value: 40_000,
  })
  const before = await boardData(request)
  const qualified = columnOf(before, 'qualified')
  const negotiation = columnOf(before, 'negotiation')

  // Hold the save until the screen has been checked, to show it doesn't wait for it.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })

  await page.goto('/pipeline')
  const firstNegotiation = cardList(page, 'Negotiation').locator('li').first()
  await drag(page, card(page, deal.name), firstNegotiation, 'above')

  await expect(cardList(page, 'Negotiation').getByText(deal.name)).toBeVisible()
  await expect(columnHeading(page, 'Negotiation')).toContainText(String(negotiation.count + 1))
  await expect(columnHeading(page, 'Negotiation')).toContainText(usd(negotiation.value + 40_000))
  await expect(columnHeading(page, 'Negotiation')).toContainText(
    `Expected ${usd(negotiation.expected_revenue! + 30_000)}`,
  )
  await expect(columnHeading(page, 'Qualified')).toContainText(usd(qualified.value - 40_000))
  await expect(columnHeading(page, 'Qualified')).toContainText(`Expected ${usd(qualified.expected_revenue! - 10_000)}`)
  const totals = page.getByLabel('Open deals')
  await expect(totals).toContainText(usd(before.totals.expected_revenue + 20_000))
  await expect(totals).toContainText(usd(before.totals.value))
  expect((await dealData(request, deal.id)).stage).toBe('qualified')

  release()
  await expect.poll(async () => (await dealData(request, deal.id)).stage).toBe('negotiation')
  expect((await namesIn(page, 'Negotiation'))[0]).toBe(deal.name)

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Deals' }).click()
  await search(page, 'deals', deal.name)
  await expect(rows(page, 'Deals')).toHaveCount(1)
  expect(await columnTexts(page, 'Deals', 'Stage')).toEqual(['Negotiation'])
  expect(await columnTexts(page, 'Deals', 'Probability')).toEqual(['75%'])
})

test('drag to Won: the close date becomes today', async ({ page, request }) => {
  const day = await today(request)
  const organization = await makeOrganization(request, { name: unique('Drift Cargo') })
  const deal = await makeDeal(request, {
    name: unique('Winning move'),
    organization_id: organization.id,
    stage: 'negotiation',
    close_date: addDays(day, 20),
  })
  await page.goto('/pipeline')
  await drag(page, card(page, deal.name), cardList(page, 'Won').locator('li').first(), 'above')
  await expect(card(page, deal.name)).toContainText(`Won ${shown(day)}`)
  await expect.poll(async () => (await dealData(request, deal.id)).close_date).toBe(day)
  expect((await dealData(request, deal.id)).probability).toBe(100)
  expect((await namesIn(page, 'Won'))[0]).toBe(deal.name)
})

test('a dropped card can be picked up again straight away', async ({ page, request }) => {
  const organization = await makeOrganization(request, { name: unique('Drift Cargo') })
  const deal = await makeDeal(request, { name: unique('Quick twice'), organization_id: organization.id, stage: 'new' })
  await page.goto('/pipeline')
  await drag(page, card(page, deal.name), cardList(page, 'Qualified').locator('li').first(), 'above')
  // While the dragged copy slides into place, a press on the card reaches the card.
  const box = (await card(page, deal.name).boundingBox())!
  const reached = await page.evaluate(
    ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[aria-roledescription="movable deal"]'),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  )
  expect(reached).toBe(true)
  const saved = page.waitForResponse((r) => /\/api\/deals\/\d+\/move$/.test(r.url()) && r.request().postDataJSON()?.stage === 'proposal')
  await drag(page, card(page, deal.name), cardList(page, 'Proposal').locator('li').first(), 'above')
  expect((await saved).ok()).toBe(true)
  await expect(cardList(page, 'Proposal').getByText(deal.name)).toBeVisible()
})

test('drag higher and lower in the same column, refresh: it is where it was dropped', async ({ page, request }) => {
  const organization = await makeOrganization(request, { name: unique('Drift Cargo') })
  // Each new deal goes to the top, so the column starts C, B, A.
  const a = await makeDeal(request, { name: unique('Order A'), organization_id: organization.id, stage: 'new' })
  const b = await makeDeal(request, { name: unique('Order B'), organization_id: organization.id, stage: 'new' })
  const c = await makeDeal(request, { name: unique('Order C'), organization_id: organization.id, stage: 'new' })
  await page.goto('/pipeline')
  expect((await namesIn(page, 'New')).slice(0, 3)).toEqual([c.name, b.name, a.name])

  await drag(page, card(page, a.name), card(page, c.name), 'above')
  await expect.poll(async () => (await namesIn(page, 'New')).slice(0, 3)).toEqual([a.name, c.name, b.name])
  await page.reload()
  await expect.poll(async () => (await namesIn(page, 'New')).slice(0, 3)).toEqual([a.name, c.name, b.name])

  await drag(page, card(page, a.name), card(page, b.name), 'below')
  await expect.poll(async () => (await namesIn(page, 'New')).slice(0, 3)).toEqual([c.name, b.name, a.name])
  await page.reload()
  await expect.poll(async () => (await namesIn(page, 'New')).slice(0, 3)).toEqual([c.name, b.name, a.name])
})

test('"Add deal" in the Proposal column adds a deal at Proposal, at the top of the column', async ({ page }) => {
  const name = unique('Column add')
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal at Proposal' }).click()
  const add = page.getByRole('dialog', { name: 'Add deal' })
  await expect(add.getByLabel('Stage')).toHaveValue('proposal')
  await expect(add.getByLabel('Probability of close (%)')).toHaveValue('50')
  await add.getByLabel('Name').fill(name)
  await add.getByLabel('Organization').click()
  await page.getByPlaceholder('Type to search').fill('Northwind')
  await page.getByRole('option', { name: /Northwind Logistics/ }).click()
  await add.getByLabel('Value (USD)').fill('18,000')
  await add.getByRole('button', { name: 'Add deal' }).click()
  await expect(toast(page, 'Deal saved')).toBeVisible()
  await expect.poll(async () => (await namesIn(page, 'Proposal'))[0]).toBe(name)
})

test('late cards show the Late badge', async ({ page, request }) => {
  const day = await today(request)
  const organization = await makeOrganization(request, { name: unique('Drift Cargo') })
  const late = await makeDeal(request, {
    name: unique('Running late'),
    organization_id: organization.id,
    stage: 'proposal',
    close_date: addDays(day, -4),
  })
  const onTime = await makeDeal(request, {
    name: unique('On time'),
    organization_id: organization.id,
    stage: 'proposal',
    close_date: addDays(day, 4),
  })
  await page.goto('/pipeline')
  await expect(card(page, late.name).getByText('Late', { exact: true })).toBeVisible()
  await expect(card(page, late.name)).toContainText('4 days late')
  await expect(card(page, onTime.name).getByText('Late', { exact: true })).toHaveCount(0)
})

test.describe('when the save fails', () => {
  test.use({ allowConsole: [/Failed to load resource/] })

  test('the card goes back and a message says so', async ({ page, request }) => {
    const organization = await makeOrganization(request, { name: unique('Drift Cargo') })
    const deal = await makeDeal(request, {
      name: unique('Failed move'),
      organization_id: organization.id,
      stage: 'qualified',
    })
    const before = await boardData(request)
    await page.route('**/api/deals/*/move', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: '{"detail":"Something went wrong."}' }),
    )
    await page.goto('/pipeline')
    await drag(page, card(page, deal.name), cardList(page, 'Proposal').locator('li').first(), 'above')
    await expect(toast(page, `Couldn't move ${deal.name}. It's back where it was.`)).toBeVisible()
    expect((await namesIn(page, 'Qualified'))[0]).toBe(deal.name)
    expect(await namesIn(page, 'Proposal')).not.toContain(deal.name)
    await expect(page.getByLabel('Open deals')).toContainText(usd(before.totals.expected_revenue))
    expect((await dealData(request, deal.id)).stage).toBe('qualified')
  })
})

test('two quick moves both show at once, save one after the other, and both stay', async ({ page, request }) => {
  const organization = await makeOrganization(request, { name: unique('Drift Cargo') })
  const x = await makeDeal(request, { name: unique('Quick X'), organization_id: organization.id, stage: 'qualified' })
  const y = await makeDeal(request, { name: unique('Quick Y'), organization_id: organization.id, stage: 'qualified' })
  const firstProposal = columnOf(await boardData(request), 'proposal').cards[0].name

  const saves: number[] = []
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/')[3])
    saves.push(id)
    if (id === x.id) await held
    await route.continue()
  })

  await page.goto('/pipeline')
  // Qualified starts Y, X. X goes right to the second place in Proposal, then Y to the first.
  for (const deal of [x, y]) {
    await card(page, deal.name).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')
    await expect(announcement(page)).toHaveText(/^Dropped/)
  }
  await expect.poll(async () => (await namesIn(page, 'Proposal')).slice(0, 3)).toEqual([y.name, firstProposal, x.name])
  // Y's save waits for X's.
  expect(saves).toEqual([x.id])

  release()
  await expect.poll(() => saves).toEqual([x.id, y.id])
  await expect.poll(async () => (await dealData(request, y.id)).stage).toBe('proposal')
  expect((await dealData(request, x.id)).stage).toBe('proposal')
  await page.reload()
  await expect.poll(async () => (await namesIn(page, 'Proposal')).slice(0, 3)).toEqual([y.name, firstProposal, x.name])
})

test('"See all won deals" opens the Deals table filtered to Won', async ({ page }) => {
  await page.goto('/pipeline')
  await page.getByRole('link', { name: 'See all won deals' }).click()
  await expect(page).toHaveURL('/deals?stage=won')
  await expect(page.getByLabel('Stage', { exact: true })).toHaveValue('won')
  await expect.poll(async () => new Set(await columnTexts(page, 'Deals', 'Stage'))).toEqual(new Set(['Won']))
})
