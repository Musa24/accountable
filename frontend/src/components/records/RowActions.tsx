import { Pencil, Trash } from 'lucide-react'
import { type MouseEvent, useCallback, useRef, useState } from 'react'
import { IconButton } from '../ui/IconButton.tsx'

/** Which row's Edit or Delete dialog is open. */
export type RowDialog = { kind: 'edit' | 'delete'; id: number } | null

/**
 * The open dialog, and `actions`: Edit and Delete for a table row. `actions` is the same function
 * on every render, so the table's rows can skip re-rendering while the next page loads.
 */
export function useRowDialog() {
  const [dialog, setDialog] = useState<RowDialog>(null)
  // The table and search box the Delete button was in (TablePanel).
  const area = useRef<Element | null>(null)
  const actions = useCallback(
    (row: { id: number; name: string }) => (
      <RowActions
        name={row.name}
        onEdit={() => setDialog({ kind: 'edit', id: row.id })}
        onDelete={(event) => {
          area.current = event.currentTarget.closest('[data-table-area]')
          setDialog({ kind: 'delete', id: row.id })
        }}
      />
    ),
    [],
  )
  // After a delete the row and its Delete button have gone, so the dialog can't give the focus
  // back to it (spec 6). It goes to the table instead, or to the search box if that was the last
  // row, rather than to the top of the page. After the dialog's own focus handling, as the timeline does.
  const deleted = useCallback(() => {
    requestAnimationFrame(() => {
      const target =
        area.current?.querySelector<HTMLElement>('table') ??
        area.current?.querySelector<HTMLElement>('input[type="search"]')
      target?.focus()
    })
  }, [])
  return { dialog, close: () => setDialog(null), actions, deleted }
}

/** Edit and Delete at the end of a row, labelled for the record, such as "Edit Northwind Logistics". */
export function RowActions({
  name,
  onEdit,
  onDelete,
}: {
  name: string
  onEdit: () => void
  onDelete: (event: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <>
      <IconButton label={`Edit ${name}`} icon={<Pencil size={16} aria-hidden="true" />} onClick={onEdit} />
      <IconButton
        label={`Delete ${name}`}
        tone="danger"
        icon={<Trash size={16} aria-hidden="true" />}
        onClick={onDelete}
      />
    </>
  )
}
