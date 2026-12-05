import { type RecordKind, useDeletePreview, useDeleteRecord } from '../../api/hooks.ts'
import type { ContactPreview, DealPreview, OrganizationPreview } from '../../api/types.ts'
import { contactQuestion, dealQuestion, organizationQuestion } from '../../lib/deletes.ts'
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx'
import { useToast } from '../ui/Toast.tsx'

const LABEL: Record<RecordKind, string> = { organization: 'Organization', contact: 'Contact', deal: 'Deal' }

function question(kind: RecordKind, preview: unknown): string {
  if (kind === 'organization') return organizationQuestion(preview as OrganizationPreview)
  if (kind === 'contact') return contactQuestion(preview as ContactPreview)
  return dealQuestion(preview as DealPreview)
}

type Props = {
  kind: RecordKind
  id: number
  onClose: () => void
  /** Such as going back to the table after deleting from the record's page. */
  onDeleted?: () => void
}

/** Asks first, with what else goes (spec 3.8). On screen while it's mounted. */
export function DeleteRecord({ kind, id, onClose, onDeleted }: Props) {
  const toast = useToast()
  const preview = useDeletePreview(kind, id)
  const remove = useDeleteRecord(kind)

  let description = 'Checking what else this deletes.'
  if (preview.data) description = question(kind, preview.data)
  else if (preview.error) description = preview.error.message

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete ${LABEL[kind].toLowerCase()}`}
      description={description}
      confirmLabel="Delete"
      busy={!preview.data || remove.isPending}
      onConfirm={() =>
        remove.mutate(id, {
          onSuccess: () => {
            toast(`${LABEL[kind]} deleted`)
            onClose()
            onDeleted?.()
          },
          onError: (error) => toast(error.message, 'error'),
        })
      }
    />
  )
}
