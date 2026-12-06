import { type FormEvent, type ReactNode, useState } from 'react'
import type { FieldErrors, FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '../../api/client.ts'
import { SERVER_FIELDS } from '../../lib/schemas.ts'
import { Button } from '../ui/Button.tsx'
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx'
import { Dialog } from '../ui/Dialog.tsx'
import { Skeleton } from '../ui/Skeleton.tsx'

type Props = {
  title: string
  description: string
  onClose: () => void
  /** Unsaved changes: closing asks "Discard your changes?" first. */
  dirty?: boolean
  saving?: boolean
  /** The record is still loading. */
  loading?: boolean
  submitLabel?: string
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
  /** A problem that isn't about one field, such as the server being down. */
  error?: string | null
  /** A Tailwind max-width, for forms with more fields side by side. */
  width?: string
  children?: ReactNode
}

/**
 * An add or edit form in a dialog (spec 4.8). It's on screen while it's mounted:
 * the page mounts it to open it and unmounts it to close it.
 */
export function FormDialog({
  title,
  description,
  onClose,
  dirty = false,
  saving = false,
  loading = false,
  submitLabel = 'Save',
  onSubmit,
  error,
  width,
  children,
}: Props) {
  const [asking, setAsking] = useState(false)

  function close() {
    if (dirty && !saving) setAsking(true)
    else onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()} title={title} description={description} width={width}>
      {loading ? (
        <div className="grid gap-4" role="status" aria-label="Loading">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : !onSubmit ? (
        // The record couldn't be loaded, so there's nothing to save: the problem, and a way out.
        // Without this, a Save button would submit the bare form and reload the page.
        <div className="grid gap-4">
          {error && (
            <p role="alert" className="rounded-input bg-raspberry-tint px-3 py-2 text-[13px] font-medium text-ink">
              {error}
            </p>
          )}
          <div className="mt-2 flex justify-end">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          {children}
          {error && (
            <p role="alert" className="rounded-input bg-raspberry-tint px-3 py-2 text-[13px] font-medium text-ink">
              {error}
            </p>
          )}
          <div className="mt-2 flex justify-end gap-3">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving' : submitLabel}
            </Button>
          </div>
        </form>
      )}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Discard your changes?"
        description="What you've changed in this form won't be saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setAsking(false)
          onClose()
        }}
      />
    </Dialog>
  )
}

/** Each field's error message by field name, for Field's `error`: `messages.name` rather than `errors.name?.message`. */
export function errorMessages<T extends FieldValues>(errors: FieldErrors<T>): Partial<Record<keyof T, string>> {
  const messages: Partial<Record<keyof T, string>> = {}
  for (const [field, error] of Object.entries(errors)) {
    if (typeof error?.message === 'string') messages[field as keyof T] = error.message
  }
  return messages
}

/**
 * Puts the backend's field errors under their fields, focusing the first one.
 * Returns a message for anything that isn't about a field in this form.
 */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'
  if (error.kind !== 'fields') return error.message
  let first = true
  const other: string[] = []
  for (const [serverField, message] of Object.entries(error.fields)) {
    const field = SERVER_FIELDS[serverField] ?? serverField
    if (fields.includes(field)) {
      setError(field as Path<T>, { type: 'server', message }, { shouldFocus: first })
      first = false
    } else {
      other.push(message)
    }
  }
  return other.length ? other.join(' ') : null
}
