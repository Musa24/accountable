import type { Page } from '@playwright/test'
import { makeActivity, makeContact, makeDeal, makeOrganization, unique } from './api'
import { expect, test } from './fixtures'
import { columnTexts, rows, search, sortBy, table, toast } from './tables'

/** The number on a status filter button, such as 18 for "Lead 18". */
async function statusCount(page: Page, label: string): Promise<number> {
  const text = await page
    .getByRole('group', { name: 'Status' })
    .getByRole('button', { name: new RegExp(`^${label} `) })
    .innerText()
  return Number(text.replace(/\D/g, ''))
}

test('add a lead; filter by status with counts; search, sort and page; edit the status to Customer', async ({
  page,
}) => {
  await page.goto('/contacts')
  await expect(rows(page, 'Contacts').first()).toBeVisible()
  const leadsBefore = await statusCount(page, 'Lead')
  const allBefore = await statusCount(page, 'All')

  const name = unique('Nora Quist')
  await page.getByRole('button', { name: 'Add contact' }).click()
  const add = page.getByRole('dialog', { name: 'Add contact' })
  await add.getByLabel('Name').fill(name)
  await add.getByLabel('Email (optional)').fill('nora.quist@quist.example')
  await expect(add.getByLabel('Status')).toHaveValue('lead')
  await add.getByRole('button', { name: 'Add contact' }).click()
  await expect(add).toBeHidden()
  await expect(toast(page, 'Contact saved')).toBeVisible()
  await expect.poll(() => statusCount(page, 'Lead')).toBe(leadsBefore + 1)
  await expect.poll(() => statusCount(page, 'All')).toBe(allBefore + 1)

  // The status filter
  const filter = page.getByRole('group', { name: 'Status' })
  await filter.getByRole('button', { name: /^Lead / }).click()
  await expect(filter.getByRole('button', { name: /^Lead / })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/status=lead/)
  await expect.poll(async () => new Set(await columnTexts(page, 'Contacts', 'Status'))).toEqual(new Set(['Lead']))

  // Search keeps the filter, and the counts follow the search
  await search(page, 'contacts', name)
  await expect(rows(page, 'Contacts')).toHaveCount(1)
  await expect.poll(() => statusCount(page, 'All')).toBe(1)
  await expect.poll(() => statusCount(page, 'Customer')).toBe(0)

  // Sort and page through everyone
  await search(page, 'contacts', '')
  await filter.getByRole('button', { name: /^All / }).click()
  await sortBy(page, 'Contacts', 'Status', 'asc')
  await expect.poll(async () => (await columnTexts(page, 'Contacts', 'Status'))[0]).toBe('Lead')
  await sortBy(page, 'Contacts', 'Status', 'desc')
  await expect.poll(async () => (await columnTexts(page, 'Contacts', 'Status'))[0]).toBe('Customer')
  const pager = page.getByRole('navigation', { name: 'Contacts pages' })
  await pager.getByRole('button', { name: 'Page 2' }).click()
  await expect(page.getByText(/^26–\d+ of \d+$/)).toBeVisible()

  // Edit the status
  await search(page, 'contacts', name)
  await page.getByRole('button', { name: `Edit ${name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Edit contact' })
  await edit.getByLabel('Status').selectOption('customer')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  await expect(table(page, 'Contacts').getByText('Customer', { exact: true })).toBeVisible()
})

test("the contact's page links to their organization, or says No organization", async ({ page, request }) => {
  await page.goto('/contacts')
  await search(page, 'contacts', 'Ana Ruiz')
  await table(page, 'Contacts').getByRole('link', { name: 'Ana Ruiz' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ana Ruiz' })).toBeVisible()
  const details = page.getByRole('region', { name: 'Details' })
  await details.getByRole('link', { name: 'Northwind Logistics' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Northwind Logistics' })).toBeVisible()

  const loner = await makeContact(request, { name: unique('Ivo Stern') })
  await page.goto(`/contacts/${loner.id}`)
  await expect(page.getByRole('region', { name: 'Details' }).getByText('No organization')).toBeVisible()
})

test('changing their organization warns first, and afterwards those deals have no main contact', async ({
  page,
  request,
}) => {
  const from = await makeOrganization(request, { name: unique('Arden Labs') })
  const to = await makeOrganization(request, { name: unique('Birch Works') })
  const person = await makeContact(request, { name: unique('Lena Moss'), organization_id: from.id })
  await makeDeal(request, { name: unique('Lab kit'), organization_id: from.id, contact_id: person.id })
  await makeDeal(request, { name: unique('Lab kit'), organization_id: from.id, contact_id: person.id })

  await page.goto(`/contacts/${person.id}`)
  const deals = page.getByRole('region', { name: 'Deals as main contact' })
  await expect(rows(page, 'Deals')).toHaveCount(2)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit contact' })
  await edit.getByLabel('Organization (optional)').click()
  await page.getByPlaceholder('Type to search').fill(to.name)
  await page.getByRole('option', { name: new RegExp(to.name) }).click()
  await expect(edit).toContainText(
    `${person.name} is the main contact on 2 deals with ${from.name}. Those deals will have no main contact.`,
  )
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()

  await expect(page.getByRole('region', { name: 'Details' }).getByRole('link', { name: to.name })).toBeVisible()
  await expect(deals.getByText('Not the main contact on any deals')).toBeVisible()
  await page.goto(`/organizations/${from.id}`)
  await expect.poll(async () => columnTexts(page, 'Deals', 'Main contact')).toEqual(['–', '–'])
})

test('deleting a contact counts their activities and the deals that stay, which then have no main contact', async ({
  page,
  request,
}) => {
  const org = await makeOrganization(request, { name: unique('Cobble Yard') })
  const person = await makeContact(request, { name: unique('Theo Brandt'), organization_id: org.id })
  await makeDeal(request, { name: unique('Yard survey'), organization_id: org.id, contact_id: person.id })
  await makeDeal(request, { name: unique('Yard survey'), organization_id: org.id, contact_id: person.id })
  for (let i = 0; i < 3; i += 1) await makeActivity(request, { contact_id: person.id })

  await page.goto(`/contacts/${person.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete contact' })
  await expect(confirm).toContainText(
    `Delete ${person.name}? This also deletes 3 activities. 2 deals stay, with no main contact. You can't undo this.`,
  )
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL('/contacts')
  await expect(toast(page, 'Contact deleted')).toBeVisible()

  await page.goto(`/organizations/${org.id}`)
  await expect.poll(async () => columnTexts(page, 'Deals', 'Main contact')).toEqual(['–', '–'])
  await expect(
    page.getByRole('region', { name: 'Contacts' }).getByText('No contacts at this organization yet'),
  ).toBeVisible()
})
