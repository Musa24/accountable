import type { Page } from '@playwright/test'
import { addDays, makeActivity, makeContact, makeDeal, makeOrganization, shown, today, unique } from './api.ts'
import { expect, test } from './fixtures.ts'
import { toast } from './tables.ts'

function entries(page: Page) {
  return page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')
}

function entry(page: Page, text: string) {
  return entries(page).filter({ hasText: text })
}

/** Fills in the activity form at the top of the timeline and logs it. */
async function logActivity(page: Page, type: 'Note' | 'Call' | 'Email', description: string, followUp?: string) {
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.locator('label').filter({ hasText: type }).click()
  await expect(form.getByRole('radio', { name: type })).toBeChecked()
  await form.getByLabel('Description').fill(description)
  if (followUp) await form.getByLabel('Follow-up date (optional)').fill(followUp)
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(toast(page, `${type} logged`)).toBeVisible()
  // The form is ready for the next one.
  await expect(form.getByLabel('Description')).toHaveValue('')
}

test('log a call with a follow-up on a contact: it is at the top of their timeline', async ({ page, request }) => {
  const day = await today(request)
  const organization = await makeOrganization(request, { name: unique('Lattice Paper') })
  const contact = await makeContact(request, { name: unique('Noor Haddad'), organization_id: organization.id })
  await makeActivity(request, {
    contact_id: contact.id,
    description: 'Met at the trade show',
    occurred_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  })

  await page.goto(`/contacts/${contact.id}`)
  await expect(entries(page)).toHaveCount(1)
  await logActivity(page, 'Call', 'Talked through the renewal terms', addDays(day, 5))

  await expect(entries(page)).toHaveCount(2)
  const first = entries(page).first()
  await expect(first).toContainText('Call')
  await expect(first).toContainText('Talked through the renewal terms')
  await expect(first).toContainText('Follow-up:')
  await expect(first.getByRole('checkbox', { name: 'Done' })).not.toBeChecked()
  await expect(entries(page).nth(1)).toContainText('Met at the trade show')
})

test("log a note on a deal: it shows in the deal's timeline and its main contact's, naming the deal", async ({
  page,
  request,
}) => {
  const organization = await makeOrganization(request, { name: unique('Lattice Paper') })
  const contact = await makeContact(request, { name: unique('Sam Okafor'), organization_id: organization.id })
  const deal = await makeDeal(request, {
    name: unique('Paper supply'),
    organization_id: organization.id,
    contact_id: contact.id,
  })

  await page.goto(`/deals/${deal.id}`)
  await logActivity(page, 'Note', 'Wants delivery every two weeks')
  await expect(entries(page).first()).toContainText('Wants delivery every two weeks')

  await page.goto(`/contacts/${contact.id}`)
  const fromDeal = entries(page).first()
  await expect(fromDeal).toContainText('Wants delivery every two weeks')
  await expect(fromDeal).toContainText(`on ${deal.name}`)
  await fromDeal.getByRole('link', { name: deal.name }).click()
  await expect(page).toHaveURL(`/deals/${deal.id}`)
})

test('edit and delete an activity; stage-change entries have no Edit or Delete', async ({ page, request }) => {
  const organization = await makeOrganization(request, { name: unique('Lattice Paper') })
  const deal = await makeDeal(request, { name: unique('Ink order'), organization_id: organization.id })
  const response = await request.patch(`/api/deals/${deal.id}`, { data: { stage: 'qualified' } })
  expect(response.ok()).toBe(true)
  await makeActivity(request, { deal_id: deal.id, description: 'Asked for a sample pack' })

  await page.goto(`/deals/${deal.id}`)
  const stageChange = entry(page, 'Moved from New to Qualified')
  await expect(stageChange).toBeVisible()
  await expect(stageChange.getByRole('button')).toHaveCount(0)

  await entry(page, 'Asked for a sample pack')
    .getByRole('button', { name: /^Edit note/ })
    .click()
  const edit = page.getByRole('dialog', { name: 'Edit note' })
  await edit.locator('label').filter({ hasText: 'Call' }).click()
  await edit.getByLabel('Description').fill('Called to send a sample pack')
  // Done needs a follow-up date.
  await expect(edit.getByLabel('Done')).toBeDisabled()
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  await expect(toast(page, 'Call saved')).toBeVisible()
  const edited = entry(page, 'Called to send a sample pack')
  await expect(edited).toContainText('Call')
  await expect(entry(page, 'Asked for a sample pack')).toHaveCount(0)

  await edited.getByRole('button', { name: /^Delete call/ }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete call' })
  await expect(confirm).toContainText("Delete this call? You can't undo this.")
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(toast(page, 'Call deleted')).toBeVisible()
  await expect(entry(page, 'Called to send a sample pack')).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Timeline entries' })).toBeFocused()

  await page.reload()
  await expect(stageChange).toBeVisible()
  await expect(entry(page, 'sample pack')).toHaveCount(0)
})

test('tick Done on a follow-up, untick it', async ({ page, request }) => {
  const day = await today(request)
  const organization = await makeOrganization(request, { name: unique('Lattice Paper') })
  const contact = await makeContact(request, { name: unique('Ivy Chen'), organization_id: organization.id })
  await makeActivity(request, {
    contact_id: contact.id,
    type: 'email',
    description: 'Sent the price list',
    follow_up_date: addDays(day, -3),
  })

  await page.goto(`/contacts/${contact.id}`)
  const followUp = entry(page, 'Sent the price list')
  const done = followUp.getByRole('checkbox', { name: 'Done' })
  await expect(followUp).toContainText('3 days overdue')
  await done.check()
  await expect(done).toBeChecked()
  await expect(followUp).not.toContainText('overdue')
  await expect(followUp).toContainText(shown(addDays(day, -3)))

  await page.reload()
  await expect(done).toBeChecked()
  await done.uncheck()
  await expect(done).not.toBeChecked()
  await expect(followUp).toContainText('3 days overdue')
  await page.reload()
  await expect(done).not.toBeChecked()
})

test('"Show older" loads more entries on a long timeline', async ({ page, request }) => {
  const organization = await makeOrganization(request, { name: unique('Lattice Paper') })
  const contact = await makeContact(request, { name: unique('Theo Lindqvist'), organization_id: organization.id })
  const now = Date.now()
  // 35 notes, an hour apart: "Note 1" is the newest, "Note 35" the oldest.
  for (let i = 1; i <= 35; i += 1) {
    await makeActivity(request, {
      contact_id: contact.id,
      description: `Note ${i}`,
      occurred_at: new Date(now - i * 3_600_000).toISOString(),
    })
  }

  await page.goto(`/contacts/${contact.id}`)
  await expect(entries(page)).toHaveCount(30)
  await expect(page.getByText('Showing 30 of 35')).toBeVisible()
  await expect(entries(page).first()).toContainText('Note 1')
  await expect(entries(page).last()).toContainText('Note 30')

  await page.getByRole('button', { name: 'Show older' }).click()
  await expect(entries(page)).toHaveCount(35)
  await expect(entries(page).last()).toContainText('Note 35')
  await expect(page.getByRole('button', { name: 'Show older' })).toHaveCount(0)
  // The focus moves to the first of the older entries.
  await expect(entries(page).nth(30)).toBeFocused()
})
