import { type SortingState, type Updater, rowSortingFeature, tableFeatures, useTable } from '@tanstack/react-table'
import { type ReactNode, memo, useMemo } from 'react'
import type { Order } from '../../lib/tableState.ts'
import { SortHeader, ariaSort } from './SortHeader.tsx'

const features = tableFeatures({ rowSortingFeature })

export type TableColumn<T> = {
  /** The backend's sort key, such as "open_pipeline". */
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  sortable?: boolean
  /** Right-aligned figures in JetBrains Mono. */
  numeric?: boolean
  className?: string
}

type Props<T extends { id: number }> = {
  /** What the table lists, for screen readers, such as "Deals". */
  caption: string
  columns: TableColumn<T>[]
  rows: T[]
  sort: string
  order: Order
  onSort: (sort: string, order: Order) => void
  /** Edit and Delete at the end of each row. */
  actions?: (row: T) => ReactNode
  busy?: boolean
}

/** A table whose sorting and paging are done by the server. */
export function DataTable<T extends { id: number }>({
  caption,
  columns,
  rows,
  sort,
  order,
  onSort,
  actions,
  busy = false,
}: Props<T>) {
  const defs = useMemo(
    () =>
      columns.map((column) => ({
        id: column.id,
        // Sorting is done by the server; the table only needs something to read.
        accessorFn: () => null,
        header: () => column.header,
        cell: ({ row }: { row: { original: T } }) => column.cell(row.original),
        enableSorting: column.sortable ?? true,
        sortDescFirst: false,
      })),
    [columns],
  )
  const sorting = useMemo<SortingState>(() => [{ id: sort, desc: order === 'desc' }], [sort, order])

  const table = useTable({
    features,
    columns: defs,
    data: rows,
    state: { sorting },
    onSortingChange: (updater: Updater<SortingState>) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      if (next[0]) onSort(next[0].id, next[0].desc ? 'desc' : 'asc')
    },
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    getRowId: (row: T) => String(row.id),
  })

  const byId = new Map(columns.map((column) => [column.id, column]))

  return (
    // Relative, so screen-reader-only text in the table scrolls with it rather than widening the page.
    <div className={`relative overflow-x-auto transition-opacity ${busy ? 'opacity-60' : ''}`}>
      {/* tabIndex -1: the focus can come here after a row is deleted (RowActions). */}
      <table tabIndex={-1} aria-busy={busy || undefined} className="w-full border-separate border-spacing-0 text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const column = byId.get(header.column.id)
                const sorted = header.column.getIsSorted()
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={header.column.getCanSort() ? ariaSort(sorted) : undefined}
                    className={`px-2 pb-2.5 align-bottom text-[12.5px] font-semibold text-muted ${column?.numeric ? 'text-right' : ''}`}
                  >
                    <SortHeader
                      label={<table.FlexRender header={header} />}
                      sorted={sorted}
                      numeric={column?.numeric}
                      onSort={header.column.getCanSort() ? header.column.getToggleSortingHandler() : undefined}
                    />
                  </th>
                )
              })}
              {actions && (
                <th scope="col" className="w-px px-2 pb-2.5">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          ))}
        </thead>
        <Body columns={columns} rows={rows} actions={actions} />
      </table>
    </div>
  )
}

type BodyProps<T> = { columns: TableColumn<T>[]; rows: T[]; actions?: (row: T) => ReactNode }

/**
 * The rows, drawn straight from each column's `cell`. Memoised: while the next page, search or
 * sort loads, the table re-renders to mark the old rows busy, and skipping the rows then lets the
 * request start about 100 ms sooner in dev mode (spec 7.6).
 */
const Body = memo(function Body<T extends { id: number }>({ columns, rows, actions }: BodyProps<T>) {
  return (
    <tbody>
      {rows.map((row) => (
        <tr key={row.id} className="group">
          {columns.map((column) => (
            <td
              key={column.id}
              className={`px-2 py-2.5 align-middle group-hover:bg-hover first:rounded-l-xl last:rounded-r-xl ${
                column.numeric ? 'num text-right text-[13px] whitespace-nowrap' : ''
              } ${column.className ?? ''}`}
            >
              {column.cell(row)}
            </td>
          ))}
          {actions && (
            <td className="px-2 py-1.5 align-middle group-hover:bg-hover last:rounded-r-xl">
              <div className="flex justify-end gap-1">{actions(row)}</div>
            </td>
          )}
        </tr>
      ))}
    </tbody>
  )
}) as <T extends { id: number }>(props: BodyProps<T>) => ReactNode
