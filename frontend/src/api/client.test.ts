import { describe, expect, it, vi } from 'vitest'
import { ApiError, SERVER_DOWN, api, isNotFound, isServerDown, query } from './client.ts'

/** Answers every request with this status and body, and keeps the requests for checking. */
function answer(status: number, body?: unknown) {
  const fetchMock = vi.fn<typeof fetch>(
    async () =>
      new Response(body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body), { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('a request', () => {
  it('goes under /api and gives back the answer', async () => {
    const fetchMock = answer(200, { id: 5, name: 'Northwind Logistics' })
    await expect(api('/organizations/5')).resolves.toEqual({ id: 5, name: 'Northwind Logistics' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/organizations/5')
    expect(init).toMatchObject({ method: 'GET', body: undefined, headers: undefined })
  })

  it('sends a body as JSON', async () => {
    const fetchMock = answer(201, { id: 6 })
    await api('/organizations', { method: 'POST', body: { name: 'Arden Labs' } })
    const [, init] = fetchMock.mock.calls[0]
    expect(init).toMatchObject({
      method: 'POST',
      body: '{"name":"Arden Labs"}',
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('gives back nothing for 204 No Content', async () => {
    answer(204)
    await expect(api('/activities/3', { method: 'DELETE' })).resolves.toBeUndefined()
  })
})

describe('errors', () => {
  it('422 gives the message for each field, and the first one as the message', async () => {
    answer(422, { errors: { name: 'Enter a name', email: 'Enter an email address like ana@example.com' } })
    const error = await failure(api('/contacts', { method: 'POST', body: {} }))
    expect(error.kind).toBe('fields')
    expect(error.status).toBe(422)
    expect(error.message).toBe('Enter a name')
    expect(error.fields).toEqual({ name: 'Enter a name', email: 'Enter an email address like ana@example.com' })
  })

  it('422 with no field messages still says what to do', async () => {
    answer(422, { error: 'Invalid' })
    const error = await failure(api('/contacts', { method: 'POST', body: {} }))
    expect(error.message).toBe('Check the highlighted fields')
    expect(error.fields).toEqual({})
  })

  it("404 is a missing record, with the API's message", async () => {
    answer(404, { error: 'Deal not found' })
    const error = await failure(api('/deals/99'))
    expect(error.kind).toBe('not-found')
    expect(error.message).toBe('Deal not found')
    expect(isNotFound(error)).toBe(true)
    expect(isServerDown(error)).toBe(false)
  })

  it("409 is a refused action, with the API's message", async () => {
    answer(409, { error: "Stage changes can't be deleted" })
    const error = await failure(api('/activities/4', { method: 'DELETE' }))
    expect(error.kind).toBe('refused')
    expect(error.status).toBe(409)
    expect(error.message).toBe("Stage changes can't be deleted")
  })

  it('any other failure says something went wrong when the answer has no message', async () => {
    answer(500, 'Internal Server Error')
    const error = await failure(api('/dashboard'))
    expect(error.kind).toBe('server')
    expect(error.status).toBe(500)
    expect(error.message).toBe('Something went wrong. Please try again.')
    expect(isNotFound(error)).toBe(false)
  })

  it.each([502, 503, 504])('%i from the dev proxy means the server is down', async (status) => {
    answer(status, 'Bad Gateway')
    const error = await failure(api('/meta'))
    expect(error.message).toBe(SERVER_DOWN)
    expect(error.status).toBe(status)
    expect(isServerDown(error)).toBe(true)
  })

  it('no answer at all means the server is down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    const error = await failure(api('/meta'))
    expect(isServerDown(error)).toBe(true)
    expect(error.message).toBe("Accountable's server isn't responding.")
  })

  it('a cancelled request stays a cancellation, not a server problem', async () => {
    const controller = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')
        return new Response('{}')
      }),
    )
    controller.abort()
    await expect(api('/contacts', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('only API errors count as server down or not found', () => {
    expect(isServerDown(new Error(SERVER_DOWN))).toBe(false)
    expect(isNotFound(new Error('Deal not found'))).toBe(false)
  })
})

describe('query', () => {
  it('builds a query string, leaving out empty values', () => {
    expect(query({ q: 'north west', page: 2, sort: '', stage: null, status: undefined })).toBe('?q=north+west&page=2')
  })

  it('is empty when every value is', () => {
    expect(query({ q: '', page: undefined })).toBe('')
  })

  it('keeps zero', () => {
    expect(query({ offset: 0, limit: 30 })).toBe('?offset=0&limit=30')
  })
})
