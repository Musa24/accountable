/**
 * A table's search, sort, order, page, page size and filters, kept in the address
 * (spec 4.1) so refresh, the back button and bookmarks show the same rows.
 * Defaults stay out of the address, and bad values fall back to the defaults.
 * A prefix keeps two tables on one page apart, such as `contacts_q` and `deals_q`.
 */

import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

export const PAGE_SIZES = [25, 50, 100] as const
export type Order = 'asc' | 'desc'

export type TableConfig = {
  prefix?: string
  /** The columns the backend can sort by. The first is the default. */
  sorts: readonly string[]
  /** Each filter's allowed values. The filter is off when it's missing. */
  filters?: Readonly<Record<string, readonly string[]>>
}

export type TableState = {
  q: string
  sort: string
  order: Order
  page: number
  pageSize: number
  filters: Record<string, string>
}

export type TableChange = Partial<Omit<TableState, 'filters'>> & { filters?: Record<string, string | null> }

const DEFAULT_ORDER: Order = 'asc'
const DEFAULT_PAGE_SIZE = PAGE_SIZES[0]

function name(config: TableConfig, key: string): string {
  return config.prefix ? `${config.prefix}_${key}` : key
}

function wholeNumber(text: string | null): number | null {
  return text !== null && /^\d+$/.test(text) ? Number(text) : null
}

export function readTableState(search: URLSearchParams, config: TableConfig): TableState {
  const get = (key: string) => search.get(name(config, key))
  const sort = get('sort')
  const order = get('order')
  const page = wholeNumber(get('page'))
  const size = wholeNumber(get('page_size'))
  const filters: Record<string, string> = {}
  for (const [key, allowed] of Object.entries(config.filters ?? {})) {
    const value = get(key)
    if (value !== null && allowed.includes(value)) filters[key] = value
  }
  return {
    q: (get('q') ?? '').trim(),
    sort: sort !== null && config.sorts.includes(sort) ? sort : config.sorts[0],
    order: order === 'asc' || order === 'desc' ? order : DEFAULT_ORDER,
    page: page !== null && page >= 1 ? page : 1,
    pageSize: size !== null && (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE,
    filters,
  }
}

/**
 * The address after a change. Other parameters, such as another table's, are kept.
 * A new search, sort, order, filter or page size goes back to page 1.
 */
export function writeTableState(search: URLSearchParams, config: TableConfig, change: TableChange): URLSearchParams {
  const next = applyChange(readTableState(search, config), change)
  return putTableState(search, config, next)
}

function applyChange(current: TableState, change: TableChange): TableState {
  return {
    q: (change.q ?? current.q).trim(),
    sort: change.sort ?? current.sort,
    order: change.order ?? current.order,
    pageSize: change.pageSize ?? current.pageSize,
    page: change.page ?? (showsOtherRows(current, change) ? 1 : current.page),
    filters: applyFilters(current.filters, change.filters),
  }
}

/** A null or empty value turns the filter off. */
function applyFilters(current: Record<string, string>, change: TableChange['filters']): Record<string, string> {
  const filters = { ...current }
  for (const [key, value] of Object.entries(change ?? {})) {
    if (value === null || value === '') delete filters[key]
    else filters[key] = value
  }
  return filters
}

/** Whether the change gives a different list of rows, so the current page number no longer means anything. */
function showsOtherRows(current: TableState, change: TableChange): boolean {
  const differs = (key: 'sort' | 'order' | 'pageSize') => change[key] !== undefined && change[key] !== current[key]
  const newSearch = change.q !== undefined && change.q.trim() !== current.q
  return newSearch || differs('sort') || differs('order') || differs('pageSize') || change.filters !== undefined
}

/** The address with the state in it, leaving out the defaults. */
function putTableState(search: URLSearchParams, config: TableConfig, state: TableState): URLSearchParams {
  const out = new URLSearchParams(search)
  const put = (key: string, value: string, fallback: string) => {
    if (value === fallback) out.delete(name(config, key))
    else out.set(name(config, key), value)
  }
  put('q', state.q, '')
  put('sort', state.sort, config.sorts[0])
  put('order', state.order, DEFAULT_ORDER)
  put('page', String(state.page), '1')
  put('page_size', String(state.pageSize), String(DEFAULT_PAGE_SIZE))
  for (const key of Object.keys(config.filters ?? {})) put(key, state.filters[key] ?? '', '')
  return out
}

/** What the list routes take. */
export function toListParams(state: TableState) {
  return {
    q: state.q || undefined,
    sort: state.sort,
    order: state.order,
    page: state.page,
    page_size: state.pageSize,
    ...state.filters,
  }
}

export function useTableState(config: TableConfig) {
  const [search, setSearch] = useSearchParams()
  const state = useMemo(() => readTableState(search, config), [search, config])
  const change = useCallback(
    (next: TableChange, options: { replace?: boolean } = {}) =>
      setSearch((current) => writeTableState(current, config, next), {
        replace: options.replace ?? false,
        preventScrollReset: true,
      }),
    [setSearch, config],
  )
  return [state, change] as const
}
