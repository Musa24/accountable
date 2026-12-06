import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Deal } from '../../api/types.ts'
import { META, page, renderWithApi } from '../../test/render.tsx'
import { DealFields, DealForm } from './DealForm.tsx'

const NORTHWIND = { id: 1, label: 'Northwind Logistics' }
const ANA = { id: 7, label: 'Ana Ruiz' }

const ORGANIZATIONS = [
  { id: 1, name: 'Northwind Logistics', industry: 'Logistics' },
  { id: 2, name: 'Calder Manufacturing', industry: 'Manufacturing' },
]
const CONTACTS: Record<string, { id: number; name: string; job_title: string }[]> = {
  '1': [{ id: 7, name: 'Ana Ruiz', job_title: 'Head of Operations' }],
  '2': [{ id: 9, name: 'Hannah Cole', job_title: 'Operations Analyst' }],
}

const answers = {
  '/organizations': page(ORGANIZATIONS),
  '/contacts': (url: URL) => page(CONTACTS[url.searchParams.get('organization_id') ?? ''] ?? []),
}

function renderForm(defaults = {}) {
  return renderWithApi(<DealFields meta={META} defaults={defaults} onClose={vi.fn()} />, answers)
}

const probability = () => screen.getByLabelText('Probability of close (%)')

describe('choosing a stage', () => {
  it('fills in its probability, which can then be changed', async () => {
    const user = userEvent.setup()
    renderForm({ organization: NORTHWIND })
    expect(probability()).toHaveValue('10')

    await user.selectOptions(screen.getByLabelText('Stage'), 'proposal')
    expect(probability()).toHaveValue('50')
    expect(probability()).not.toHaveAttribute('readonly')

    await user.clear(probability())
    await user.type(probability(), '60')
    expect(probability()).toHaveValue('60')

    await user.selectOptions(screen.getByLabelText('Stage'), 'negotiation')
    expect(probability()).toHaveValue('75')
  })

  it('Won or Lost fills in today and makes probability read-only', async () => {
    const user = userEvent.setup()
    renderForm({ organization: NORTHWIND })
    expect(screen.getByLabelText('Expected close date')).toHaveValue('2027-01-04')

    await user.selectOptions(screen.getByLabelText('Stage'), 'won')
    expect(probability()).toHaveValue('100')
    expect(probability()).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Close date')).toHaveValue('2026-12-05')
    expect(screen.getByText('Won is always 100%.')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Stage'), 'lost')
    expect(probability()).toHaveValue('0')
    expect(probability()).toHaveAttribute('readonly')

    // The date can still be changed before saving.
    await user.clear(screen.getByLabelText('Close date'))
    await user.type(screen.getByLabelText('Close date'), '2026-12-01')
    expect(screen.getByLabelText('Close date')).toHaveValue('2026-12-01')
  })
})

describe('the main contact', () => {
  it('is cleared when the organization changes', async () => {
    const user = userEvent.setup()
    renderForm({ organization: NORTHWIND, contact: ANA })
    expect(screen.getByLabelText('Main contact (optional)')).toHaveTextContent('Ana Ruiz')

    await user.click(screen.getByLabelText('Organization'))
    await user.click(await screen.findByRole('option', { name: /Calder Manufacturing/ }))

    expect(screen.getByLabelText('Organization')).toHaveTextContent('Calder Manufacturing')
    expect(screen.getByLabelText('Main contact (optional)')).toHaveTextContent('Choose a main contact')
  })

  it("lists only the organization's contacts", async () => {
    const user = userEvent.setup()
    renderForm({ organization: { id: 2, label: 'Calder Manufacturing' } })
    await user.click(screen.getByLabelText('Main contact (optional)'))
    expect(await screen.findByRole('option', { name: /Hannah Cole/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Ana Ruiz/ })).not.toBeInTheDocument()
  })

  it('waits for an organization', () => {
    renderForm()
    expect(screen.getByLabelText('Main contact (optional)')).toBeDisabled()
    expect(screen.getByLabelText('Main contact (optional)')).toHaveTextContent('Choose an organization first')
  })
})

it('shows the plain messages and focuses the first field with an error', async () => {
  const user = userEvent.setup()
  renderForm()
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(await screen.findByText('Enter a name')).toBeInTheDocument()
  expect(screen.getByLabelText('Organization')).toHaveAccessibleDescription('Choose an organization')
  expect(screen.getByText('Enter a whole number of dollars, 0 or more')).toBeInTheDocument()
  expect(screen.getByLabelText('Name')).toHaveFocus()
  expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
})

describe('editing', () => {
  const DEAL: Deal = {
    id: 5,
    name: 'Annual subscription, 40 seats',
    organization_id: 1,
    organization_name: 'Northwind Logistics',
    contact_id: null,
    contact_name: null,
    stage: 'negotiation',
    value: 48_000,
    probability: 75,
    expected_revenue: 36_000,
    close_date: '2027-01-20',
    late: false,
    days_late: 0,
    position: 1024,
    furthest_stage: 'negotiation',
    created_at: '2026-11-01T09:00:00Z',
    updated_at: '2026-12-05T11:00:00Z',
  }

  it('starts from the deal as it is now, not an older copy in the cache', async () => {
    // The deal was at Proposal when an earlier screen fetched it, and has since moved to Negotiation.
    const older = { ...DEAL, stage: 'proposal', probability: 50, furthest_stage: 'proposal' }
    renderWithApi(<DealForm id={5} onClose={vi.fn()} />, { ...answers, '/meta': META, '/deals/5': DEAL }, [
      [['meta'], META],
      [['deal', 5], older],
    ])
    expect(await screen.findByLabelText('Stage')).toHaveValue('negotiation')
    expect(probability()).toHaveValue('75')
  })

  it("says so when the deal can't be loaded, with nothing to save", async () => {
    // No answer for /deals/99: the fake API gives a 404, as for a deal deleted in another tab.
    renderWithApi(<DealForm id={99} onClose={vi.fn()} />, { ...answers, '/meta': META })
    expect(await screen.findByText('Not found')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })
})
