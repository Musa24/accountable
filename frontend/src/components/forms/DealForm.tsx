import { zodResolver } from '@hookform/resolvers/zod'
import { addDays } from 'date-fns'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useDeal, useMeta, useSaveDeal } from '../../api/hooks.ts'
import type { Deal, DealInput, Meta, StageKey } from '../../api/types.ts'
import { isoDay, toDay } from '../../lib/format.ts'
import { type DealValues, type Option, STAGES, dealSchema } from '../../lib/schemas.ts'
import { Field } from '../ui/Field.tsx'
import { useToast } from '../ui/Toast.tsx'
import { FormDialog, showServerErrors } from './FormDialog.tsx'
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
const NEW_DEAL_DAYS = 30

export function DealForm({ id, defaults, onClose, onSaved }: Props) {
  const meta = useMeta()
  const record = useDeal(id ?? 0, id !== undefined)
  const waiting = !meta.data || (id !== undefined && !record.data)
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
  return <DealFields meta={meta.data!} initial={record.data} defaults={defaults} onClose={onClose} onSaved={onSaved} />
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
  const stageInfo = (key: StageKey) => meta.stages.find((stage) => stage.key === key)!

  const startStage = initial?.stage ?? defaults.stage ?? 'new'
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<DealValues, unknown, DealInput>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      name: initial?.name ?? '',
      organization: initial
        ? { id: initial.organization_id, label: initial.organization_name }
        : (defaults.organization ?? null),
      contact: initial
        ? initial.contact_id !== null
          ? { id: initial.contact_id, label: initial.contact_name ?? '' }
          : null
        : (defaults.contact ?? null),
      stage: startStage,
      value: initial ? String(initial.value) : '',
      probability: String(initial?.probability ?? stageInfo(startStage).probability),
      close_date:
        initial?.close_date ??
        (stageInfo(startStage).open ? isoDay(addDays(toDay(meta.today), NEW_DEAL_DAYS)) : meta.today),
    },
  })

  const stage = useWatch({ control, name: 'stage' })
  const organization = useWatch({ control, name: 'organization' })
  const closed = !stageInfo(stage).open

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
      description={initial ? `Change the details of ${initial.name}.` : 'Something you hope to sell to an organization.'}
      onClose={onClose}
      dirty={isDirty}
      saving={save.isPending}
      submitLabel={initial ? 'Save changes' : 'Add deal'}
      onSubmit={submit}
      error={problem}
      width="max-w-2xl"
    >
      <Field id="deal-name" label="Name" error={errors.name?.message}>
        <input className="input" autoComplete="off" placeholder="Annual subscription, 40 seats" {...register('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="deal-organization" label="Organization" error={errors.organization?.message}>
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
                    if ((next?.id ?? null) !== (field.value?.id ?? null)) setValue('contact', null, { shouldDirty: true })
                    field.onChange(next)
                  }}
                />
              )}
            />
          )}
        </Field>
        <Field id="deal-contact" label="Main contact" optional error={errors.contact?.message}>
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
        <Field id="deal-stage" label="Stage" error={errors.stage?.message}>
          <select
            className="input"
            {...register('stage', {
              onChange: (event) => {
                const next = stageInfo(event.target.value as StageKey)
                setValue('probability', String(next.probability), { shouldDirty: true, shouldValidate: true })
                if (!next.open) setValue('close_date', meta.today, { shouldDirty: true, shouldValidate: true })
              },
            })}
          >
            {STAGES.map((key) => (
              <option key={key} value={key}>
                {stageInfo(key).label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="deal-value" label="Value (USD)" error={errors.value?.message}>
          <input className="input num" inputMode="numeric" autoComplete="off" placeholder="12500" {...register('value')} />
        </Field>
        <Field
          id="deal-probability"
          label="Probability of close (%)"
          error={errors.probability?.message}
          hint={closed ? `${stageInfo(stage).label} is always ${stageInfo(stage).probability}%.` : undefined}
        >
          <input
            className="input num read-only:bg-well read-only:text-muted"
            inputMode="numeric"
            autoComplete="off"
            readOnly={closed}
            {...register('probability')}
          />
        </Field>
        <Field id="deal-close-date" label={closed ? 'Close date' : 'Expected close date'} error={errors.close_date?.message}>
          <input className="input num" type="date" {...register('close_date')} />
        </Field>
      </div>
    </FormDialog>
  )
}
