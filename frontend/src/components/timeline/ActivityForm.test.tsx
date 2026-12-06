import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Activity } from '../../api/types.ts'
import type { LoggedType } from '../../lib/timeline.ts'
import { renderWithApi } from '../../test/render.tsx'
import { ActivityForm, EditActivity } from './ActivityForm.tsx'

const OPENED = new Date(2026, 11, 5, 9, 0) // 9:00 AM on this computer
const LATER = new Date(2026, 11, 5, 9, 40, 20) // 40 minutes later, after a call

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(OPENED)
})

afterEach(() => {
  vi.useRealTimers()
})

function renderForm() {
  const logged = { id: 1, type: 'call', deal_id: 5 }
  return renderWithApi(<ActivityForm on={{ deal_id: 5 }} />, { '/activities': logged })
}

/** The body of the POST that logged the activity. */
function sent(fetchMock: ReturnType<typeof renderForm>['fetchMock']) {
  const calls = fetchMock.mock.calls as unknown as [string, RequestInit | undefined][]
  const post = calls.find(([, init]) => init?.method === 'POST')
  return JSON.parse(String(post![1]!.body))
}

/** The backend refusing saves (POST and PATCH) with these field errors. */
function refuseSaves(fetchMock: ReturnType<typeof renderForm>['fetchMock'], errors: Record<string, string>) {
  const answer = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation(async (input, init?: RequestInit) =>
    init?.method === 'POST' || init?.method === 'PATCH'
      ? new Response(JSON.stringify({ errors }), { status: 422 })
      : answer(input),
  )
}

it('logs the time it was saved when "When" is left alone, and keeps the field showing now', async () => {
  const { fetchMock } = renderForm()
  expect(screen.getByLabelText('When')).toHaveValue('2026-12-05T09:00')

  vi.setSystemTime(LATER)
  await act(() => vi.advanceTimersByTimeAsync(30_000))
  expect(screen.getByLabelText('When')).toHaveValue('2026-12-05T09:40')

  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.type(screen.getByLabelText('Description'), 'Talked about seats')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/activities', expect.anything()))
  // To the second, so it sorts after a stage change made earlier in the same minute.
  expect(new Date(sent(fetchMock).occurred_at).getTime()).toBeGreaterThanOrEqual(LATER.getTime() + 30_000)
})

it('keeps a time the salesperson chose', async () => {
  const { fetchMock } = renderForm()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.clear(screen.getByLabelText('When'))
  await user.type(screen.getByLabelText('When'), '2026-12-04T15:30')
  vi.setSystemTime(LATER)
  await act(() => vi.advanceTimersByTimeAsync(30_000))
  expect(screen.getByLabelText('When')).toHaveValue('2026-12-04T15:30')

  await user.type(screen.getByLabelText('Description'), 'Called back')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/activities', expect.anything()))
  expect(sent(fetchMock).occurred_at).toBe(new Date(2026, 11, 4, 15, 30).toISOString())
})

it('logs a call, says so, and clears the form for the next one', async () => {
  const { fetchMock } = renderForm()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(screen.getByLabelText('Call'))
  await user.type(screen.getByLabelText('Description'), 'Talked about seats')
  await user.type(screen.getByLabelText('Follow-up date (optional)'), '2026-12-10')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))

  expect(await screen.findByText('Call logged')).toBeInTheDocument()
  expect(sent(fetchMock)).toMatchObject({
    type: 'call',
    description: 'Talked about seats',
    follow_up_date: '2026-12-10',
    done: false,
    deal_id: 5,
  })
  expect(screen.getByLabelText('Description')).toHaveValue('')
  expect(screen.getByLabelText('Follow-up date (optional)')).toHaveValue('')
  expect(screen.getByLabelText('Note')).toBeChecked()
})

it('needs a description, and sends nothing without one', async () => {
  const { fetchMock } = renderForm()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(await screen.findByText('Enter a description')).toBeInTheDocument()
  expect(screen.getByLabelText('Description')).toHaveFocus()
  expect(fetchMock).not.toHaveBeenCalled()
})

it("says so when the record it's logged on has gone", async () => {
  const { fetchMock } = renderForm()
  // The deal was deleted in another tab.
  refuseSaves(fetchMock, { deal_id: "That deal doesn't exist" })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  await user.type(screen.getByLabelText('Description'), 'Talked about seats')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))

  expect(await screen.findByRole('alert')).toHaveTextContent("That deal doesn't exist")
  expect(screen.getByLabelText('Description')).toHaveValue('Talked about seats')
})

describe('editing', () => {
  const CALL: Activity & { type: LoggedType } = {
    id: 3,
    type: 'call',
    contact_id: null,
    contact_name: null,
    deal_id: 5,
    deal_name: 'Annual subscription, 40 seats',
    description: 'Talked about seats',
    occurred_at: '2026-12-04T15:30:00Z',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: '2026-12-04T15:31:00Z',
    updated_at: '2026-12-04T15:31:00Z',
  }

  function renderEdit(entry = CALL) {
    const onClose = vi.fn()
    const result = renderWithApi(<EditActivity entry={entry} onClose={onClose} />, {
      '/activities/3': { ...entry, done: true },
    })
    return { ...result, onClose, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) }
  }

  const done = () => screen.getByRole('checkbox', { name: 'Done' })

  it('offers Done once there is a follow-up date, and saves it', async () => {
    const { fetchMock, onClose, user } = renderEdit()
    expect(screen.getByRole('dialog', { name: 'Edit call' })).toHaveAccessibleDescription('Change what was logged.')
    expect(screen.getByLabelText('Description')).toHaveValue('Talked about seats')
    expect(done()).toBeDisabled()
    expect(done()).toHaveAccessibleDescription('Only for activities with a follow-up date.')

    await user.type(screen.getByLabelText('Follow-up date (optional)'), '2026-12-10')
    expect(done()).toBeEnabled()
    expect(done()).toHaveAccessibleDescription('Done takes it off the dashboard.')

    await user.click(done())
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Call saved')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalledOnce()
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][]
    const [url, init] = calls.find(([, init]) => init.method === 'PATCH')!
    expect(url).toBe('/api/activities/3')
    expect(JSON.parse(String(init.body))).toMatchObject({ follow_up_date: '2026-12-10', done: true })
  })

  it("puts the backend's message under Done", async () => {
    const { fetchMock, onClose, user } = renderEdit({ ...CALL, follow_up_date: '2026-12-10' })
    refuseSaves(fetchMock, { done: 'Set a follow-up date before marking it done' })
    await user.click(done())
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(done()).toHaveAccessibleDescription('Set a follow-up date before marking it done'))
    expect(done()).toHaveAttribute('aria-invalid', 'true')
    expect(onClose).not.toHaveBeenCalled()
  })
})
