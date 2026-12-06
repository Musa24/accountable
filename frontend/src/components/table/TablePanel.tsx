import { type ReactNode, useEffect } from 'react'
import type { Page } from '../../api/types.ts'
import type { TableChange, TableState } from '../../lib/tableState.ts'
import { EmptyState } from '../ui/EmptyState.tsx'
import { SkeletonRows } from '../ui/Skeleton.tsx'
import { DataTable, type TableColumn } from './DataTable.tsx'
import { NoResults } from './NoResults.tsx'
import { Pager } from './Pager.tsx'
import { SearchBox } from './SearchBox.tsx'

type Props<T extends { id: number }> = {
  /** Plural and lower case, such as "deals". */
  noun: string
  state: TableState
  change: (next: TableChange, options?: { replace?: boolean }) => void
  data: Page<T> | undefined
  loading: boolean
  /** True while the rows on screen are from the previous search, sort or page. */
  stale: boolean
  columns: TableColumn<T>[]
  actions?: (row: T) => ReactNode
  /** Filters beside the search box. */
  toolbar?: ReactNode
  /** What to say when there are no rows and no search, such as "No contacts yet". */
  empty: { message: string; action?: ReactNode }
  shortcut?: boolean
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** The search box, the table, and the pager, with the loading and empty states. */
export function TablePanel<T extends { id: number }>({
  noun,
  state,
  change,
  data,
  loading,
  stale,
  columns,
  actions,
  toolbar,
  empty,
  shortcut = false,
}: Props<T>) {
  const total = data?.total ?? 0
  const last = Math.max(1, Math.ceil(total / state.pageSize))

  // After a delete, the page you're on may no longer exist.
  useEffect(() => {
    if (data && !stale && state.page > last) change({ page: last }, { replace: true })
  }, [data, stale, state.page, last, change])

  let body: ReactNode
  if (loading || !data) body = <SkeletonRows rows={8} />
  else if (total === 0 && state.q) body = <NoResults noun={noun} q={state.q} onClear={() => change({ q: '' })} />
  else if (total === 0) body = <EmptyState message={empty.message} action={empty.action} />
  else
    body = (
      <DataTable
        caption={capital(noun)}
        columns={columns}
        rows={data.items}
        sort={state.sort}
        order={state.order}
        onSort={(sort, order) => change({ sort, order })}
        actions={actions}
        busy={stale}
      />
    )

  return (
    // `contents` adds no box; the attribute lets a row's dialog find this table and its search box (RowActions).
    <div className="contents" data-table-area>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox
          value={state.q}
          onChange={(q) => change({ q }, { replace: true })}
          label={`Search ${noun}`}
          shortcut={shortcut}
        />
        {toolbar}
      </div>
      {body}
      {data && total > 0 && (
        <Pager
          noun={capital(noun)}
          page={state.page}
          pageSize={state.pageSize}
          total={total}
          onPage={(page) => change({ page })}
          onPageSize={(pageSize) => change({ pageSize })}
        />
      )}
    </div>
  )
}
