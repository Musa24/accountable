/**
 * Making records through the API, so a test starts from records of its own with
 * known names and counts. Requests go through the frontend's /api proxy.
 */

import type { APIRequestContext } from '@playwright/test'
import { expect } from '@playwright/test'

let counter = 0

/** A name no other test uses: "Quill Freight 3k9x1". */
export function unique(label: string): string {
  counter += 1
  return `${label} ${Date.now().toString(36).slice(-4)}${counter}`
}

async function post<T>(request: APIRequestContext, path: string, data: object): Promise<T> {
  const response = await request.post(`/api${path}`, { data })
  expect(response.status(), `POST ${path}: ${await response.text()}`).toBe(201)
  return (await response.json()) as T
}

export type Made = { id: number; name: string }

export function makeOrganization(request: APIRequestContext, fields: { name: string; industry?: string }) {
  return post<Made>(request, '/organizations', fields)
}

export function makeContact(
  request: APIRequestContext,
  fields: { name: string; organization_id?: number | null; status?: string; email?: string },
) {
  return post<Made>(request, '/contacts', fields)
}

export function makeDeal(
  request: APIRequestContext,
  fields: {
    name: string
    organization_id: number
    contact_id?: number | null
    stage?: string
    value?: number
    close_date?: string
  },
) {
  return post<Made & { close_date: string }>(request, '/deals', { value: 10000, ...fields })
}

export function makeActivity(
  request: APIRequestContext,
  fields: {
    contact_id?: number
    deal_id?: number
    type?: string
    description?: string
    occurred_at?: string
    follow_up_date?: string | null
    done?: boolean
  },
) {
  return post<Made>(request, '/activities', {
    type: 'note',
    description: 'Talked it through',
    occurred_at: new Date().toISOString(),
    ...fields,
  })
}

export async function today(request: APIRequestContext): Promise<string> {
  const response = await request.get('/api/meta')
  return ((await response.json()) as { today: string }).today
}

/** 'YYYY-MM-DD' plus some days. */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const moved = new Date(y, m - 1, d + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${moved.getFullYear()}-${pad(moved.getMonth() + 1)}-${pad(moved.getDate())}`
}

/** "Dec 5, 2026", as the app shows dates. */
export function shown(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
