import { type ReactNode, useMemo } from 'react'
import { Link } from 'react-router'
import { useDeals } from '../../api/hooks.ts'
import type { Deal } from '../../api/types.ts'
import { date, money, percent } from '../../lib/format.ts'
import { STAGES } from '../../lib/schemas.ts'
import { STAGE_LABELS } from '../../lib/stages.ts'
import { type TableConfig, toListParams, useTableState } from '../../lib/tableState.ts'
import { DealForm } from '../forms/DealForm.tsx'
import type { TableColumn } from '../table/DataTable.tsx'
import { TablePanel } from '../table/TablePanel.tsx'
import { LateBadge, StageBadge } from '../ui/Badge.tsx'
import { Button } from '../ui/Button.tsx'
import { DeleteRecord } from './DeleteRecord.tsx'
import { useRowDialog } from './RowActions.tsx'

const SORTS = ['name', 'organization', 'contact', 'stage', 'value', 'probability', 'expected_revenue', 'close_date']
export const STAGE_FILTERS = ['open', 'late', ...STAGES] as const

const NONE = <span className="text-muted">–</span>

const COLUMNS: TableColumn<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    className: 'min-w-44',
    cell: (row) => (
      <Link
        to={`/deals/${row.id}`}
        className="font-semibold text-ink no-underline hover:text-cerulean-dark hover:underline"
      >
        {row.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    className: 'min-w-32',
    cell: (row) => (
      <Link to={`/organizations/${row.organization_id}`} className="link">
        {row.organization_name}
      </Link>
    ),
  },
  {
    id: 'contact',
    header: 'Main contact',
    cell: (row) =>
      row.contact_id !== null ? (
        <Link to={`/contacts/${row.contact_id}`} className="link">
          {row.contact_name}
        </Link>
      ) : (
        NONE
      ),
  },
  { id: 'stage', header: 'Stage', cell: (row) => <StageBadge stage={row.stage} /> },
  { id: 'value', header: 'Value (USD)', numeric: true, cell: (row) => money(row.value) },
  { id: 'probability', header: 'Probability', numeric: true, cell: (row) => percent(row.probability) },
  {
    id: 'expected_revenue',
    header: 'Expected revenue (USD)',
    numeric: true,
    cell: (row) => (row.expected_revenue === null ? NONE : money(row.expected_revenue)),
  },
  {
    id: 'close_date',
    header: 'Close date',
    className: 'whitespace-nowrap',
    cell: (row) => (
      <span className="flex flex-col items-start gap-1">
        <span className="num text-[13px]">{date(row.close_date)}</span>
        {row.late && <LateBadge days={row.days_late} compact />}
      </span>
    ),
  },
]

const FILTER_LABELS: Record<string, string> = { open: 'Open', late: 'Late', ...STAGE_LABELS }

function emptyMessage(filter: string | undefined): string {
  if (filter === 'open') return 'No open deals'
  if (filter === 'late') return 'No late deals'
  if (filter) return `No deals at ${FILTER_LABELS[filter]}`
  return 'No deals yet'
}

type Props = {
  /** Keeps a small table's state apart in the address, such as "deals". */
  prefix?: string
  /** Only this organization's deals, on its page. */
  organizationId?: number
  /** Only deals where this contact is the main contact, on their page. */
  contactId?: number
  onAdd?: () => void
}

export function DealsTable({ prefix, organizationId, contactId, onAdd }: Props) {
  const main = organizationId === undefined && contactId === undefined
  const config = useMemo<TableConfig>(
    () => ({ prefix, sorts: SORTS, filters: main ? { stage: STAGE_FILTERS } : undefined }),
    [prefix, main],
  )
  const [state, change] = useTableState(config)
  const result = useDeals({ ...toListParams(state), organization_id: organizationId, contact_id: contactId })
  const { dialog, close, actions, deleted } = useRowDialog()
  // On a record's page, leave out what every row would repeat. A main contact is always
  // at the deal's organization (spec 3.7), so a contact's deals are all with theirs.
  const columns = useMemo(
    () =>
      COLUMNS.filter(
        (column) =>
          !(organizationId !== undefined && column.id === 'organization') &&
          !(contactId !== undefined && (column.id === 'contact' || column.id === 'organization')),
      ),
    [organizationId, contactId],
  )

  const filter = state.filters.stage
  const add = onAdd ? <Button onClick={onAdd}>Add deal</Button> : undefined
  let empty: { message: string; action?: ReactNode } = {
    message: emptyMessage(filter),
    action: filter ? undefined : add,
  }
  if (organizationId !== undefined) empty = { message: 'No deals with this organization yet', action: add }
  if (contactId !== undefined) empty = { message: 'Not the main contact on any deals', action: add }

  const stageFilter = main && (
    <div className="flex items-center gap-2">
      <label htmlFor="deal-stage-filter" className="text-[13px] font-semibold">
        Stage
      </label>
      <select
        id="deal-stage-filter"
        className="input w-auto py-2 pr-8"
        value={filter ?? ''}
        onChange={(event) => change({ filters: { stage: event.target.value || null } })}
      >
        <option value="">All stages</option>
        {STAGE_FILTERS.map((key) => (
          <option key={key} value={key}>
            {FILTER_LABELS[key]}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <>
      <TablePanel
        noun="deals"
        state={state}
        change={change}
        data={result.data}
        loading={result.isPending}
        stale={result.isPlaceholderData}
        columns={columns}
        shortcut={main}
        toolbar={stageFilter}
        empty={empty}
        actions={actions}
      />
      {dialog?.kind === 'edit' && <DealForm id={dialog.id} onClose={close} />}
      {dialog?.kind === 'delete' && <DeleteRecord kind="deal" id={dialog.id} onClose={close} onDeleted={deleted} />}
    </>
  )
}
