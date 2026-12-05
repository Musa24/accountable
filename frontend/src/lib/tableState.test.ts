import { describe, expect, it } from 'vitest'
import { readTableState, toListParams, writeTableState } from './tableState.ts'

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
    expect(state).toEqual({ q: 'ana', sort: 'status', order: 'desc', page: 3, pageSize: 50, filters: { status: 'lead' } })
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
})

it('turns the state into list parameters', () => {
  const state = readTableState(params('q=ana&status=lead'), CONTACTS)
  expect(toListParams(state)).toEqual({ q: 'ana', sort: 'name', order: 'asc', page: 1, page_size: 25, status: 'lead' })
})
