import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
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

type FetchMock = ReturnType<typeof renderWithApi>['fetchMock']

/** The saves the form sent: each one's method, address and body. */
function saves(fetchMock: FetchMock) {
  const calls = fetchMock.mock.calls as unknown as [string, RequestInit][]
  return calls
    .filter(([, init]) => init.method !== 'GET')
    .map(([url, init]) => ({ method: init.method, url, body: JSON.parse(String(init.body)) }))
}

/** The backend refusing saves (POST and PATCH) with these field errors. */
function refuseSaves(fetchMock: FetchMock, errors: Record<string, string>) {
  const answer = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation(async (input, init?: RequestInit) =>
    init?.method === 'POST' || init?.method === 'PATCH'
      ? new Response(JSON.stringify({ errors }), { status: 422 })
      : answer(input),
  )
}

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
    screen.getByText(
      'Ana Ruiz is the main contact on 1 deal with Northwind Logistics. That deal will have no main contact.',
    ),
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

describe('adding', () => {
  it('adds a lead at the organization it was added from, says so and closes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onSaved = vi.fn()
    const saved = { ...ANA, status: 'lead', cleared_deals: [] }
    const { fetchMock } = renderWithApi(
      <ContactForm organization={{ id: 1, label: 'Northwind Logistics' }} onClose={onClose} onSaved={onSaved} />,
      { ...answers, '/contacts': saved },
    )
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toHaveAccessibleDescription('A person you talk to.')
    expect(screen.getByLabelText('Organization (optional)')).toHaveTextContent('Northwind Logistics')
    expect(screen.getByLabelText('Status')).toHaveDisplayValue('Lead')

    await user.type(screen.getByLabelText('Name'), 'Ana Ruiz')
    await user.type(screen.getByLabelText('Email (optional)'), 'ana.ruiz@northwind.example')
    await user.click(screen.getByRole('button', { name: 'Add contact' }))

    expect(await screen.findByText('Contact saved')).toBeInTheDocument()
    expect(saves(fetchMock)).toEqual([
      {
        method: 'POST',
        url: '/api/contacts',
        body: {
          name: 'Ana Ruiz',
          email: 'ana.ruiz@northwind.example',
          phone: null,
          job_title: null,
          organization_id: 1,
          status: 'lead',
        },
      },
    ])
    expect(onSaved).toHaveBeenCalledWith(saved)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('starts with no organization when added from the contacts table', () => {
    renderWithApi(<ContactForm onClose={vi.fn()} />, answers)
    expect(screen.getByLabelText('Organization (optional)')).toHaveTextContent('Choose an organization')
  })

  it("refuses an email address that isn't one, and sends nothing", async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderWithApi(<ContactForm onClose={vi.fn()} />, answers)
    await user.type(screen.getByLabelText('Name'), 'Ana Ruiz')
    await user.type(screen.getByLabelText('Email (optional)'), 'ana at northwind')
    await user.click(screen.getByRole('button', { name: 'Add contact' }))

    const message = 'Enter an email address, like name@company.com'
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByLabelText('Email (optional)')).toHaveFocus()
    expect(screen.getByLabelText('Email (optional)')).toHaveAccessibleDescription(message)
    expect(saves(fetchMock)).toEqual([])
  })

  it("puts the backend's message under the organization it's about", async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderWithApi(
      <ContactForm organization={{ id: 1, label: 'Northwind Logistics' }} onClose={vi.fn()} />,
      answers,
    )
    // The organization was deleted in another tab.
    refuseSaves(fetchMock, { organization_id: "That organization doesn't exist" })

    await user.type(screen.getByLabelText('Name'), 'Ana Ruiz')
    await user.click(screen.getByRole('button', { name: 'Add contact' }))

    const organization = screen.getByLabelText('Organization (optional)')
    await waitFor(() => expect(organization).toHaveAccessibleDescription("That organization doesn't exist"))
    expect(organization).toHaveFocus()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('editing', () => {
  it('starts from the contact as they are, and saves the changes', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { fetchMock } = renderWithApi(<ContactForm id={7} onClose={onClose} />, {
      ...answers,
      '/contacts/7': ANA,
    })
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()

    expect(await screen.findByLabelText('Name')).toHaveValue('Ana Ruiz')
    expect(screen.getByRole('dialog', { name: 'Edit contact' })).toHaveAccessibleDescription(
      'Change the details of Ana Ruiz.',
    )
    expect(screen.getByLabelText('Email (optional)')).toHaveValue('ana.ruiz@northwind.example')
    expect(screen.getByLabelText('Phone (optional)')).toHaveValue('+1 555 0143')
    expect(screen.getByLabelText('Status')).toHaveDisplayValue('Customer')
    expect(screen.getByLabelText('Organization (optional)')).toHaveTextContent('Northwind Logistics')

    await user.clear(screen.getByLabelText('Job title (optional)'))
    await user.type(screen.getByLabelText('Job title (optional)'), 'COO')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(saves(fetchMock)).toEqual([
      {
        method: 'PATCH',
        url: '/api/contacts/7',
        body: {
          name: 'Ana Ruiz',
          email: 'ana.ruiz@northwind.example',
          phone: '+1 555 0143',
          job_title: 'COO',
          organization_id: 1,
          status: 'customer',
        },
      },
    ])
  })

  it('starts blank where the contact has nothing, and keeps them at no organization', async () => {
    const user = userEvent.setup()
    const lead = {
      ...ANA,
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      organization_name: null,
      deal_count: 0,
    }
    const { fetchMock } = renderWithApi(<ContactFields initial={lead} onClose={vi.fn()} />, answers)
    expect(screen.getByLabelText('Email (optional)')).toHaveValue('')
    expect(screen.getByLabelText('Phone (optional)')).toHaveValue('')
    expect(screen.getByLabelText('Job title (optional)')).toHaveValue('')
    expect(screen.getByLabelText('Organization (optional)')).toHaveTextContent('Choose an organization')

    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(saves(fetchMock)).toHaveLength(1))
    expect(saves(fetchMock)[0].body).toMatchObject({ email: null, organization_id: null })
  })

  it("says so when the contact can't be loaded, with nothing to save", async () => {
    renderWithApi(<ContactForm id={99} onClose={vi.fn()} />, answers)
    expect(await screen.findByText('Not found')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })
})
