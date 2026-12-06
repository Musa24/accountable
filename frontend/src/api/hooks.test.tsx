import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { META } from '../test/render.tsx'
import {
  freshRecord,
  useChangeStage,
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDeleteActivity,
  useDeletePreview,
  useDeleteRecord,
  useIndustries,
  useMeta,
  useMoveDeal,
  useOrganization,
  useOrganizations,
  usePipeline,
  useSaveActivity,
  useSaveContact,
  useSaveDeal,
  useSaveOrganization,
  useTimeline,
} from './hooks.ts'
import type { Board, Card, Meta } from './types.ts'

type Call = { method: string; url: string; body: unknown }
type Reply = { status: number; body?: unknown }

/** A fake API: `reply` answers each request, and every request is kept in `calls`. */
function setup(reply: (call: Call) => Reply | Promise<Reply> = () => ({ status: 200, body: {} })) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const call = {
        method: init?.method ?? 'GET',
        url: String(input),
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      }
      calls.push(call)
      const { status, body } = await reply(call)
      return new Response(body === undefined ? null : JSON.stringify(body), { status })
    }),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const count = (method: string, url: string) => calls.filter((c) => c.method === method && c.url === url).length
  return { client, calls, wrapper, count }
}

/** A reading hook, whatever it reads. */
type Read = () => { data: unknown }

/** A reply that waits until the test sends it. */
function later() {
  let send!: (reply: Reply) => void
  const reply = new Promise<Reply>((resolve) => (send = resolve))
  return { reply, send }
}

describe('reading', () => {
  const READS: { name: string; useRead: Read; url: string }[] = [
    { name: 'useMeta', useRead: () => useMeta(), url: '/api/meta' },
    {
      name: 'useOrganizations',
      useRead: () => useOrganizations({ q: 'north', sort: '', page: 2 }),
      url: '/api/organizations?q=north&page=2',
    },
    {
      name: 'useContacts',
      useRead: () => useContacts({ status: 'lead', organization_id: 3 }),
      url: '/api/contacts?status=lead&organization_id=3',
    },
    {
      name: 'useDeals',
      useRead: () => useDeals({ stage: 'late', order: 'desc' }),
      url: '/api/deals?stage=late&order=desc',
    },
    { name: 'useOrganization', useRead: () => useOrganization(5), url: '/api/organizations/5' },
    { name: 'useContact', useRead: () => useContact(7), url: '/api/contacts/7' },
    { name: 'useDeal', useRead: () => useDeal(9), url: '/api/deals/9' },
    { name: 'useIndustries', useRead: () => useIndustries(), url: '/api/industries' },
    { name: 'usePipeline', useRead: () => usePipeline(), url: '/api/pipeline' },
    { name: 'useDashboard', useRead: () => useDashboard(), url: '/api/dashboard' },
    {
      name: 'useDeletePreview',
      useRead: () => useDeletePreview('organization', 4),
      url: '/api/organizations/4/delete-preview',
    },
  ]
  const NOT_YET: { name: string; useRead: Read }[] = [
    { name: 'useOrganizations', useRead: () => useOrganizations({}, false) },
    { name: 'useContacts', useRead: () => useContacts({}, false) },
    { name: 'useDeals', useRead: () => useDeals({}, false) },
    { name: 'useOrganization', useRead: () => useOrganization(5, false) },
    { name: 'useContact', useRead: () => useContact(7, false) },
    { name: 'useDeal', useRead: () => useDeal(9, false) },
    { name: 'useDeletePreview with no record chosen', useRead: () => useDeletePreview('deal', null) },
  ]

  it.each(READS)('$name asks for $url and gives back the answer', async ({ useRead, url }) => {
    const { wrapper, calls } = setup((call) => ({ status: 200, body: { answered: call.url } }))
    const { result } = renderHook(useRead, { wrapper })
    await waitFor(() => expect(result.current.data).toEqual({ answered: url }))
    expect(calls).toEqual([{ method: 'GET', url, body: undefined }])
  })

  it.each(NOT_YET)('$name asks for nothing until it is enabled', async ({ useRead }) => {
    const { wrapper, calls } = setup()
    const { result } = renderHook(useRead, { wrapper })
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(calls).toEqual([])
    expect(result.current.data).toBeUndefined()
  })

  it('a list keeps showing the last page while the next one loads', async () => {
    const next = later()
    const { wrapper } = setup((call) =>
      call.url.includes('page=2') ? next.reply : { status: 200, body: { items: ['first page'] } },
    )
    const { result, rerender } = renderHook(({ page }) => useDeals({ page }), {
      wrapper,
      initialProps: { page: 1 },
    })
    await waitFor(() => expect(result.current.data).toEqual({ items: ['first page'] }))

    rerender({ page: 2 })
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(result.current.data).toEqual({ items: ['first page'] })
    expect(result.current.isPlaceholderData).toBe(true)

    next.send({ status: 200, body: { items: ['second page'] } })
    await waitFor(() => expect(result.current.data).toEqual({ items: ['second page'] }))
  })

  it('a timeline loads 30 entries at a time, until it has them all', async () => {
    const { wrapper, calls } = setup((call) => {
      const offset = Number(new URL(call.url, 'http://localhost').searchParams.get('offset'))
      const items = Array.from({ length: offset === 0 ? 30 : 15 }, (_, i) => ({ id: offset + i }))
      return { status: 200, body: { items, total: 45, offset, limit: 30 } }
    })
    const { result } = renderHook(() => useTimeline('deal', 9), { wrapper })
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1))
    expect(result.current.hasNextPage).toBe(true)

    await act(() => result.current.fetchNextPage())
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(result.current.hasNextPage).toBe(false)
    expect(calls.map((call) => call.url)).toEqual([
      '/api/deals/9/timeline?offset=0&limit=30',
      '/api/deals/9/timeline?offset=30&limit=30',
    ])
  })
})

describe('freshRecord, for an edit form', () => {
  it('ignores an older copy in the cache and waits for the record as it is now', async () => {
    const reply = later()
    const { wrapper, client } = setup(() => reply.reply)
    client.setQueryData(['deal', 5], { id: 5, stage: 'proposal' })
    const { result } = renderHook(() => freshRecord(useDeal(5)), { wrapper })
    expect(result.current).toBeUndefined()

    reply.send({ status: 200, body: { id: 5, stage: 'negotiation' } })
    await waitFor(() => expect(result.current).toEqual({ id: 5, stage: 'negotiation' }))
  })

  it("gives nothing when the record can't be loaded", async () => {
    const { wrapper, client } = setup(() => ({ status: 404, body: { error: 'Deal not found' } }))
    client.setQueryData(['deal', 5], { id: 5, stage: 'proposal' })
    const { result } = renderHook(() => ({ deal: useDeal(5), fresh: freshRecord(useDeal(5)) }), { wrapper })
    await waitFor(() => expect(result.current.deal.isError).toBe(true))
    expect(result.current.fresh).toBeUndefined()
  })
})

describe('saving', () => {
  it.each([
    ['useSaveOrganization', useSaveOrganization, 'organizations', { name: 'Arden Labs' }],
    ['useSaveContact', useSaveContact, 'contacts', { name: 'Ana Ruiz', status: 'lead' }],
    ['useSaveDeal', useSaveDeal, 'deals', { name: 'Annual subscription', value: 48_000 }],
    ['useSaveActivity', useSaveActivity, 'activities', { type: 'note', description: 'Called back' }],
  ] as const)('%s adds with POST and changes with PATCH', async (_name, useSave, plural, input) => {
    const { wrapper, calls } = setup((call) => ({ status: 200, body: { id: 5, ...(call.body as object) } }))
    const { result } = renderHook(() => useSave(), { wrapper })

    // Each hook takes its own input type; this one value suits whichever is under test.
    const save = result.current.mutateAsync as (variables: { id?: number; input: object }) => Promise<unknown>
    await act(() => save({ input }))
    await act(() => save({ id: 5, input }))

    expect(calls).toEqual([
      { method: 'POST', url: `/api/${plural}`, body: input },
      { method: 'PATCH', url: `/api/${plural}/5`, body: input },
    ])
  })

  it('"Change stage" sends only the stage', async () => {
    const { wrapper, calls } = setup(() => ({ status: 200, body: { id: 5, stage: 'won' } }))
    const { result } = renderHook(() => useChangeStage(), { wrapper })
    await act(() => result.current.mutateAsync({ id: 5, stage: 'won' }))
    expect(calls).toEqual([{ method: 'PATCH', url: '/api/deals/5', body: { stage: 'won' } }])
  })

  it('deleting an activity sends DELETE', async () => {
    const { wrapper, calls } = setup(() => ({ status: 204 }))
    const { result } = renderHook(() => useDeleteActivity(), { wrapper })
    await act(() => result.current.mutateAsync(4))
    expect(calls).toEqual([{ method: 'DELETE', url: '/api/activities/4', body: undefined }])
  })

  it('after a change, the screen on show refetches and everything else is stale', async () => {
    const { wrapper, client, count } = setup(() => ({ status: 200, body: { id: 5 } }))
    client.setQueryData(['contacts', {}], { items: [] })
    const { result } = renderHook(() => ({ dashboard: useDashboard(), save: useSaveDeal() }), { wrapper })
    await waitFor(() => expect(result.current.dashboard.isSuccess).toBe(true))

    await act(() => result.current.save.mutateAsync({ id: 5, input: { name: 'Renewal' } }))
    await waitFor(() => expect(count('GET', '/api/dashboard')).toBe(2))
    expect(client.getQueryState(['contacts', {}])?.isInvalidated).toBe(true)
  })

  it("a failed change leaves what's on screen alone", async () => {
    const { wrapper, client, count } = setup((call) =>
      call.method === 'GET' ? { status: 200, body: {} } : { status: 422, body: { errors: { name: 'Enter a name' } } },
    )
    const { result } = renderHook(() => ({ dashboard: useDashboard(), save: useSaveDeal() }), { wrapper })
    await waitFor(() => expect(result.current.dashboard.isSuccess).toBe(true))

    await act(() => result.current.save.mutateAsync({ input: { name: '' } }).catch(() => undefined))
    await waitFor(() => expect(result.current.save.error?.message).toBe('Enter a name'))
    expect(count('GET', '/api/dashboard')).toBe(1)
    expect(client.getQueryState(['dashboard'])?.isInvalidated).toBe(false)
  })
})

describe('moving a deal on the board', () => {
  const card = (id: number, stage: Card['stage']): Card => ({
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Northwind Logistics',
    stage,
    value: 1000,
    probability: stage === 'new' ? 10 : 25,
    expected_revenue: stage === 'new' ? 100 : 250,
    close_date: '2027-01-04',
    late: false,
    days_late: 0,
    position: id,
  })
  const BOARD: Board = {
    columns: [
      {
        stage: 'new',
        label: 'New',
        open: true,
        count: 2,
        value: 2000,
        expected_revenue: 200,
        cards: [card(1, 'new'), card(2, 'new')],
      },
      {
        stage: 'qualified',
        label: 'Qualified',
        open: true,
        count: 1,
        value: 1000,
        expected_revenue: 250,
        cards: [card(3, 'qualified')],
      },
    ],
    totals: { count: 3, value: 3000, expected_revenue: 450 },
    closed_days: 90,
  }
  /** The board as the backend has it after the save, to tell its answer from the change made at once. */
  const SAVED: Board = { ...BOARD, totals: { count: 3, value: 3000, expected_revenue: 600 } }

  /**
   * The pipeline page: the board and a move. The board loads first. Each save, and each refetch
   * after it, waits until the test answers it.
   */
  async function renderBoard(meta: Meta | undefined) {
    const saves: ReturnType<typeof later>[] = []
    const refetches: ReturnType<typeof later>[] = []
    let loaded = false
    const api = setup((call) => {
      if (call.method === 'GET' && !loaded) {
        loaded = true
        return { status: 200, body: BOARD }
      }
      const held = later()
      ;(call.method === 'GET' ? refetches : saves).push(held)
      return held.reply
    })
    const { result } = renderHook(() => ({ board: usePipeline(), move: useMoveDeal(meta) }), { wrapper: api.wrapper })
    await waitFor(() => expect(result.current.board.data).toEqual(BOARD))
    const ids = (stage: string) =>
      result.current.board.data?.columns.find((c) => c.stage === stage)?.cards.map((c) => c.id)
    return { ...api, result, saves, refetches, ids }
  }

  it("changes the board at once, before the save comes back, then takes the backend's answer", async () => {
    const { result, calls, saves, refetches, ids } = await renderBoard(META)

    act(() => result.current.move.mutate({ dealId: 1, stage: 'qualified', beforeDealId: 3 }))
    await waitFor(() => expect(ids('qualified')).toEqual([1, 3]))
    expect(ids('new')).toEqual([2])
    expect(result.current.board.data?.columns[1].cards[0].probability).toBe(25)
    expect(calls.filter((call) => call.method === 'POST')).toEqual([
      { method: 'POST', url: '/api/deals/1/move', body: { stage: 'qualified', before_deal_id: 3 } },
    ])

    saves[0].send({ status: 200, body: {} })
    await waitFor(() => expect(refetches).toHaveLength(1))
    refetches[0].send({ status: 200, body: SAVED })
    await waitFor(() => expect(result.current.board.data).toEqual(SAVED))
  })

  it('puts the board back when the save fails', async () => {
    const { result, saves, refetches, ids } = await renderBoard(META)

    act(() => result.current.move.mutate({ dealId: 1, stage: 'qualified', beforeDealId: null }))
    await waitFor(() => expect(ids('qualified')).toEqual([3, 1]))

    saves[0].send({ status: 422, body: { errors: { before_deal_id: 'That deal is not in Qualified' } } })
    // Back before the refetch answers.
    await waitFor(() => expect(result.current.board.data).toEqual(BOARD))
    await waitFor(() => expect(refetches).toHaveLength(1))
    refetches[0].send({ status: 200, body: BOARD })
    await waitFor(() => expect(result.current.move.error?.message).toBe('That deal is not in Qualified'))
  })

  it('saves quick moves one after another, and refetches only after the last', async () => {
    const { result, calls, saves, refetches, ids } = await renderBoard(META)

    act(() => {
      result.current.move.mutate({ dealId: 1, stage: 'qualified', beforeDealId: null })
      result.current.move.mutate({ dealId: 2, stage: 'qualified', beforeDealId: 1 })
    })
    await waitFor(() => expect(ids('qualified')).toEqual([3, 2, 1]))
    expect(saves).toHaveLength(1)

    saves[0].send({ status: 200, body: {} })
    await waitFor(() => expect(saves).toHaveLength(2))
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.url)).toEqual([
      '/api/deals/1/move',
      '/api/deals/2/move',
    ])
    expect(refetches).toHaveLength(0)

    saves[1].send({ status: 200, body: {} })
    await waitFor(() => expect(refetches).toHaveLength(1))
  })

  it('waits for the save when the stages have not loaded yet', async () => {
    const { result, saves } = await renderBoard(undefined)

    act(() => result.current.move.mutate({ dealId: 1, stage: 'qualified', beforeDealId: null }))
    await waitFor(() => expect(saves).toHaveLength(1))
    expect(result.current.board.data).toEqual(BOARD)
  })
})

describe('deleting a record', () => {
  const has = (client: QueryClient, key: QueryKey) => client.getQueryData(key) !== undefined

  it("drops the record's own queries and leaves the rest stale", async () => {
    const { wrapper, client, calls } = setup(() => ({ status: 204 }))
    for (const key of [
      ['contact', 7],
      ['timeline', 'contact', 7],
      ['delete-preview', 'contact', 7],
      ['contact', 8],
      ['contacts', {}],
      ['timeline', 'deal', 7],
    ]) {
      client.setQueryData(key, { cached: true })
    }
    const { result } = renderHook(() => useDeleteRecord('contact'), { wrapper })
    await act(() => result.current.mutateAsync(7))

    expect(calls).toEqual([{ method: 'DELETE', url: '/api/contacts/7', body: undefined }])
    expect(has(client, ['contact', 7])).toBe(false)
    expect(has(client, ['timeline', 'contact', 7])).toBe(false)
    expect(has(client, ['delete-preview', 'contact', 7])).toBe(false)
    for (const kept of [
      ['contact', 8],
      ['contacts', {}],
      ['timeline', 'deal', 7],
    ]) {
      expect(has(client, kept)).toBe(true)
      expect(client.getQueryState(kept)?.isInvalidated).toBe(true)
    }
  })

  it('does not ask again for a deleted record that is still on screen', async () => {
    const { wrapper, client, count } = setup((call) =>
      call.method === 'DELETE' ? { status: 204 } : { status: 200, body: { id: 7, name: 'Ana Ruiz' } },
    )
    const { result } = renderHook(() => ({ contact: useContact(7), remove: useDeleteRecord('contact') }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.contact.isSuccess).toBe(true))

    await act(() => result.current.remove.mutateAsync(7))
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(count('GET', '/api/contacts/7')).toBe(1)
    expect(client.getQueryData(['contact', 7])).toEqual({ id: 7, name: 'Ana Ruiz' })
  })
})
