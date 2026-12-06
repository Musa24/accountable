import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useDashboard } from '../../api/hooks.ts'
import type { FollowUp } from '../../api/types.ts'
import { renderWithApi } from '../../test/render.tsx'
import { FollowUps } from './FollowUps.tsx'

const TODAY = '2026-12-05'

function followUp(id: number, description: string, date: string, dueIn: number, on: Partial<FollowUp> = {}): FollowUp {
  return {
    id,
    type: 'call',
    contact_id: 7,
    contact_name: 'Ana Ruiz',
    deal_id: null,
    deal_name: null,
    description,
    occurred_at: '2026-11-20T10:00:00Z',
    follow_up_date: date,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: '2026-11-20T10:00:00Z',
    updated_at: '2026-11-20T10:00:00Z',
    due_in: dueIn,
    ...on,
  }
}

const QUOTE = followUp(1, 'Send the revised quote', '2026-12-01', -4, {
  contact_id: null,
  contact_name: null,
  deal_id: 5,
  deal_name: 'Annual subscription, 40 seats',
})
const SEATS = followUp(2, 'Call Ana about seats', '2026-12-05', 0)
const CONTRACT = followUp(3, 'Email the contract', '2026-12-06', 1)
const TRIAL = followUp(4, 'Check in after the trial', '2026-12-10', 5)

/** As on the dashboard: fetched, and fetched again after a change. */
function DashboardFollowUps() {
  const dashboard = useDashboard()
  return dashboard.data ? <FollowUps followUps={dashboard.data.follow_ups} today={dashboard.data.today} /> : null
}

/**
 * A fake backend where ticking Done takes the follow-up off the dashboard, as the real one does.
 * Saves for the `failing` ones get a 404.
 */
function renderFollowUps(items: FollowUp[], failing: number[] = []) {
  let open = items
  const saves = items
    .filter((item) => !failing.includes(item.id))
    .map((item) => [
      `/activities/${item.id}`,
      () => {
        open = open.filter((other) => other.id !== item.id)
        return { ...item, done: true }
      },
    ])
  return renderWithApi(
    <MemoryRouter>
      <DashboardFollowUps />
    </MemoryRouter>,
    {
      '/dashboard': () => ({
        today: TODAY,
        follow_ups: { overdue: open.filter((f) => f.due_in < 0), due_soon: open.filter((f) => f.due_in >= 0) },
      }),
      ...Object.fromEntries(saves),
    },
  )
}

const doneBox = (description: string) => screen.getByRole('checkbox', { name: `Done: ${description}` })

describe('the list', () => {
  it('shows overdue follow-ups first, then those due soon, each with when it is due and its record', async () => {
    renderFollowUps([QUOTE, SEATS, CONTRACT, TRIAL])

    const overdue = await screen.findByRole('list', { name: 'Overdue' })
    const [quote] = within(overdue).getAllByRole('listitem')
    expect(quote).toHaveTextContent('Send the revised quote')
    expect(quote).toHaveTextContent('4 days overdue')
    expect(within(quote).getByRole('link', { name: 'Annual subscription, 40 seats' })).toHaveAttribute(
      'href',
      '/deals/5',
    )

    const soon = screen.getByRole('list', { name: 'Due in the next 7 days' })
    const items = within(soon).getAllByRole('listitem')
    const expected = [
      ['Call Ana about seats', 'Today'],
      ['Email the contract', 'Tomorrow'],
      ['Check in after the trial', 'Thu, Dec 10'],
    ]
    expect(items).toHaveLength(expected.length)
    for (const [i, [description, due]] of expected.entries()) {
      expect(items[i]).toHaveTextContent(description)
      expect(items[i]).toHaveTextContent(due)
    }
    expect(within(items[0]).getByRole('link', { name: 'Ana Ruiz' })).toHaveAttribute('href', '/contacts/7')
    expect(screen.getByText('4 to do')).toBeInTheDocument()
  })

  it('leaves out a group with nothing in it', async () => {
    renderFollowUps([SEATS])
    expect(await screen.findByRole('list', { name: 'Due in the next 7 days' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Overdue' })).not.toBeInTheDocument()
  })

  it('says when there is nothing to follow up', async () => {
    renderFollowUps([])
    expect(await screen.findByText('Nothing to follow up in the next 7 days.')).toBeInTheDocument()
    expect(screen.getByText('0 to do')).toBeInTheDocument()
  })
})

describe('ticking Done', () => {
  it('saves it as done and says so', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderFollowUps([QUOTE, SEATS])
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Send the revised quote' }))

    expect(await screen.findByText('Follow-up done')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/activities/1',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ done: true }) }),
    )
  })

  it('takes it off the list and moves the focus to the next one', async () => {
    const user = userEvent.setup()
    renderFollowUps([QUOTE, SEATS, CONTRACT])
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Send the revised quote' }))

    await waitFor(() => expect(screen.queryByText('Send the revised quote')).not.toBeInTheDocument())
    expect(doneBox('Call Ana about seats')).toHaveFocus()
    expect(screen.getByText('2 to do')).toBeInTheDocument()
  })

  it('moves the focus to the one before when the last one is done', async () => {
    const user = userEvent.setup()
    renderFollowUps([SEATS, CONTRACT, TRIAL])
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Check in after the trial' }))

    await waitFor(() => expect(screen.queryByText('Check in after the trial')).not.toBeInTheDocument())
    expect(doneBox('Email the contract')).toHaveFocus()
  })

  it('moves the focus to the count when none are left', async () => {
    const user = userEvent.setup()
    renderFollowUps([SEATS])
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Call Ana about seats' }))

    expect(await screen.findByText('Nothing to follow up in the next 7 days.')).toBeInTheDocument()
    expect(screen.getByText('0 to do')).toHaveFocus()
  })

  it("unticks it and says why when it can't be saved", async () => {
    const user = userEvent.setup()
    renderFollowUps([QUOTE, SEATS], [1])
    await user.click(await screen.findByRole('checkbox', { name: 'Done: Send the revised quote' }))

    expect(await screen.findByText("Couldn't save that. Not found")).toBeInTheDocument()
    expect(doneBox('Send the revised quote')).not.toBeChecked()
    expect(doneBox('Send the revised quote')).toBeEnabled()
  })
})
