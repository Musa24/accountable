/** A fetch wrapper that turns the API's answers into plain errors. */

export type ApiErrorKind = 'fields' | 'not-found' | 'refused' | 'server-down' | 'server'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number
  readonly fields: Record<string, string>

  constructor(kind: ApiErrorKind, message: string, status = 0, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.fields = fields
  }
}

export const SERVER_DOWN = "Accountable's server isn't responding."

export function isServerDown(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'server-down'
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'not-found'
}

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; signal?: AbortSignal }

export async function api<T>(path: string, { method = 'GET', body, signal }: Options = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('server-down', SERVER_DOWN)
  }

  if (response.status === 204) return undefined as T
  // The dev server's proxy answers 502 when the backend isn't running; FastAPI never does.
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    throw new ApiError('server-down', SERVER_DOWN, response.status)
  }

  const data = await response.json().catch(() => null)
  if (response.ok) return data as T

  const message = typeof data?.error === 'string' ? data.error : 'Something went wrong. Please try again.'
  if (response.status === 422) {
    const fields: Record<string, string> = data?.errors ?? {}
    throw new ApiError('fields', Object.values(fields)[0] ?? 'Check the highlighted fields', 422, fields)
  }
  if (response.status === 404) throw new ApiError('not-found', message, 404)
  if (response.status === 409) throw new ApiError('refused', message, 409)
  throw new ApiError('server', message, response.status)
}

/** Builds a query string, leaving out empty values. */
export function query(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
