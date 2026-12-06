import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { freshRecord, useDeal, useMeta, useSaveDeal } from '../../api/hooks.ts'
import type { Deal, DealInput, Meta, StageInfo, StageKey } from '../../api/types.ts'
import { type DealValues, type Option, STAGES, dealSchema } from '../../lib/schemas.ts'
import { Field } from '../ui/Field.tsx'
import { useToast } from '../ui/Toast.tsx'
import { FormDialog, errorMessages, showServerErrors } from './FormDialog.tsx'
import { ContactPicker, OrganizationPicker } from './pickers.tsx'

/** What a new deal's form starts with, such as the organization whose page it was added from. */
export type DealDefaults = { organization?: Option; contact?: Option; stage?: StageKey }

type Props = {
  /** Edit this deal; without it, the form adds one. */
  id?: number
  defaults?: DealDefaults
  onClose: () => void
  onSaved?: (deal: Deal) => void
}

const FIELDS = ['name', 'organization', 'contact', 'stage', 'value', 'probability', 'close_date'] as const

export function DealForm({ id, defaults, onClose, onSaved }: Props) {
  const meta = useMeta()
  const record = useDeal(id ?? 0, id !== undefined)
  const initial = freshRecord(record)
  const waiting = !meta.data || (id !== undefined && !initial)
  if (waiting) {
    const error = meta.error ?? record.error
    return (
      <FormDialog
        title={id === undefined ? 'Add deal' : 'Edit deal'}
        description="Loading this deal."
        onClose={onClose}
        loading={!error}
        error={error?.message}
      />
    )
  }
  return <DealFields meta={meta.data!} initial={initial} defaults={defaults} onClose={onClose} onSaved={onSaved} />
}

/** A stage's label, usual probability and whether it's open, as /api/meta gives them. */
function stageInfo(meta: Meta, key: StageKey): StageInfo {
  return meta.stages.find((stage) => stage.key === key)!
}

/**
 * What the form starts with: the deal as it is, or a new one from the defaults, with its stage's
 * probability and a close date to match.
 */
function startingValues(meta: Meta, initial: Deal | undefined, defaults: DealDefaults): DealValues {
  if (initial) {
    return {
      name: initial.name,
      organization: { id: initial.organization_id, label: initial.organization_name },
      contact: initial.contact_id !== null ? { id: initial.contact_id, label: initial.contact_name ?? '' } : null,
      stage: initial.stage,
      value: String(initial.value),
      probability: String(initial.probability),
      close_date: initial.close_date,
    }
  }
  const stage = stageInfo(meta, defaults.stage ?? 'new')
  return {
    name: '',
    organization: defaults.organization ?? null,
    contact: defaults.contact ?? null,
    stage: stage.key,
    value: '',
    probability: String(stage.probability),
    close_date: stage.open ? meta.default_close_date : meta.today,
  }
}

export function DealFields({
  meta,
  initial,
  defaults = {},
  onClose,
  onSaved,
}: Omit<Props, 'id'> & { meta: Meta; initial?: Deal }) {
  const toast = useToast()
  const save = useSaveDeal()
  const [problem, setProblem] = useState<string | null>(null)
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<DealValues, unknown, DealInput>({
    resolver: zodResolver(dealSchema),
    defaultValues: startingValues(meta, initial, defaults),
  })
  const messages = errorMessages(errors)

  const stage = useWatch({ control, name: 'stage' })
  const organization = useWatch({ control, name: 'organization' })
  const current = stageInfo(meta, stage)
  const closed = !current.open

  const submit = handleSubmit(async (input) => {
    setProblem(null)
    try {
      const saved = await save.mutateAsync({ id: initial?.id, input })
      toast('Deal saved')
      onSaved?.(saved)
      onClose()
    } catch (error) {
      setProblem(showServerErrors(error, setError, FIELDS))
    }
  })

  return (
    <FormDialog
      title={initial ? 'Edit deal' : 'Add deal'}
      description={
        initial ? `Change the details of ${initial.name}.` : 'Something you hope to sell to an organization.'
      }
      onClose={onClose}
      dirty={isDirty}
      saving={save.isPending}
      submitLabel={initial ? 'Save changes' : 'Add deal'}
      onSubmit={submit}
      error={problem}
      width="max-w-2xl"
    >
      <Field id="deal-name" label="Name" error={messages.name}>
        <input className="input" autoComplete="off" placeholder="Annual subscription, 40 seats" {...register('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="deal-organization" label="Organization" error={messages.organization}>
          {(props) => (
            <Controller
              control={control}
              name="organization"
              render={({ field }) => (
                <OrganizationPicker
                  {...props}
                  value={field.value ?? null}
                  ref={field.ref}
                  onChange={(next) => {
                    // A main contact must be at the deal's organization (spec 3.7).
                    if ((next?.id ?? null) !== (field.value?.id ?? null))
                      setValue('contact', null, { shouldDirty: true })
                    field.onChange(next)
                  }}
                />
              )}
            />
          )}
        </Field>
        <Field id="deal-contact" label="Main contact" optional error={messages.contact}>
          {(props) => (
            <Controller
              control={control}
              name="contact"
              render={({ field }) => (
                <ContactPicker
                  {...props}
                  organizationId={organization?.id ?? null}
                  value={field.value ?? null}
                  onChange={field.onChange}
                  ref={field.ref}
                />
              )}
            />
          )}
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field id="deal-stage" label="Stage" error={messages.stage}>
          <select
            className="input"
            {...register('stage', {
              onChange: (event) => {
                const next = stageInfo(meta, event.target.value as StageKey)
                setValue('probability', String(next.probability), { shouldDirty: true, shouldValidate: true })
                if (!next.open) setValue('close_date', meta.today, { shouldDirty: true, shouldValidate: true })
              },
            })}
          >
            {STAGES.map((key) => (
              <option key={key} value={key}>
                {stageInfo(meta, key).label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="deal-value" label="Value (USD)" error={messages.value}>
          <input
            className="input num"
            inputMode="numeric"
            autoComplete="off"
            placeholder="12500"
            {...register('value')}
          />
        </Field>
        <Field
          id="deal-probability"
          label="Probability of close (%)"
          error={messages.probability}
          hint={closed ? `${current.label} is always ${current.probability}%.` : undefined}
        >
          <input
            className="input num read-only:bg-well read-only:text-muted"
            inputMode="numeric"
            autoComplete="off"
            readOnly={closed}
            {...register('probability')}
          />
        </Field>
        <Field id="deal-close-date" label={closed ? 'Close date' : 'Expected close date'} error={messages.close_date}>
          <input className="input num" type="date" {...register('close_date')} />
        </Field>
      </div>
    </FormDialog>
  )
}
