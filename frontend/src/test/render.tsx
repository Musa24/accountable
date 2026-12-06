import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { vi } from 'vitest'
import type { Meta } from '../api/types.ts'
import { ToastProvider } from '../components/ui/Toast.tsx'
import { TooltipProvider } from '../components/ui/Tooltip.tsx'

/** Answers by path ("/organizations"), as a value or worked out from the request's address. */
export type Answers = Record<string, unknown | ((url: URL) => unknown)>

export const META: Meta = {
  today: '2026-12-05',
  default_close_date: '2027-01-04',
  stages: [
    { key: 'new', label: 'New', open: true, probability: 10 },
    { key: 'qualified', label: 'Qualified', open: true, probability: 25 },
    { key: 'proposal', label: 'Proposal', open: true, probability: 50 },
    { key: 'negotiation', label: 'Negotiation', open: true, probability: 75 },
    { key: 'won', label: 'Won', open: false, probability: 100 },
    { key: 'lost', label: 'Lost', open: false, probability: 0 },
  ],
}

export const page = <T,>(items: T[]) => ({ items, total: items.length, page: 1, page_size: 25 })

/**
 * Renders with the app's providers and a fake API in place of fetch. `cached` puts answers in the
 * query cache first, as if an earlier screen had fetched them.
 */
export function renderWithApi(ui: ReactElement, answers: Answers = {}, cached: [QueryKey, unknown][] = []) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://localhost')
    const answer = answers[url.pathname.replace(/^\/api/, '')]
    if (answer === undefined) {
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 })
    }
    const body = typeof answer === 'function' ? (answer as (url: URL) => unknown)(url) : answer
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  for (const [key, data] of cached) client.setQueryData(key, data)
  const result = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ToastProvider>{ui}</ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  )
  return { ...result, fetchMock }
}
