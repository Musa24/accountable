import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { freshRecord, useContact, useSaveContact } from '../../api/hooks.ts'
import type { ContactDetail, ContactInput, ContactSaved } from '../../api/types.ts'
import { count } from '../../lib/format.ts'
import { type ContactValues, type Option, STATUSES, contactSchema } from '../../lib/schemas.ts'
import { STATUS_LABELS } from '../../lib/stages.ts'
import { Field } from '../ui/Field.tsx'
import { useToast } from '../ui/Toast.tsx'
import { FormDialog, errorMessages, showServerErrors } from './FormDialog.tsx'
import { OrganizationPicker } from './pickers.tsx'

type Props = {
  /** Edit this contact; without it, the form adds one. */
  id?: number
  /** Filled in when adding from an organization's page. */
  organization?: Option
  onClose: () => void
  onSaved?: (contact: ContactSaved) => void
}

const FIELDS = ['name', 'email', 'phone', 'job_title', 'organization', 'status'] as const

export function ContactForm({ id, organization, onClose, onSaved }: Props) {
  const record = useContact(id ?? 0, id !== undefined)
  const initial = freshRecord(record)
  if (id !== undefined && !initial) {
    return (
      <FormDialog
        title="Edit contact"
        description="Loading this contact."
        onClose={onClose}
        loading={!record.error}
        error={record.error?.message}
      />
    )
  }
  return <ContactFields initial={initial} organization={organization} onClose={onClose} onSaved={onSaved} />
}

/** "Ana Ruiz is the main contact on 2 deals with Northwind Logistics. Those deals will have no main contact." */
export function organizationChangeWarning(contact: ContactDetail): string {
  const those = contact.deal_count === 1 ? 'That deal' : 'Those deals'
  return `${contact.name} is the main contact on ${count(contact.deal_count, 'deal')} with ${contact.organization_name}. ${those} will have no main contact.`
}

/** What the form starts with: the contact as they are, or a new lead at the organization it was added from. */
function startingValues(initial: ContactDetail | undefined, organization: Option | undefined): ContactValues {
  if (!initial) {
    return { name: '', email: '', phone: '', job_title: '', organization: organization ?? null, status: 'lead' }
  }
  return {
    name: initial.name,
    email: initial.email ?? '',
    phone: initial.phone ?? '',
    job_title: initial.job_title ?? '',
    organization:
      initial.organization_id != null ? { id: initial.organization_id, label: initial.organization_name ?? '' } : null,
    status: initial.status,
  }
}

export function ContactFields({
  initial,
  organization,
  onClose,
  onSaved,
}: Omit<Props, 'id'> & { initial?: ContactDetail }) {
  const toast = useToast()
  const save = useSaveContact()
  const [problem, setProblem] = useState<string | null>(null)
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<ContactValues, unknown, ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: startingValues(initial, organization),
  })
  const messages = errorMessages(errors)

  const chosen = useWatch({ control, name: 'organization' })
  const warn = initial !== undefined && initial.deal_count > 0 && (chosen?.id ?? null) !== initial.organization_id

  const submit = handleSubmit(async (input) => {
    setProblem(null)
    try {
      const saved = await save.mutateAsync({ id: initial?.id, input })
      toast('Contact saved')
      onSaved?.(saved)
      onClose()
    } catch (error) {
      setProblem(showServerErrors(error, setError, FIELDS))
    }
  })

  return (
    <FormDialog
      title={initial ? 'Edit contact' : 'Add contact'}
      description={initial ? `Change the details of ${initial.name}.` : 'A person you talk to.'}
      onClose={onClose}
      dirty={isDirty}
      saving={save.isPending}
      submitLabel={initial ? 'Save changes' : 'Add contact'}
      onSubmit={submit}
      error={problem}
    >
      <Field id="contact-name" label="Name" error={messages.name}>
        <input className="input" autoComplete="off" {...register('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="contact-email" label="Email" optional error={messages.email}>
          <input className="input" type="email" autoComplete="off" {...register('email')} />
        </Field>
        <Field id="contact-phone" label="Phone" optional error={messages.phone}>
          <input className="input" type="tel" autoComplete="off" {...register('phone')} />
        </Field>
        <Field id="contact-job-title" label="Job title" optional error={messages.job_title}>
          <input className="input" autoComplete="off" {...register('job_title')} />
        </Field>
        <Field id="contact-status" label="Status" error={messages.status}>
          <select className="input" {...register('status')}>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="contact-organization" label="Organization" optional error={messages.organization}>
        {(props) => (
          <Controller
            control={control}
            name="organization"
            render={({ field }) => (
              <OrganizationPicker
                {...props}
                optional
                value={field.value ?? null}
                onChange={field.onChange}
                ref={field.ref}
              />
            )}
          />
        )}
      </Field>
      {warn && initial && (
        <p role="status" className="rounded-input bg-marigold-tint px-3 py-2.5 text-[13px] text-ink">
          {organizationChangeWarning(initial)}
        </p>
      )}
    </FormDialog>
  )
}
