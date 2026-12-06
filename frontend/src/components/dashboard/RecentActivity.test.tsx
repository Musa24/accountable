import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it } from 'vitest'
import type { Activity } from '../../api/types.ts'
import { RecentActivity } from './RecentActivity.tsx'

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

const BLANK: Activity = {
  id: 0,
  type: 'note',
  contact_id: null,
  contact_name: null,
  deal_id: null,
  deal_name: null,
  description: '',
  occurred_at: minutesAgo(0),
  follow_up_date: null,
  done: false,
  from_stage: null,
  to_stage: null,
  created_at: minutesAgo(0),
  updated_at: minutesAgo(0),
}

const CALL: Activity = {
  ...BLANK,
  id: 1,
  type: 'call',
  contact_id: 7,
  contact_name: 'Ana Ruiz',
  description: 'Talked through the renewal terms',
}

const MOVED: Activity = {
  ...BLANK,
  id: 2,
  type: 'stage_change',
  deal_id: 5,
  deal_name: 'Annual subscription, 40 seats',
  description: 'Moved from Proposal to Negotiation',
  occurred_at: minutesAgo(120),
  from_stage: 'proposal',
  to_stage: 'negotiation',
}

function renderRecent(items: Activity[]) {
  render(
    <MemoryRouter>
      <RecentActivity items={items} />
    </MemoryRouter>,
  )
  return screen.getByRole('region', { name: 'Recent activity' })
}

it('shows each entry with the record it is on, as a link, and how long ago it was', () => {
  const panel = renderRecent([CALL, MOVED])
  const [call, moved] = within(panel).getAllByRole('listitem')

  expect(call).toHaveTextContent('Talked through the renewal terms')
  expect(within(call).getByRole('link', { name: 'Ana Ruiz' })).toHaveAttribute('href', '/contacts/7')
  expect(within(call).getByText('Just now')).toHaveAttribute('datetime', CALL.occurred_at)

  expect(moved).toHaveTextContent('Moved from Proposal to Negotiation')
  expect(within(moved).getByRole('link', { name: 'Annual subscription, 40 seats' })).toHaveAttribute('href', '/deals/5')
  expect(within(moved).getByText('2 hours ago')).toHaveAttribute('datetime', MOVED.occurred_at)
})

it('says when nothing has been logged', () => {
  const panel = renderRecent([])
  expect(within(panel).getByText('Nothing logged yet.')).toBeInTheDocument()
})
