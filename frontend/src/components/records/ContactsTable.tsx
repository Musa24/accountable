import { type ReactNode, useMemo } from 'react'
import { Link } from 'react-router'
import { useContacts } from '../../api/hooks.ts'
import type { Contact, StatusCounts } from '../../api/types.ts'
import { number } from '../../lib/format.ts'
import { STATUSES } from '../../lib/schemas.ts'
import { STATUS_LABELS } from '../../lib/stages.ts'
import { type TableChange, type TableConfig, toListParams, useTableState } from '../../lib/tableState.ts'
import { ContactForm } from '../forms/ContactForm.tsx'
import type { TableColumn } from '../table/DataTable.tsx'
import { TablePanel } from '../table/TablePanel.tsx'
import { StatusBadge } from '../ui/Badge.tsx'
import { Button } from '../ui/Button.tsx'
import { DeleteRecord } from './DeleteRecord.tsx'
import { useRowDialog } from './RowActions.tsx'

const SORTS = ['name', 'organization', 'job_title', 'email', 'phone', 'status']

const NAME_LINK = 'font-semibold text-ink no-underline hover:text-cerulean-dark hover:underline'

const COLUMNS: TableColumn<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (row) => (
      <Link to={`/contacts/${row.id}`} className={NAME_LINK}>
        {row.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    cell: (row) =>
      row.organization_id !== null ? (
        <Link to={`/organizations/${row.organization_id}`} className="link">
          {row.organization_name}
        </Link>
      ) : (
        <span className="text-muted">No organization</span>
      ),
  },
  { id: 'job_title', header: 'Job title', cell: (row) => row.job_title ?? <span className="text-muted">–</span> },
  {
    id: 'email',
    header: 'Email',
    cell: (row) =>
      row.email ? (
        <a href={`mailto:${row.email}`} className="link">
          {row.email}
        </a>
      ) : (
        <span className="text-muted">–</span>
      ),
  },
  {
    id: 'phone',
    header: 'Phone',
    className: 'whitespace-nowrap',
    cell: (row) =>
      row.phone ? (
        <a href={`tel:${row.phone}`} className="link num">
          {row.phone}
        </a>
      ) : (
        <span className="text-muted">–</span>
      ),
  },
  { id: 'status', header: 'Status', cell: (row) => <StatusBadge status={row.status} /> },
]

function StatusFilter({
  value,
  counts,
  change,
}: {
  value: string | undefined
  counts?: StatusCounts
  change: (next: TableChange) => void
}) {
  const choices = [
    { key: '', label: 'All', n: counts?.all },
    ...STATUSES.map((key) => ({ key, label: STATUS_LABELS[key], n: counts?.[key] })),
  ]
  return (
    <div role="group" aria-label="Status" className="flex gap-1 rounded-full bg-well p-1">
      {choices.map((choice) => {
        const current = (value ?? '') === choice.key
        return (
          <button
            key={choice.key || 'all'}
            type="button"
            aria-pressed={current}
            onClick={() => change({ filters: { status: choice.key || null } })}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${
              current ? 'bg-ink text-white' : 'text-ink hover:bg-midnight-tint'
            }`}
          >
            {choice.label}{' '}
            <span className={`num text-[12px] ${current ? 'text-white' : 'text-muted'}`}>
              {choice.n === undefined ? '' : number(choice.n)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

type Props = {
  /** Keeps a small table's state apart in the address, such as "contacts". */
  prefix?: string
  /** Only this organization's contacts, on its page. */
  organizationId?: number
  onAdd: () => void
}

export function ContactsTable({ prefix, organizationId, onAdd }: Props) {
  const main = organizationId === undefined
  const config = useMemo<TableConfig>(
    () => ({ prefix, sorts: SORTS, filters: main ? { status: STATUSES } : undefined }),
    [prefix, main],
  )
  const [state, change] = useTableState(config)
  const result = useContacts({ ...toListParams(state), organization_id: organizationId })
  const { dialog, close, actions, deleted } = useRowDialog()
  const columns = useMemo(() => (main ? COLUMNS : COLUMNS.filter((column) => column.id !== 'organization')), [main])

  const status = state.filters.status as keyof typeof STATUS_LABELS | undefined
  let empty: { message: string; action?: ReactNode } = {
    message: 'No contacts yet',
    action: <Button onClick={onAdd}>Add contact</Button>,
  }
  if (status) empty = { message: `No contacts with the status ${STATUS_LABELS[status]}` }
  else if (!main)
    empty = { message: 'No contacts at this organization yet', action: <Button onClick={onAdd}>Add contact</Button> }

  return (
    <>
      <TablePanel
        noun="contacts"
        state={state}
        change={change}
        data={result.data}
        loading={result.isPending}
        stale={result.isPlaceholderData}
        columns={columns}
        shortcut={main}
        toolbar={main && <StatusFilter value={status} counts={result.data?.counts} change={change} />}
        empty={empty}
        actions={actions}
      />
      {dialog?.kind === 'edit' && <ContactForm id={dialog.id} onClose={close} />}
      {dialog?.kind === 'delete' && <DeleteRecord kind="contact" id={dialog.id} onClose={close} onDeleted={deleted} />}
    </>
  )
}
