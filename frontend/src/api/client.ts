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

/** What the API sends with an error (spec 7.4): `{ error }`, or `{ errors }` by field for a 422. */
type ErrorBody = { error?: unknown; errors?: Record<string, string> } | null

// The dev server's proxy answers 502 when the backend isn't running; FastAPI never does.
const PROXY_FAILURES = new Set([502, 503, 504])

/** Sends the request. Not reaching the server at all means it's down; a cancelled request stays cancelled. */
async function send(path: string, { method = 'GET', body, signal }: Options): Promise<Response> {
  try {
    return await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('server-down', SERVER_DOWN)
  }
}

function errorFor(status: number, data: ErrorBody): ApiError {
  const message = typeof data?.error === 'string' ? data.error : 'Something went wrong. Please try again.'
  if (status === 422) {
    const fields = data?.errors ?? {}
    return new ApiError('fields', Object.values(fields)[0] ?? 'Check the highlighted fields', 422, fields)
  }
  if (status === 404) return new ApiError('not-found', message, 404)
  if (status === 409) return new ApiError('refused', message, 409)
  return new ApiError('server', message, status)
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const response = await send(path, options)
  if (response.status === 204) return undefined as T
  if (PROXY_FAILURES.has(response.status)) throw new ApiError('server-down', SERVER_DOWN, response.status)

  const data = await response.json().catch(() => null)
  if (response.ok) return data as T
  throw errorFor(response.status, data)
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
