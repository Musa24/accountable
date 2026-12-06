import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ApiError, SERVER_DOWN } from './api/client.ts'
import { makeQueryClient } from './queryClient.ts'

const down = () => new ApiError('server-down', SERVER_DOWN)

function withClient() {
  const client = makeQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, wrapper }
}

afterEach(() => {
  vi.useRealTimers()
})

it('retries a query 3 times, waiting longer each time, while the server is down', async () => {
  vi.useFakeTimers()
  const { client } = withClient()
  const tries: number[] = []
  const fetched = client
    .fetchQuery({
      queryKey: ['meta'],
      queryFn: () => {
        tries.push(Date.now())
        throw down()
      },
    })
    .catch((error: unknown) => error)
  await vi.runAllTimersAsync()

  expect(await fetched).toMatchObject({ kind: 'server-down' })
  expect(tries).toHaveLength(4)
  const waits = tries.slice(1).map((time, i) => time - tries[i])
  expect(waits[0]).toBeGreaterThan(0)
  expect(waits[1]).toBeGreaterThan(waits[0])
  expect(waits[2]).toBeGreaterThan(waits[1])
  expect(Math.max(...waits)).toBeLessThanOrEqual(3000)
})

it('gives up on a query at once for any other error, such as a missing record', async () => {
  const { client } = withClient()
  const queryFn = vi.fn(async () => {
    throw new ApiError('not-found', 'Deal not found', 404)
  })
  await expect(client.fetchQuery({ queryKey: ['deal', 99], queryFn })).rejects.toMatchObject({ kind: 'not-found' })
  expect(queryFn).toHaveBeenCalledOnce()
})

it('never retries a change, so nothing is saved twice', async () => {
  const { wrapper } = withClient()
  const mutationFn = vi.fn(async () => {
    throw down()
  })
  const { result } = renderHook(() => useMutation({ mutationFn }), { wrapper })
  await act(() => result.current.mutateAsync().catch(() => undefined))
  expect(mutationFn).toHaveBeenCalledOnce()
})

it('does not refetch when the window gets the focus back', async () => {
  const { wrapper } = withClient()
  const queryFn = vi.fn(async () => 'answer')
  const { result } = renderHook(() => useQuery({ queryKey: ['dashboard'], queryFn }), { wrapper })
  await waitFor(() => expect(result.current.data).toBe('answer'))

  act(() => {
    window.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
  })
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
  expect(queryFn).toHaveBeenCalledOnce()
})
