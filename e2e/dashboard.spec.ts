import type { APIRequestContext, Page } from '@playwright/test'
import { addDays, makeActivity, makeContact, makeDeal, makeOrganization, today, unique } from './api.ts'
import { expect, test } from './fixtures.ts'
import { columnTexts, rows, toast } from './tables.ts'

type Month = { month: string; revenue_won: number; won: number; lost: number }
type DashboardData = {
  revenue_won: { this_month: number; last_month: number }
  deals_won: { this_month: number; last_month: number }
  open_pipeline: { value: number; count: number; late: number }
  expected_revenue: number
  months: Month[]
  pipeline_by_stage: { stage: string; value: number; count: number }[]
  funnel: { rows: { stage: string; count: number; value: number }[]; won_share: number | null }
  follow_ups: { overdue: unknown[]; due_soon: unknown[] }
  recent: unknown[]
}

async function dashboardData(request: APIRequestContext): Promise<DashboardData> {
  const response = await request.get('/api/dashboard')
  expect(response.ok()).toBe(true)
  return (await response.json()) as DashboardData
}

const money = (n: number) => `$${n.toLocaleString('en-US')}`

function monthOf(key: string) {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1)
}
const monthShort = (key: string) => monthOf(key).toLocaleDateString('en-US', { month: 'short' })
const monthLong = (key: string) => monthOf(key).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

function tile(page: Page, label: string) {
  return page
    .getByLabel('This month and the open pipeline')
    .locator('div')
    .filter({ has: page.locator('dt').getByText(label, { exact: true }) })
}

const tileFigure = (page: Page, label: string) => tile(page, label).locator('dd').first()

function panel(page: Page, title: string) {
  return page.getByRole('region', { name: title, exact: true })
}

function followUp(page: Page, group: 'Overdue' | 'Due in the next 7 days', text: string) {
  return panel(page, 'Follow-ups').getByRole('list', { name: group }).getByRole('listitem').filter({ hasText: text })
}

test('the tiles, funnel, both charts, pipeline by stage, follow-ups and recent activity all show', async ({
  page,
  request,
}) => {
  const data = await dashboardData(request)
  await page.goto('/')

  await expect(tileFigure(page, 'Revenue won this month')).toHaveText(money(data.revenue_won.this_month))
  await expect(tile(page, 'Revenue won this month')).toContainText(money(data.revenue_won.last_month))
  await expect(tileFigure(page, 'Deals won this month')).toHaveText(String(data.deals_won.this_month))
  await expect(tileFigure(page, 'Open pipeline')).toHaveText(money(data.open_pipeline.value))
  await expect(tile(page, 'Open pipeline')).toContainText(`${data.open_pipeline.count} deals`)
  await expect(tileFigure(page, 'Expected revenue')).toHaveText(money(data.expected_revenue))

  const funnel = panel(page, 'Sales funnel')
  await expect(funnel.getByRole('listitem')).toHaveCount(5)
  for (const [i, row] of data.funnel.rows.entries()) {
    const item = funnel.getByRole('listitem').nth(i)
    await expect(item).toContainText(`${row.count} deals`)
    await expect(item).toContainText(money(row.value))
  }
  await expect(funnel.getByText(`${data.funnel.won_share}%`, { exact: true })).toBeVisible()
  await expect(funnel).toContainText('of the value added was won')

  const total = data.months.reduce((sum, m) => sum + m.revenue_won, 0)
  const revenue = page.getByRole('application', { name: 'Revenue won by month' })
  await expect(revenue).toBeVisible()
  await expect(revenue).toHaveAccessibleDescription(new RegExp(`^\\${money(total)} won from `))
  await expect(panel(page, 'Revenue won by month')).toContainText(`${money(total)} in 12 months`)
  await expect(revenue.locator('.recharts-xAxis-tick-labels text')).toHaveText(
    data.months.map((m) => monthShort(m.month)),
  )

  const won = data.months.reduce((sum, m) => sum + m.won, 0)
  const lost = data.months.reduce((sum, m) => sum + m.lost, 0)
  const wonLost = page.getByRole('application', { name: 'Deals won and lost by month' })
  await expect(wonLost).toHaveAccessibleDescription(new RegExp(`^${won} deals won and ${lost} lost from `))
  await expect(panel(page, 'Deals won and lost by month')).toContainText(`Won ${won}`)

  const byStage = panel(page, 'Open pipeline by stage')
  await expect(byStage.getByRole('listitem')).toHaveCount(4)
  for (const stage of data.pipeline_by_stage) await expect(byStage).toContainText(money(stage.value))

  const due = data.follow_ups.overdue.length + data.follow_ups.due_soon.length
  await expect(panel(page, 'Follow-ups')).toContainText(`${due} to do`)
  await expect(panel(page, 'Follow-ups').getByRole('heading', { name: 'Overdue' })).toBeVisible()
  await expect(panel(page, 'Follow-ups').getByRole('heading', { name: 'Due in the next 7 days' })).toBeVisible()

  await expect(panel(page, 'Recent activity').getByRole('listitem')).toHaveCount(data.recent.length)
})

test('marking a deal won adds its value and one deal to this month, and shows in recent activity', async ({
  page,
  request,
}) => {
  const org = await makeOrganization(request, { name: unique('Larch Mills') })
  const deal = await makeDeal(request, {
    name: unique('Saw line'),
    organization_id: org.id,
    stage: 'negotiation',
    value: 12_345,
  })
  const before = await dashboardData(request)

  await page.goto('/')
  await expect(tileFigure(page, 'Revenue won this month')).toHaveText(money(before.revenue_won.this_month))

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Change stage' }).click()
  await page.getByRole('menuitem', { name: 'Won', exact: true }).click()
  await expect(toast(page, 'Moved to Won')).toBeVisible()

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(tileFigure(page, 'Revenue won this month')).toHaveText(money(before.revenue_won.this_month + 12_345))
  await expect(tileFigure(page, 'Deals won this month')).toHaveText(String(before.deals_won.this_month + 1))
  const newest = panel(page, 'Recent activity').getByRole('listitem').first()
  await expect(newest).toContainText('Moved from Negotiation to Won')
  await expect(newest.getByRole('link', { name: deal.name })).toHaveAttribute('href', `/deals/${deal.id}`)
})

test('a follow-up due tomorrow shows as Tomorrow, and ticking Done takes it off', async ({ page, request }) => {
  const org = await makeOrganization(request, { name: unique('Fern Works') })
  const contact = await makeContact(request, { name: unique('Ola Brandt'), organization_id: org.id })
  const description = unique('Send the signed order form')
  await makeActivity(request, {
    contact_id: contact.id,
    type: 'call',
    description,
    follow_up_date: addDays(await today(request), 1),
  })

  await page.goto('/')
  const item = followUp(page, 'Due in the next 7 days', description)
  await expect(item).toContainText('Tomorrow')
  await expect(item.getByRole('link', { name: contact.name })).toHaveAttribute('href', `/contacts/${contact.id}`)

  // With the keyboard: once it has gone, the focus moves on to another follow-up's checkbox.
  await item.getByRole('checkbox', { name: `Done: ${description}` }).focus()
  await page.keyboard.press('Space')
  await expect(toast(page, 'Follow-up done')).toBeVisible()
  await expect(item).toHaveCount(0)
  await expect(panel(page, 'Follow-ups').getByText(description)).toHaveCount(0)
  await expect(panel(page, 'Follow-ups').getByRole('checkbox').and(page.locator(':focus'))).toHaveCount(1)
})

test('an overdue follow-up is listed under Overdue and marked in Raspberry', async ({ page, request }) => {
  const org = await makeOrganization(request, { name: unique('Moss Bank') })
  const contact = await makeContact(request, { name: unique('Ida Sorel'), organization_id: org.id })
  const description = unique('Chase the signed contract')
  await makeActivity(request, {
    contact_id: contact.id,
    type: 'email',
    description,
    follow_up_date: addDays(await today(request), -3),
  })

  await page.goto('/')
  const item = followUp(page, 'Overdue', description)
  await expect(item).toBeVisible()
  const due = item.getByText('3 days overdue')
  await expect(due).toBeVisible()
  await expect(due).toHaveCSS('color', 'rgb(198, 59, 92)')
})

test("hovering or focusing a chart shows that month's figures", async ({ page, request }) => {
  const { months } = await dashboardData(request)
  await page.goto('/')

  // Hover last month on the revenue chart.
  const lastMonth = months[months.length - 2]
  const revenue = page.getByRole('application', { name: 'Revenue won by month' })
  const chart = (await revenue.boundingBox())!
  const tick = (await revenue
    .locator('.recharts-xAxis-tick-labels text')
    .filter({ hasText: monthShort(lastMonth.month) })
    .boundingBox())!
  await page.mouse.move(tick.x + tick.width / 2, chart.y + chart.height / 2)
  const revenueTip = panel(page, 'Revenue won by month').locator('.recharts-tooltip-wrapper')
  await expect(revenueTip).toContainText(monthLong(lastMonth.month))
  await expect(revenueTip).toContainText(`${money(lastMonth.revenue_won)} won`)
  await page.mouse.move(0, 0)

  // Tab from the revenue chart to the won and lost chart, then use the arrow keys.
  await revenue.focus()
  await page.keyboard.press('Tab')
  const wonLost = page.getByRole('application', { name: 'Deals won and lost by month' })
  await expect(wonLost).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  const tip = panel(page, 'Deals won and lost by month').locator('.recharts-tooltip-wrapper')
  await expect(tip).toContainText(' lost')
  const text = await tip.innerText()
  const shown = months.find((m) => text.startsWith(monthLong(m.month)))
  expect(shown, `a month in "${text}"`).toBeDefined()
  expect(text).toContain(`${shown!.won} won`)
  expect(text).toContain(`${shown!.lost} lost`)
})

test('the late count on Open pipeline opens the Deals table filtered to late deals', async ({ page, request }) => {
  const { open_pipeline } = await dashboardData(request)
  expect(open_pipeline.late).toBeGreaterThan(0)
  await page.goto('/')

  const late = tile(page, 'Open pipeline').getByRole('link', { name: `${open_pipeline.late} late deals` })
  await late.click()
  await expect(page).toHaveURL(/\/deals\?stage=late$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  await expect(page.getByLabel('Stage', { exact: true })).toHaveValue('late')
  await expect(rows(page, 'Deals')).toHaveCount(Math.min(open_pipeline.late, 25))
  expect((await columnTexts(page, 'Deals', 'Close date')).every((text) => /Late/.test(text))).toBe(true)
})
