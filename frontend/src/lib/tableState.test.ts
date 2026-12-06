import { act, renderHook } from '@testing-library/react'
import { type ReactNode, createElement } from 'react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { describe, expect, it } from 'vitest'
import { readTableState, toListParams, useTableState, writeTableState } from './tableState.ts'

const CONTACTS = { sorts: ['name', 'organization', 'status'], filters: { status: ['lead', 'qualified', 'customer'] } }

const params = (text: string) => new URLSearchParams(text)

describe('readTableState', () => {
  it('gives the defaults for an empty address', () => {
    expect(readTableState(params(''), CONTACTS)).toEqual({
      q: '',
      sort: 'name',
      order: 'asc',
      page: 1,
      pageSize: 25,
      filters: {},
    })
  })

  it('reads every part back out', () => {
    const state = readTableState(params('q=ana&sort=status&order=desc&page=3&page_size=50&status=lead'), CONTACTS)
    expect(state).toEqual({
      q: 'ana',
      sort: 'status',
      order: 'desc',
      page: 3,
      pageSize: 50,
      filters: { status: 'lead' },
    })
  })

  it('falls back to the defaults for bad values', () => {
    const state = readTableState(params('sort=email; drop&order=up&page=-2&page_size=30&status=vip'), CONTACTS)
    expect(state).toEqual({ q: '', sort: 'name', order: 'asc', page: 1, pageSize: 25, filters: {} })
    expect(readTableState(params('page=0'), CONTACTS).page).toBe(1)
    expect(readTableState(params('page=2.5'), CONTACTS).page).toBe(1)
  })
})

describe('writeTableState', () => {
  it('round-trips through the address', () => {
    const written = writeTableState(params(''), CONTACTS, {
      q: 'ana',
      sort: 'organization',
      order: 'desc',
      pageSize: 100,
      filters: { status: 'customer' },
    })
    const withPage = writeTableState(written, CONTACTS, { page: 2 })
    expect(readTableState(withPage, CONTACTS)).toEqual({
      q: 'ana',
      sort: 'organization',
      order: 'desc',
      page: 2,
      pageSize: 100,
      filters: { status: 'customer' },
    })
  })

  it('keeps defaults out of the address', () => {
    const written = writeTableState(params('q=ana&page=2&status=lead'), CONTACTS, {
      q: '',
      sort: 'name',
      order: 'asc',
      page: 1,
      pageSize: 25,
      filters: { status: null },
    })
    expect(written.toString()).toBe('')
  })

  it('goes back to page 1 for a new search, sort, page size or filter', () => {
    const start = params('page=4')
    expect(readTableState(writeTableState(start, CONTACTS, { q: 'acme' }), CONTACTS).page).toBe(1)
    expect(readTableState(writeTableState(start, CONTACTS, { sort: 'status' }), CONTACTS).page).toBe(1)
    expect(readTableState(writeTableState(start, CONTACTS, { pageSize: 50 }), CONTACTS).page).toBe(1)
    expect(readTableState(writeTableState(start, CONTACTS, { filters: { status: 'lead' } }), CONTACTS).page).toBe(1)
    expect(readTableState(writeTableState(start, CONTACTS, { page: 5 }), CONTACTS).page).toBe(5)
  })

  it('keeps two tables apart with a prefix', () => {
    const contacts = { prefix: 'contacts', sorts: ['name', 'status'] }
    const deals = { prefix: 'deals', sorts: ['name', 'value'] }
    let address = writeTableState(params(''), contacts, { q: 'ana', page: 2 })
    address = writeTableState(address, deals, { sort: 'value', order: 'desc' })
    expect(address.get('contacts_q')).toBe('ana')
    expect(address.get('deals_sort')).toBe('value')
    expect(address.has('q')).toBe(false)
    expect(readTableState(address, contacts)).toMatchObject({ q: 'ana', page: 2, sort: 'name' })
    expect(readTableState(address, deals)).toMatchObject({ q: '', page: 1, sort: 'value', order: 'desc' })
  })

  it('keeps other parameters in the address', () => {
    const written = writeTableState(params('tab=open'), CONTACTS, { q: 'ana' })
    expect(written.get('tab')).toBe('open')
  })

  it('goes back to page 1 when the order is reversed', () => {
    const written = writeTableState(params('page=4'), CONTACTS, { order: 'desc' })
    expect(readTableState(written, CONTACTS)).toMatchObject({ order: 'desc', page: 1 })
  })

  it('stays on the page when the search, sort, order and page size are the same as before', () => {
    const start = params('q=ana&sort=status&order=desc&page=4&page_size=50')
    const written = writeTableState(start, CONTACTS, { q: ' ana ', sort: 'status', order: 'desc', pageSize: 50 })
    expect(written.toString()).toBe(start.toString())
  })

  it('trims the search before writing it', () => {
    expect(writeTableState(params(''), CONTACTS, { q: '  ana ' }).get('q')).toBe('ana')
  })

  it('turns a filter off when it is set to an empty value', () => {
    const written = writeTableState(params('status=lead&page=3'), CONTACTS, { filters: { status: '' } })
    expect(written.toString()).toBe('')
  })

  it('keeps a filter that the change leaves alone', () => {
    const config = { sorts: ['name'], filters: { status: ['lead', 'customer'], owner: ['me', 'team'] } }
    const written = writeTableState(params('status=lead'), config, { filters: { owner: 'me' } })
    expect(readTableState(written, config).filters).toEqual({ status: 'lead', owner: 'me' })
  })
})

it('turns the state into list parameters', () => {
  const state = readTableState(params('q=ana&status=lead'), CONTACTS)
  expect(toListParams(state)).toEqual({ q: 'ana', sort: 'name', order: 'asc', page: 1, page_size: 25, status: 'lead' })
})

it('leaves an empty search out of the list parameters', () => {
  expect(toListParams(readTableState(params(''), CONTACTS)).q).toBeUndefined()
})

describe('useTableState', () => {
  /** The table's state and change, with the router's address and navigate to step back. */
  function renderTableState(address: string) {
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(MemoryRouter, { initialEntries: [address] }, children)
    return renderHook(
      () => {
        const [state, change] = useTableState(CONTACTS)
        return { state, change, search: useLocation().search, navigate: useNavigate() }
      },
      { wrapper },
    )
  }

  it('reads the table from the address and writes changes back to it', async () => {
    const { result } = renderTableState('/contacts?status=lead&page=3')
    expect(result.current.state).toMatchObject({ page: 3, filters: { status: 'lead' } })

    await act(async () => result.current.change({ sort: 'status' }))
    expect(result.current.state).toMatchObject({ sort: 'status', page: 1, filters: { status: 'lead' } })
    expect(new URLSearchParams(result.current.search).get('sort')).toBe('status')
  })

  it('adds each change to the history, so the back button returns to the rows before', async () => {
    const { result } = renderTableState('/contacts')
    await act(async () => result.current.change({ page: 2 }))
    await act(async () => result.current.change({ page: 3 }))
    expect(result.current.state.page).toBe(3)

    await act(async () => result.current.navigate(-1))
    expect(result.current.state.page).toBe(2)
  })

  it('replaces the current history entry when asked', async () => {
    const { result } = renderTableState('/contacts')
    await act(async () => result.current.change({ page: 2 }))
    await act(async () => result.current.change({ q: 'ana' }, { replace: true }))
    expect(result.current.state).toMatchObject({ q: 'ana', page: 1 })

    await act(async () => result.current.navigate(-1))
    expect(result.current.state).toMatchObject({ q: '', page: 1 })
    expect(result.current.search).toBe('')
  })
})
