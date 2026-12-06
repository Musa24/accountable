import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Activity } from '../../api/types.ts'
import { META, renderWithApi } from '../../test/render.tsx'
import { Timeline } from './Timeline.tsx'

/** A time in December 2026 on this computer, as the API's UTC timestamp. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()

function activity(id: number, fields: Partial<Activity>): Activity {
  return {
    id,
    type: 'note',
    contact_id: null,
    contact_name: null,
    deal_id: 5,
    deal_name: 'Annual subscription, 40 seats',
    description: '',
    occurred_at: at(1, 9),
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: at(1, 9),
    updated_at: at(1, 9),
    ...fields,
  }
}

const CALL = activity(21, {
  type: 'call',
  description: 'Talked through the renewal terms',
  occurred_at: at(4, 14, 30),
  follow_up_date: '2026-12-08',
})
const MOVED = activity(22, {
  type: 'stage_change',
  description: 'Moved from Proposal to Negotiation',
  occurred_at: at(3, 11),
  from_stage: 'proposal',
  to_stage: 'negotiation',
})
const NOTE = activity(23, { description: 'Wants a three-year price', occurred_at: at(2, 10) })

/** The method and body of the request the fake backend is answering. */
function request(): { method: string; body: Partial<Activity> } {
  const init = vi.mocked(fetch).mock.lastCall?.[1]
  return { method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : {} }
}

type Options = { kind?: 'contact' | 'deal'; id?: number; failing?: number[] }

/**
 * Renders a timeline against a fake backend that keeps the entries newest first and changes them
 * when an activity is logged, saved or deleted. Saves and deletes of the `failing` ones get a 404.
 */
function renderTimeline(entries: Activity[], { kind = 'deal', id = 5, failing = [] }: Options = {}) {
  let stored = [...entries]
  let nextId = 100

  function change(entryId: number) {
    const { method, body } = request()
    if (method === 'DELETE') {
      stored = stored.filter((entry) => entry.id !== entryId)
      return null
    }
    stored = stored.map((entry) => (entry.id === entryId ? { ...entry, ...body } : entry))
    return stored.find((entry) => entry.id === entryId)
  }

  const changes = entries
    .filter((entry) => !failing.includes(entry.id))
    .map((entry) => [`/activities/${entry.id}`, () => change(entry.id)])

  return renderWithApi(
    <MemoryRouter>
      <Timeline kind={kind} id={id} />
    </MemoryRouter>,
    {
      '/meta': META,
      [`/${kind}s/${id}/timeline`]: (url: URL) => {
        const offset = Number(url.searchParams.get('offset'))
        const limit = Number(url.searchParams.get('limit'))
        return { items: stored.slice(offset, offset + limit), total: stored.length, offset, limit }
      },
      '/activities': () => {
        const added = activity(nextId++, request().body)
        stored = [added, ...stored]
        return added
      },
      ...Object.fromEntries(changes),
    },
    [[['meta'], META]],
  )
}

async function entries() {
  return within(await screen.findByRole('list', { name: 'Timeline entries' })).getAllByRole('listitem')
}

/** The request sent to this path with this method, with its body read. */
function sent(fetchMock: ReturnType<typeof renderTimeline>['fetchMock'], path: string, method: string) {
  const calls = fetchMock.mock.calls as unknown as [string, RequestInit | undefined][]
  const call = calls.find(([url, init]) => url === path && init?.method === method)
  return call && JSON.parse(String(call[1]?.body ?? 'null'))
}

describe('entries', () => {
  it('are newest first, each with its type, when it happened and its description', async () => {
    renderTimeline([CALL, MOVED, NOTE])
    const [call, moved, note] = await entries()

    expect(call).toHaveTextContent('Call')
    expect(call).toHaveTextContent('Dec 4, 2026, 2:30 PM')
    expect(call).toHaveTextContent('Talked through the renewal terms')
    expect(moved).toHaveTextContent('Moved from Proposal to Negotiation')
    expect(moved).toHaveTextContent('Dec 3, 2026, 11:00 AM')
    expect(note).toHaveTextContent('Note')
    expect(note).toHaveTextContent('Wants a three-year price')
  })

  it('can be edited and deleted, except stage changes', async () => {
    renderTimeline([CALL, MOVED, NOTE])
    const [call, moved] = await entries()

    expect(within(call).getByRole('button', { name: 'Edit call from Dec 4, 2026, 2:30 PM' })).toBeInTheDocument()
    expect(within(call).getByRole('button', { name: 'Delete call from Dec 4, 2026, 2:30 PM' })).toBeInTheDocument()
    expect(within(moved).queryByRole('button')).not.toBeInTheDocument()
  })

  it('show placeholders while loading, then say when nothing is logged', async () => {
    renderTimeline([])
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading' })).not.toBeInTheDocument()
  })

  it("on a contact's timeline, name the deal they came from, as a link", async () => {
    const onContact = activity(24, {
      contact_id: 7,
      contact_name: 'Ana Ruiz',
      deal_id: null,
      deal_name: null,
      description: 'Met at the trade show',
    })
    renderTimeline([CALL, onContact], { kind: 'contact', id: 7 })
    const [fromDeal, own] = await entries()

    expect(within(fromDeal).getByRole('link', { name: 'Annual subscription, 40 seats' })).toHaveAttribute(
      'href',
      '/deals/5',
    )
    expect(fromDeal).toHaveTextContent('on Annual subscription, 40 seats')
    expect(within(own).queryByRole('link')).not.toBeInTheDocument()
  })

  it("on a deal's timeline, don't name the deal", async () => {
    renderTimeline([CALL])
    const [call] = await entries()
    expect(within(call).queryByRole('link')).not.toBeInTheDocument()
  })
})

describe('follow-ups', () => {
  it('say how soon they are due, or how overdue, and the date once done', async () => {
    const overdue = activity(25, { description: 'Send the quote', follow_up_date: '2026-12-01' })
    const done = activity(26, { description: 'Book the demo', follow_up_date: '2026-11-28', done: true })
    renderTimeline([CALL, overdue, done])
    const [call, late, finished] = await entries()

    expect(call).toHaveTextContent('Follow-up: Tue, Dec 8')
    expect(within(call).getByRole('checkbox', { name: 'Done' })).not.toBeChecked()
    expect(late).toHaveTextContent('Follow-up: 4 days overdue')
    expect(finished).toHaveTextContent('Follow-up: Nov 28, 2026')
    expect(within(finished).getByRole('checkbox', { name: 'Done' })).toBeChecked()
  })

  it('are saved as done straight away when Done is ticked', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTimeline([CALL])
    const [call] = await entries()
    await user.click(within(call).getByRole('checkbox', { name: 'Done' }))

    await waitFor(() => expect(sent(fetchMock, '/api/activities/21', 'PATCH')).toEqual({ done: true }))
    const [after] = await entries()
    await waitFor(() => expect(within(after).getByRole('checkbox', { name: 'Done' })).toBeEnabled())
    expect(within(after).getByRole('checkbox', { name: 'Done' })).toBeChecked()
    expect(after).toHaveTextContent('Follow-up: Dec 8, 2026')
  })

  it('can be unticked', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTimeline([{ ...CALL, done: true }])
    const [call] = await entries()
    await user.click(within(call).getByRole('checkbox', { name: 'Done' }))

    await waitFor(() => expect(sent(fetchMock, '/api/activities/21', 'PATCH')).toEqual({ done: false }))
    await waitFor(() => expect(within(call).getByRole('checkbox', { name: 'Done' })).toBeEnabled())
    expect(within(call).getByRole('checkbox', { name: 'Done' })).not.toBeChecked()
  })

  it("go back and say why when Done can't be saved", async () => {
    const user = userEvent.setup()
    renderTimeline([CALL], { failing: [21] })
    const [call] = await entries()
    await user.click(within(call).getByRole('checkbox', { name: 'Done' }))

    expect(await screen.findByText("Couldn't save that. Not found")).toBeInTheDocument()
    expect(within(call).getByRole('checkbox', { name: 'Done' })).not.toBeChecked()
  })
})

describe('logging, editing and deleting', () => {
  it('logging an activity puts it at the top', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTimeline([CALL])
    const form = await screen.findByRole('form', { name: 'Log activity' })
    await user.type(within(form).getByLabelText('Description'), 'Sent the order form')
    await user.click(within(form).getByRole('button', { name: 'Log activity' }))

    expect(await screen.findByText('Note logged')).toBeInTheDocument()
    expect(sent(fetchMock, '/api/activities', 'POST')).toMatchObject({ deal_id: 5, description: 'Sent the order form' })
    await waitFor(async () => expect((await entries())[0]).toHaveTextContent('Sent the order form'))
  })

  it('Edit opens the entry in a form, and saving changes it in the timeline', async () => {
    const user = userEvent.setup()
    renderTimeline([CALL, NOTE])
    await user.click(await screen.findByRole('button', { name: 'Edit call from Dec 4, 2026, 2:30 PM' }))

    const dialog = screen.getByRole('dialog', { name: 'Edit call' })
    const description = within(dialog).getByLabelText('Description')
    expect(description).toHaveValue('Talked through the renewal terms')
    await user.clear(description)
    await user.type(description, 'Agreed the renewal terms')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Call saved')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(async () => expect((await entries())[0]).toHaveTextContent('Agreed the renewal terms'))
  })

  it('Delete asks first, then removes the entry and puts the focus on the list', async () => {
    const user = userEvent.setup()
    renderTimeline([CALL, NOTE])
    await user.click(await screen.findByRole('button', { name: 'Delete note from Dec 2, 2026, 10:00 AM' }))

    const dialog = screen.getByRole('alertdialog', { name: 'Delete note' })
    expect(dialog).toHaveTextContent("Delete this note? You can't undo this.")
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Note deleted')).toBeInTheDocument()
    await waitFor(async () => expect(await entries()).toHaveLength(1))
    await waitFor(() => expect(screen.getByRole('list', { name: 'Timeline entries' })).toHaveFocus())
    expect(screen.queryByText('Wants a three-year price')).not.toBeInTheDocument()
  })

  it('Cancel in the delete dialog keeps the entry', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderTimeline([CALL, NOTE])
    await user.click(await screen.findByRole('button', { name: 'Delete note from Dec 2, 2026, 10:00 AM' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await entries()).toHaveLength(2)
    expect(sent(fetchMock, '/api/activities/23', 'DELETE')).toBeUndefined()
  })

  it("says why when an entry can't be deleted, and keeps the dialog open", async () => {
    const user = userEvent.setup()
    renderTimeline([CALL, NOTE], { failing: [23] })
    await user.click(await screen.findByRole('button', { name: 'Delete note from Dec 2, 2026, 10:00 AM' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText("Couldn't delete it. Not found")).toBeInTheDocument()
    expect(screen.getByRole('alertdialog', { name: 'Delete note' })).toBeInTheDocument()
  })
})

describe('Show older', () => {
  const MANY = Array.from({ length: 35 }, (_, i) =>
    activity(200 + i, { description: `Note number ${i + 1}`, occurred_at: at(30 - Math.floor(i / 2), 9 + (i % 2)) }),
  )

  it('loads 30 more and moves the focus to the first of the older entries', async () => {
    const user = userEvent.setup()
    renderTimeline(MANY)
    expect(await entries()).toHaveLength(30)
    expect(screen.getByText('Showing 30 of 35')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show older' }))

    await waitFor(async () => expect(await entries()).toHaveLength(35))
    const older = (await entries())[30]
    expect(older).toHaveTextContent('Note number 31')
    await waitFor(() => expect(older).toHaveFocus())
    expect(screen.queryByRole('button', { name: 'Show older' })).not.toBeInTheDocument()
  })
})
