import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Organization } from '../../api/types.ts'
import { renderWithApi } from '../../test/render.tsx'
import { OrganizationForm } from './OrganizationForm.tsx'

const NORTHWIND: Organization = {
  id: 3,
  name: 'Northwind Logistics',
  website: 'https://northwind.example',
  industry: 'Logistics',
  contact_count: 4,
  open_deal_count: 3,
  open_pipeline: 120_000,
  notes: 'Prefers calls in the morning.',
  expected_revenue: 60_000,
  won_to_date: 48_000,
  created_at: '2026-01-10T09:00:00Z',
  updated_at: '2026-12-01T09:00:00Z',
}

const answers = {
  '/industries': ['Logistics', 'Manufacturing'],
  '/organizations': NORTHWIND,
  '/organizations/3': NORTHWIND,
}

type FetchMock = ReturnType<typeof renderWithApi>['fetchMock']

/** The saves the form sent: each one's method, address and body. */
function saves(fetchMock: FetchMock) {
  const calls = fetchMock.mock.calls as unknown as [string, RequestInit][]
  return calls
    .filter(([, init]) => init.method !== 'GET')
    .map(([url, init]) => ({ method: init.method, url, body: JSON.parse(String(init.body)) }))
}

function renderForm(id?: number) {
  const onClose = vi.fn()
  const onSaved = vi.fn()
  const { fetchMock } = renderWithApi(<OrganizationForm id={id} onClose={onClose} onSaved={onSaved} />, answers)
  return { onClose, onSaved, fetchMock, user: userEvent.setup() }
}

describe('adding', () => {
  it('saves the organization with blank fields left empty, says so and closes', async () => {
    const { onClose, onSaved, fetchMock, user } = renderForm()
    expect(screen.getByRole('dialog', { name: 'Add organization' })).toHaveAccessibleDescription(
      'A company you sell to.',
    )

    await user.type(screen.getByLabelText('Name'), 'Northwind Logistics')
    await user.type(screen.getByLabelText('Website (optional)'), 'northwind.example')
    await user.click(screen.getByRole('button', { name: 'Add organization' }))

    expect(await screen.findByText('Organization saved')).toBeInTheDocument()
    expect(saves(fetchMock)).toEqual([
      {
        method: 'POST',
        url: '/api/organizations',
        body: { name: 'Northwind Logistics', website: 'northwind.example', industry: null, notes: null },
      },
    ])
    expect(onSaved).toHaveBeenCalledWith(NORTHWIND)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('suggests the industries already in use', async () => {
    renderForm()
    const industry = screen.getByLabelText('Industry (optional)') as HTMLInputElement
    await waitFor(() =>
      expect(Array.from(industry.list!.options, (option) => option.value)).toEqual(['Logistics', 'Manufacturing']),
    )
  })

  it('needs a name, and sends nothing without one', async () => {
    const { onClose, fetchMock, user } = renderForm()
    await user.click(screen.getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name')
    expect(saves(fetchMock)).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
  })

  it("says when the server isn't responding, and stays open", async () => {
    const { onClose, fetchMock, user } = renderForm()
    const answer = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((input, init?: RequestInit) =>
      init?.method === 'POST' ? Promise.reject(new TypeError('Failed to fetch')) : answer(input),
    )

    await user.type(screen.getByLabelText('Name'), 'Northwind Logistics')
    await user.click(screen.getByRole('button', { name: 'Add organization' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Accountable's server isn't responding.")
    expect(screen.getByRole('button', { name: 'Add organization' })).toBeEnabled()
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('editing', () => {
  it('starts from the organization as it is, and saves the changes', async () => {
    const { onClose, fetchMock, user } = renderForm(3)
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()

    expect(await screen.findByLabelText('Name')).toHaveValue('Northwind Logistics')
    expect(screen.getByRole('dialog', { name: 'Edit organization' })).toHaveAccessibleDescription(
      'Change the details of Northwind Logistics.',
    )
    expect(screen.getByLabelText('Website (optional)')).toHaveValue('https://northwind.example')
    expect(screen.getByLabelText('Industry (optional)')).toHaveValue('Logistics')

    await user.clear(screen.getByLabelText('Notes (optional)'))
    await user.type(screen.getByLabelText('Notes (optional)'), 'Prefers email.')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(saves(fetchMock)).toEqual([
      {
        method: 'PATCH',
        url: '/api/organizations/3',
        body: {
          name: 'Northwind Logistics',
          website: 'https://northwind.example',
          industry: 'Logistics',
          notes: 'Prefers email.',
        },
      },
    ])
  })

  it('starts blank where the organization has nothing', async () => {
    renderWithApi(<OrganizationForm id={3} onClose={vi.fn()} />, {
      '/organizations/3': { ...NORTHWIND, website: null, industry: null, notes: null },
    })
    expect(await screen.findByLabelText('Website (optional)')).toHaveValue('')
    expect(screen.getByLabelText('Industry (optional)')).toHaveValue('')
    expect(screen.getByLabelText('Notes (optional)')).toHaveValue('')
  })

  it("says so when the organization can't be loaded, with nothing to save", async () => {
    renderForm(99)
    expect(await screen.findByText('Not found')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })
})
