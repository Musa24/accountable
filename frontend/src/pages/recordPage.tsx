import { Pencil, Trash } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { Button } from '../components/ui/Button.tsx'

/** The :id in the address, or null when it isn't a record id. */
export function useRecordId(): number | null {
  const { id } = useParams()
  return id && /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null
}

/** Which of the page header's dialogs is open. */
export function usePageDialog<T extends string>() {
  const [dialog, setDialog] = useState<T | null>(null)
  return { dialog, open: setDialog, close: () => setDialog(null) }
}

/** Edit and Delete in a record page's header. */
export function EditDelete({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <Button variant="secondary" icon={<Pencil size={16} aria-hidden="true" />} onClick={onEdit}>
        Edit
      </Button>
      <Button variant="secondary" icon={<Trash size={16} aria-hidden="true" />} onClick={onDelete}>
        Delete
      </Button>
    </>
  )
}
