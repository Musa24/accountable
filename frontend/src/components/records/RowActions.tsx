import { Pencil, Trash } from 'lucide-react'
import { useCallback, useState } from 'react'
import { IconButton } from '../ui/IconButton.tsx'

/** Which row's Edit or Delete dialog is open. */
export type RowDialog = { kind: 'edit' | 'delete'; id: number } | null

/**
 * The open dialog, and `actions`: Edit and Delete for a table row. `actions` is the same function
 * on every render, so the table's rows can skip re-rendering while the next page loads.
 */
export function useRowDialog() {
  const [dialog, setDialog] = useState<RowDialog>(null)
  const actions = useCallback(
    (row: { id: number; name: string }) => (
      <RowActions
        name={row.name}
        onEdit={() => setDialog({ kind: 'edit', id: row.id })}
        onDelete={() => setDialog({ kind: 'delete', id: row.id })}
      />
    ),
    [],
  )
  return { dialog, close: () => setDialog(null), actions }
}

/** Edit and Delete at the end of a row, labelled for the record, such as "Edit Northwind Logistics". */
export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <IconButton label={`Edit ${name}`} icon={<Pencil size={16} aria-hidden="true" />} onClick={onEdit} />
      <IconButton label={`Delete ${name}`} tone="danger" icon={<Trash size={16} aria-hidden="true" />} onClick={onDelete} />
    </>
  )
}
