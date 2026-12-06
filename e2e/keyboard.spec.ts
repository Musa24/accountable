import type { Locator, Page } from '@playwright/test'
import { makeDeal, makeOrganization, unique } from './api.ts'
import { announcement, boardData, card, columnOf, dealData, namesIn } from './board.ts'
import { expect, test } from './fixtures.ts'
import { rows, table, toast } from './tables.ts'

/** Presses Tab until `target` has the focus, as someone using the keyboard would. */
async function tabTo(page: Page, target: Locator, max = 80) {
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  await expect(target).toBeFocused()
}

/** Tabs a number of times and checks the focus never leaves `dialog`. */
async function expectFocusTrapped(page: Page, dialog: Locator, presses: number) {
  for (let i = 0; i < presses; i += 1) {
    await page.keyboard.press(i % 3 === 2 ? 'Shift+Tab' : 'Tab')
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true)
  }
}

test.describe('pipeline with the keyboard', () => {
  test('Tab to a card, Space, arrows across and within columns, Space: it lands there and stays after a refresh', async ({
    page,
    request,
  }) => {
    const organization = await makeOrganization(request, { name: unique('Keyway Freight') })
    const deal = await makeDeal(request, {
      name: unique('Keyboard move'),
      organization_id: organization.id,
      stage: 'qualified',
    })
    const before = await boardData(request)
    const qualified = columnOf(before, 'qualified').count
    const proposal = columnOf(before, 'proposal').count
    expect(proposal).toBeGreaterThan(1)

    await page.goto('/pipeline')
    // A new deal is the first card in its column, straight after the column's Add deal button.
    await page.getByRole('button', { name: 'Add deal at Qualified' }).focus()
    await page.keyboard.press('Tab')
    await expect(card(page, deal.name)).toBeFocused()

    await page.keyboard.press('Space')
    await expect(announcement(page)).toHaveText(`Picked up ${deal.name}. Qualified, position 1 of ${qualified}.`)
    await page.keyboard.press('ArrowRight')
    await expect(announcement(page)).toHaveText(`Proposal, position 1 of ${proposal + 1}.`)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    await expect(announcement(page)).toHaveText(`Proposal, position 2 of ${proposal + 1}.`)
    await expect(card(page, deal.name)).toBeFocused()
    await page.keyboard.press('Space')
    await expect(announcement(page)).toHaveText(`Dropped ${deal.name}. Proposal, position 2 of ${proposal + 1}.`)
    await expect(card(page, deal.name)).toBeFocused()

    await expect.poll(async () => (await dealData(request, deal.id)).stage).toBe('proposal')
    expect((await namesIn(page, 'Proposal'))[1]).toBe(deal.name)
    await page.reload()
    await expect(card(page, deal.name)).toBeVisible()
    expect((await namesIn(page, 'Proposal'))[1]).toBe(deal.name)
    expect(await namesIn(page, 'Qualified')).not.toContain(deal.name)
  })

  test('Escape cancels a move: the card goes back and nothing is saved', async ({ page, request }) => {
    const organization = await makeOrganization(request, { name: unique('Keyway Freight') })
    const deal = await makeDeal(request, {
      name: unique('Keyboard cancel'),
      organization_id: organization.id,
      stage: 'negotiation',
    })
    const negotiation = columnOf(await boardData(request), 'negotiation').count
    const moves: string[] = []
    page.on('request', (r) => {
      if (r.url().includes('/move')) moves.push(r.url())
    })

    await page.goto('/pipeline')
    await card(page, deal.name).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowDown')
    await expect(announcement(page)).toHaveText(/^Proposal, position 2 of/)
    expect(await namesIn(page, 'Negotiation')).not.toContain(deal.name)
    await page.keyboard.press('Escape')
    await expect(announcement(page)).toHaveText(
      `Move cancelled. ${deal.name} is back in Negotiation, position 1 of ${negotiation}.`,
    )
    expect((await namesIn(page, 'Negotiation'))[0]).toBe(deal.name)
    expect(await namesIn(page, 'Proposal')).not.toContain(deal.name)

    await page.reload()
    expect((await namesIn(page, 'Negotiation'))[0]).toBe(deal.name)
    expect(moves).toEqual([])
    expect((await dealData(request, deal.id)).stage).toBe('negotiation')
  })

  test('Enter opens the deal', async ({ page, request }) => {
    const organization = await makeOrganization(request, { name: unique('Keyway Freight') })
    const deal = await makeDeal(request, { name: unique('Keyboard open'), organization_id: organization.id })
    await page.goto('/pipeline')
    await card(page, deal.name).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(`/deals/${deal.id}`)
    await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
  })
})

test.describe('records with the keyboard', () => {
  test('add, edit and delete an organization with the keyboard alone', async ({ page }) => {
    const name = unique('Tabbed Mills')
    await page.goto('/organizations')
    await expect(rows(page, 'Organizations').first()).toBeVisible()
    const addButton = page.getByRole('button', { name: 'Add organization' })
    await tabTo(page, addButton)

    // Escape closes an untouched form and gives the focus back to the button.
    await page.keyboard.press('Enter')
    const add = page.getByRole('dialog', { name: 'Add organization' })
    await expect(add.getByLabel('Name')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(add).toBeHidden()
    await expect(addButton).toBeFocused()

    // Add: the focus stays inside the dialog however far you Tab.
    await page.keyboard.press('Enter')
    await expect(add.getByLabel('Name')).toBeFocused()
    await page.keyboard.type(name)
    await expectFocusTrapped(page, add, 12)
    await tabTo(page, add.getByRole('button', { name: 'Add organization' }))
    await page.keyboard.press('Enter')
    await expect(add).toBeHidden()
    await expect(toast(page, 'Organization saved')).toBeVisible()
    await expect(addButton).toBeFocused()

    // "/" puts the cursor in the search box.
    await page.keyboard.press('/')
    const box = page.getByRole('searchbox', { name: 'Search organizations' })
    await expect(box).toBeFocused()
    await page.keyboard.type(name)
    await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(name)
    await expect(rows(page, 'Organizations')).toHaveCount(1)

    // Edit.
    const editButton = page.getByRole('button', { name: `Edit ${name}` })
    await tabTo(page, editButton)
    await page.keyboard.press('Enter')
    const edit = page.getByRole('dialog', { name: 'Edit organization' })
    await expect(edit.getByLabel('Name')).toHaveValue(name)
    await expect(edit.getByLabel('Name')).toBeFocused()
    await tabTo(page, edit.getByLabel('Industry (optional)'))
    await page.keyboard.type('Textiles')
    await tabTo(page, edit.getByRole('button', { name: 'Save' }))
    await page.keyboard.press('Enter')
    await expect(edit).toBeHidden()
    // The toast from adding may still be showing.
    await expect(toast(page, 'Organization saved').last()).toBeVisible()
    await expect(table(page, 'Organizations').getByRole('cell', { name: 'Textiles', exact: true })).toBeVisible()
    await expect(editButton).toBeFocused()

    // Delete: Cancel has the focus first; Escape closes and gives the focus back.
    const deleteButton = page.getByRole('button', { name: `Delete ${name}` })
    await page.keyboard.press('Tab')
    await expect(deleteButton).toBeFocused()
    await page.keyboard.press('Enter')
    const confirm = page.getByRole('alertdialog', { name: 'Delete organization' })
    await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await expectFocusTrapped(page, confirm, 5)
    await page.keyboard.press('Escape')
    await expect(confirm).toBeHidden()
    await expect(deleteButton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await tabTo(page, confirm.getByRole('button', { name: 'Delete' }))
    await page.keyboard.press('Enter')
    await expect(toast(page, 'Organization deleted')).toBeVisible()
    await expect(rows(page, 'Organizations')).toHaveCount(0)
    // Its row and the table have gone, so the focus goes to the search box rather than the top of the page.
    await expect(box).toBeFocused()
  })

  test('after deleting a row with the keyboard, the focus goes to the table', async ({ page, request }) => {
    const prefix = unique('Tabby Weavers')
    await makeOrganization(request, { name: `${prefix} North` })
    await makeOrganization(request, { name: `${prefix} South` })
    await page.goto(`/organizations?q=${encodeURIComponent(prefix)}`)
    await expect(rows(page, 'Organizations')).toHaveCount(2)

    await tabTo(page, page.getByRole('button', { name: `Delete ${prefix} North` }))
    await page.keyboard.press('Enter')
    const confirm = page.getByRole('alertdialog', { name: 'Delete organization' })
    await tabTo(page, confirm.getByRole('button', { name: 'Delete' }))
    await page.keyboard.press('Enter')
    await expect(toast(page, 'Organization deleted')).toBeVisible()
    await expect(rows(page, 'Organizations')).toHaveCount(1)
    await expect(table(page, 'Organizations')).toBeFocused()
    // The next Tab carries on inside the table.
    await page.keyboard.press('Tab')
    expect(await table(page, 'Organizations').evaluate((element) => element.contains(document.activeElement))).toBe(
      true,
    )
  })

  test('sort headings work with Enter', async ({ page }) => {
    await page.goto('/contacts')
    await expect(rows(page, 'Contacts').first()).toBeVisible()
    const heading = table(page, 'Contacts').getByRole('columnheader', { name: 'Job title', exact: true })
    await tabTo(page, heading.getByRole('button'))
    await page.keyboard.press('Enter')
    await expect(heading).toHaveAttribute('aria-sort', 'ascending')
    await expect(page).toHaveURL(/sort=job_title/)
    await page.keyboard.press('Enter')
    await expect(heading).toHaveAttribute('aria-sort', 'descending')
    await expect(page).toHaveURL(/order=desc/)
    await expect(heading.getByRole('button')).toBeFocused()
  })

  test('a picker works with typing, the arrow keys and Enter', async ({ page, request }) => {
    const stem = unique('Arrowfield')
    await makeOrganization(request, { name: `${stem} Alpha` })
    await makeOrganization(request, { name: `${stem} Beta` })

    await page.goto('/contacts')
    await expect(rows(page, 'Contacts').first()).toBeVisible()
    await tabTo(page, page.getByRole('button', { name: 'Add contact' }))
    await page.keyboard.press('Enter')
    const add = page.getByRole('dialog', { name: 'Add contact' })
    await expect(add.getByLabel('Name')).toBeFocused()
    await page.keyboard.type(unique('Pia Keyes'))

    const picker = add.getByLabel('Organization (optional)')
    await tabTo(page, picker)
    await page.keyboard.press('Enter')
    await expect(page.getByPlaceholder('Type to search')).toBeFocused()
    await page.keyboard.type(stem)
    const alpha = page.getByRole('option', { name: `${stem} Alpha` })
    const beta = page.getByRole('option', { name: `${stem} Beta` })
    // Until the search answers, the list still shows the organizations from A: wait for the matches.
    await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(3)
    // "No organization" comes first, then the matches.
    await expect(page.getByRole('option', { name: 'No organization' })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await expect(alpha).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await expect(beta).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowUp')
    await expect(alpha).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(picker).toHaveText(`${stem} Beta`)
    await expect(picker).toBeFocused()
  })

  test('arrow keys used before the search answers: an option is still highlighted when it does', async ({
    page,
    request,
  }) => {
    const stem = unique('Arrowfield')
    // First from A to Z, so it's what ArrowDown reaches in the list from before the search.
    const first = await makeOrganization(request, { name: unique('Aaron Mills') })
    await makeOrganization(request, { name: `${stem} Alpha` })

    let answer = () => {}
    const answered = new Promise<void>((resolve) => (answer = resolve))
    // A RegExp, not a function: Playwright can't run a function in the browser, so it would stop every
    // request the page makes (about 230 dev server modules) and ask this process about each one.
    await page.route(/\/api\/organizations\?/, async (route) => {
      if (new URL(route.request().url()).searchParams.get('q') !== stem) return route.fallback()
      await answered
      await route.continue()
    })
    await page.goto('/contacts')
    await page.getByRole('button', { name: 'Add contact' }).click()
    const add = page.getByRole('dialog', { name: 'Add contact' })
    const picker = add.getByLabel('Organization (optional)')
    await picker.click()
    await expect(page.getByRole('option', { name: first.name })).toBeVisible()
    await page.getByPlaceholder('Type to search').pressSequentially(stem)
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('option', { name: first.name })).toHaveAttribute('aria-selected', 'true')

    answer()
    await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(2)
    await expect(page.getByRole('option', { name: 'No organization' })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(picker).toHaveText(`${stem} Alpha`)
  })
})
