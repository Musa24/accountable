import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { freshRecord, useIndustries, useOrganization, useSaveOrganization } from '../../api/hooks.ts'
import type { Organization, OrganizationInput } from '../../api/types.ts'
import { type OrganizationValues, organizationSchema } from '../../lib/schemas.ts'
import { Field } from '../ui/Field.tsx'
import { useToast } from '../ui/Toast.tsx'
import { FormDialog, errorMessages, showServerErrors } from './FormDialog.tsx'

type Props = {
  /** Edit this organization; without it, the form adds one. */
  id?: number
  onClose: () => void
  onSaved?: (organization: Organization) => void
}

const FIELDS = ['name', 'website', 'industry', 'notes'] as const

export function OrganizationForm({ id, onClose, onSaved }: Props) {
  const record = useOrganization(id ?? 0, id !== undefined)
  const initial = freshRecord(record)
  if (id !== undefined && !initial) {
    return (
      <FormDialog
        title="Edit organization"
        description="Loading this organization."
        onClose={onClose}
        loading={!record.error}
        error={record.error?.message}
      />
    )
  }
  return <OrganizationFields initial={initial} onClose={onClose} onSaved={onSaved} />
}

/** What the form starts with: the organization as it is, or a blank one. */
function startingValues(initial?: Organization): OrganizationValues {
  return {
    name: initial?.name ?? '',
    website: initial?.website ?? '',
    industry: initial?.industry ?? '',
    notes: initial?.notes ?? '',
  }
}

function OrganizationFields({ initial, onClose, onSaved }: Omit<Props, 'id'> & { initial?: Organization }) {
  const toast = useToast()
  const save = useSaveOrganization()
  const industries = useIndustries()
  const [problem, setProblem] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<OrganizationValues, unknown, OrganizationInput>({
    resolver: zodResolver(organizationSchema),
    defaultValues: startingValues(initial),
  })
  const messages = errorMessages(errors)

  const submit = handleSubmit(async (input) => {
    setProblem(null)
    try {
      const saved = await save.mutateAsync({ id: initial?.id, input })
      toast('Organization saved')
      onSaved?.(saved)
      onClose()
    } catch (error) {
      setProblem(showServerErrors(error, setError, FIELDS))
    }
  })

  return (
    <FormDialog
      title={initial ? 'Edit organization' : 'Add organization'}
      description={initial ? `Change the details of ${initial.name}.` : 'A company you sell to.'}
      onClose={onClose}
      dirty={isDirty}
      saving={save.isPending}
      submitLabel={initial ? 'Save changes' : 'Add organization'}
      onSubmit={submit}
      error={problem}
    >
      <Field id="organization-name" label="Name" error={messages.name}>
        <input className="input" autoComplete="off" {...register('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="organization-website" label="Website" optional error={messages.website}>
          <input
            className="input"
            inputMode="url"
            autoComplete="off"
            placeholder="northwind.example"
            {...register('website')}
          />
        </Field>
        <Field id="organization-industry" label="Industry" optional error={messages.industry}>
          <input className="input" list="industry-suggestions" autoComplete="off" {...register('industry')} />
        </Field>
      </div>
      <datalist id="industry-suggestions">
        {industries.data?.map((industry) => (
          <option key={industry} value={industry} />
        ))}
      </datalist>
      <Field id="organization-notes" label="Notes" optional error={messages.notes}>
        <textarea className="input min-h-24 resize-y" rows={4} {...register('notes')} />
      </Field>
    </FormDialog>
  )
}
