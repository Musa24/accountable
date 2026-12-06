import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderWithApi } from '../../test/render.tsx'
import { ActivityForm } from './ActivityForm.tsx'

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
