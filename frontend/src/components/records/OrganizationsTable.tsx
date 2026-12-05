import { Link } from 'react-router'
import { useOrganizations } from '../../api/hooks.ts'
import type { OrganizationRow } from '../../api/types.ts'
import { money, number } from '../../lib/format.ts'
import { type TableConfig, toListParams, useTableState } from '../../lib/tableState.ts'
import type { TableColumn } from '../table/DataTable.tsx'
import { TablePanel } from '../table/TablePanel.tsx'
import { Button } from '../ui/Button.tsx'
import { OrganizationForm } from '../forms/OrganizationForm.tsx'
import { DeleteRecord } from './DeleteRecord.tsx'
import { useRowDialog } from './RowActions.tsx'

const CONFIG: TableConfig = {
  sorts: ['name', 'industry', 'website', 'contact_count', 'open_deal_count', 'open_pipeline'],
}

/** "northwind.example" for "https://northwind.example/". */
export function siteName(url: string): string {
  return url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/\/$/, '')
}

const COLUMNS: TableColumn<OrganizationRow>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (row) => (
      <Link to={`/organizations/${row.id}`} className="font-semibold text-ink no-underline hover:text-cerulean-dark hover:underline">
        {row.name}
      </Link>
    ),
  },
  { id: 'industry', header: 'Industry', cell: (row) => row.industry ?? <span className="text-muted">–</span> },
  {
    id: 'website',
    header: 'Website',
    cell: (row) =>
      row.website ? (
        <a href={row.website} target="_blank" rel="noreferrer" className="link">
          {siteName(row.website)}
        </a>
      ) : (
        <span className="text-muted">–</span>
      ),
  },
  { id: 'contact_count', header: 'Contacts', numeric: true, cell: (row) => number(row.contact_count) },
  { id: 'open_deal_count', header: 'Open deals', numeric: true, cell: (row) => number(row.open_deal_count) },
  { id: 'open_pipeline', header: 'Open pipeline (USD)', numeric: true, cell: (row) => money(row.open_pipeline) },
]

export function OrganizationsTable({ onAdd }: { onAdd: () => void }) {
  const [state, change] = useTableState(CONFIG)
  const result = useOrganizations(toListParams(state))
  const { dialog, close, actions } = useRowDialog()

  return (
    <>
      <TablePanel
        noun="organizations"
        state={state}
        change={change}
        data={result.data}
        loading={result.isPending}
        stale={result.isPlaceholderData}
        columns={COLUMNS}
        shortcut
        empty={{ message: 'No organizations yet', action: <Button onClick={onAdd}>Add organization</Button> }}
        actions={actions}
      />
      {dialog?.kind === 'edit' && <OrganizationForm id={dialog.id} onClose={close} />}
      {dialog?.kind === 'delete' && <DeleteRecord kind="organization" id={dialog.id} onClose={close} />}
    </>
  )
}
