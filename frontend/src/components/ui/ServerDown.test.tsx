import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { useIndustries, useMeta } from '../../api/hooks.ts'
import { META, renderWithApi } from '../../test/render.tsx'
import { ServerDown } from './ServerDown.tsx'

/** A screen with two queries, and the message while the first has failed. */
function Screen() {
  const meta = useMeta()
  const industries = useIndustries()
  return (
    <>
      {meta.isError && <ServerDown />}
      {meta.data && <p>Today is {meta.data.today}</p>}
      {industries.data && <p>{industries.data.length} industries</p>}
      <button type="button" onClick={() => meta.refetch()}>
        Refresh
      </button>
    </>
  )
}

const serverDown = () => vi.fn(async () => new Response('Bad Gateway', { status: 502 }))

it('says what to check, and Try again fetches only what failed', async () => {
  const user = userEvent.setup()
  // No answer for /meta yet: it fails.
  const answers: Record<string, unknown> = { '/industries': ['Logistics'] }
  const { fetchMock } = renderWithApi(<Screen />, answers)

  expect(await screen.findByRole('heading', { name: "Accountable's server isn't responding." })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Check that npm run dev is still running.')
  expect(await screen.findByText('1 industries')).toBeInTheDocument()

  answers['/meta'] = META
  fetchMock.mockClear()
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByText('Today is 2026-12-05')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(['/api/meta'])
})

it('says it is trying while it waits, and offers Try again once more if the server is still down', async () => {
  const user = userEvent.setup()
  renderWithApi(<Screen />, { '/meta': META, '/industries': [] })
  await screen.findByText('Today is 2026-12-05')

  // The server stops, and the next refresh fails.
  vi.stubGlobal('fetch', serverDown())
  await user.click(screen.getByRole('button', { name: 'Refresh' }))
  await screen.findByRole('alert')

  let answer!: () => void
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          answer = () => resolve(new Response('Bad Gateway', { status: 502 }))
        }),
    ),
  )
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(screen.getByRole('button', { name: 'Trying again' })).toBeDisabled()

  answer()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled())
  expect(screen.getByRole('alert')).toBeInTheDocument()
})
