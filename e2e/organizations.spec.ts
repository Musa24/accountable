import { makeActivity, makeContact, makeDeal, makeOrganization, unique } from './api'
import { expect, test } from './fixtures'
import { expectSortedNumbers, rows, search, sortBy, table, toast } from './tables'

test('add, search, sort, page and edit an organization, and it is all still there after a refresh', async ({
  page,
  request,
}) => {
  // Enough organizations for a second page.
  for (let i = 0; i < 11; i += 1) await makeOrganization(request, { name: unique('Filler Co') })

  const name = unique('Quill Freight')
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const add = page.getByRole('dialog', { name: 'Add organization' })
  await add.getByLabel('Name').fill(name)
  await add.getByLabel('Website (optional)').fill('quill.example')
  await add.getByLabel('Industry (optional)').fill('Freight')
  await add.getByRole('button', { name: 'Add organization' }).click()
  await expect(add).toBeHidden()
  await expect(toast(page, 'Organization saved')).toBeVisible()

  // Search
  await search(page, 'organizations', name)
  await expect(rows(page, 'Organizations')).toHaveCount(1)
  await expect(table(page, 'Organizations').getByRole('link', { name: 'quill.example' })).toHaveAttribute(
    'href',
    'https://quill.example',
  )
  await expect(table(page, 'Organizations').getByRole('cell', { name: 'Freight', exact: true })).toBeVisible()
  await search(page, 'organizations', '')

  // Sort by each column, then reverse it. Name, the default, is already A to Z.
  await sortBy(page, 'Organizations', 'Name', 'desc')
  await sortBy(page, 'Organizations', 'Name', 'asc')
  for (const heading of ['Industry', 'Website']) {
    await sortBy(page, 'Organizations', heading, 'asc')
    await sortBy(page, 'Organizations', heading, 'desc')
  }
  for (const heading of ['Contacts', 'Open deals', 'Open pipeline (USD)']) {
    await sortBy(page, 'Organizations', heading, 'asc')
    await expectSortedNumbers(page, 'Organizations', heading, 'asc')
    await sortBy(page, 'Organizations', heading, 'desc')
    await expectSortedNumbers(page, 'Organizations', heading, 'desc')
  }

  // Page through
  const pager = page.getByRole('navigation', { name: 'Organizations pages' })
  await expect(page.getByText(/^1–25 of \d+$/)).toBeVisible()
  await pager.getByRole('button', { name: 'Next' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText(/^26–\d+ of \d+$/)).toBeVisible()
  await expect(pager.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
  await pager.getByRole('button', { name: 'Previous' }).click()
  await expect(page.getByText(/^1–25 of \d+$/)).toBeVisible()

  // Edit
  await search(page, 'organizations', name)
  await page.getByRole('button', { name: `Edit ${name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Edit organization' })
  await expect(edit.getByLabel('Name')).toHaveValue(name)
  await edit.getByLabel('Industry (optional)').fill('Logistics')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  await expect(table(page, 'Organizations').getByRole('cell', { name: 'Logistics', exact: true })).toBeVisible()

  // Refresh
  await page.reload()
  await expect(page.getByRole('searchbox', { name: 'Search organizations' })).toHaveValue(name)
  await expect(rows(page, 'Organizations')).toHaveCount(1)
  await expect(table(page, 'Organizations').getByRole('cell', { name: 'Logistics', exact: true })).toBeVisible()
})

test('its page shows its contacts and deals, and Add contact there fills in the organization', async ({ page }) => {
  await page.goto('/organizations')
  await search(page, 'organizations', 'Northwind')
  await page.getByRole('link', { name: 'Northwind Logistics' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Northwind Logistics' })).toBeVisible()

  const contacts = page.getByRole('region', { name: 'Contacts' })
  const deals = page.getByRole('region', { name: 'Deals' })
  await expect(contacts.getByRole('link', { name: 'Ana Ruiz' })).toBeVisible()
  await expect(deals.getByRole('link', { name: 'Warehouse rollout' })).toBeVisible()

  await contacts.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add contact' })
  await expect(dialog.getByLabel('Organization (optional)')).toHaveText('Northwind Logistics')
  const name = unique('Rosa Lind')
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByRole('button', { name: 'Add contact' }).click()
  await expect(dialog).toBeHidden()
  await expect(contacts.getByRole('link', { name })).toBeVisible()
})

test('deleting an organization gives the counts, Cancel keeps it, and Delete removes its contacts and deals', async ({
  page,
  request,
}) => {
  const org = await makeOrganization(request, { name: unique('Delta Mills') })
  const ines = await makeContact(request, { name: unique('Ines Park'), organization_id: org.id })
  const omar = await makeContact(request, { name: unique('Omar Hale'), organization_id: org.id })
  const deal = await makeDeal(request, { name: unique('Mill refit'), organization_id: org.id, contact_id: ines.id })
  await makeActivity(request, { contact_id: omar.id })
  await makeActivity(request, { deal_id: deal.id })

  await page.goto(`/organizations/${org.id}`)
  const confirm = page.getByRole('alertdialog', { name: 'Delete organization' })
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(confirm).toContainText(
    `Delete ${org.name}? This also deletes 2 contacts, 1 deal and 2 activities. You can't undo this.`,
  )
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(confirm).toBeHidden()
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible()

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL('/organizations')
  await expect(toast(page, 'Organization deleted')).toBeVisible()

  await search(page, 'organizations', org.name)
  await expect(page.getByText(`No organizations match '${org.name}'`)).toBeVisible()
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Contacts' }).click()
  await search(page, 'contacts', ines.name)
  await expect(page.getByText(`No contacts match '${ines.name}'`)).toBeVisible()
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Deals' }).click()
  await search(page, 'deals', deal.name)
  await expect(page.getByText(`No deals match '${deal.name}'`)).toBeVisible()
})
