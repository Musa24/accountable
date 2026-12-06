import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { ContactDetail } from '../../api/types.ts'
import { page, renderWithApi } from '../../test/render.tsx'
import { ContactFields, ContactForm } from './ContactForm.tsx'

const ANA: ContactDetail = {
  id: 7,
  name: 'Ana Ruiz',
  email: 'ana.ruiz@northwind.example',
  phone: '+1 555 0143',
  job_title: 'Head of Operations',
  organization_id: 1,
  organization_name: 'Northwind Logistics',
  status: 'customer',
  deal_count: 2,
  created_at: '2026-01-10T09:00:00Z',
  updated_at: '2026-01-10T09:00:00Z',
}

const answers = {
  '/organizations': page([
    { id: 1, name: 'Northwind Logistics', industry: 'Logistics' },
    { id: 2, name: 'Calder Manufacturing', industry: 'Manufacturing' },
  ]),
}

const WARNING =
  'Ana Ruiz is the main contact on 2 deals with Northwind Logistics. Those deals will have no main contact.'

async function chooseOrganization(name: RegExp) {
  const user = userEvent.setup()
  await user.click(screen.getByLabelText('Organization (optional)'))
  await user.click(await screen.findByRole('option', { name }))
}

it('warns when the organization changes', async () => {
  renderWithApi(<ContactFields initial={ANA} onClose={vi.fn()} />, answers)
  expect(screen.queryByText(WARNING)).not.toBeInTheDocument()

  await chooseOrganization(/Calder Manufacturing/)
  expect(screen.getByText(WARNING)).toBeInTheDocument()

  await chooseOrganization(/Northwind Logistics/)
  expect(screen.queryByText(WARNING)).not.toBeInTheDocument()

  await chooseOrganization(/No organization/)
  expect(screen.getByText(WARNING)).toBeInTheDocument()
})

it('says nothing when the contact is no deal’s main contact', async () => {
  renderWithApi(<ContactFields initial={{ ...ANA, deal_count: 0 }} onClose={vi.fn()} />, answers)
  await chooseOrganization(/Calder Manufacturing/)
  expect(screen.queryByText(/main contact on/)).not.toBeInTheDocument()
})

it('uses the singular for one deal', async () => {
  renderWithApi(<ContactFields initial={{ ...ANA, deal_count: 1 }} onClose={vi.fn()} />, answers)
  await chooseOrganization(/Calder Manufacturing/)
  expect(
    screen.getByText('Ana Ruiz is the main contact on 1 deal with Northwind Logistics. That deal will have no main contact.'),
  ).toBeInTheDocument()
})

it('warns from the contact as they are now, not an older copy in the cache', async () => {
  // When an earlier screen fetched Ana she was no deal's main contact; she is now, on 2 deals.
  renderWithApi(<ContactForm id={7} onClose={vi.fn()} />, { ...answers, '/contacts/7': ANA }, [
    [['contact', 7], { ...ANA, deal_count: 0 }],
  ])
  await screen.findByLabelText('Organization (optional)')
  await chooseOrganization(/Calder Manufacturing/)
  expect(screen.getByText(WARNING)).toBeInTheDocument()
})
