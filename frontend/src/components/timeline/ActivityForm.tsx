import { zodResolver } from '@hookform/resolvers/zod'
import { FileText, Mail, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { type FieldErrors, type UseFormRegister, useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { useSaveActivity } from '../../api/hooks.ts'
import type { Activity } from '../../api/types.ts'
import { localInput } from '../../lib/format.ts'
import { ACTIVITY_TYPES, type ActivityValues, activitySchema } from '../../lib/schemas.ts'
import { ACTIVITY_LABELS, type LoggedType } from '../../lib/timeline.ts'
import { FormDialog, showServerErrors } from '../forms/FormDialog.tsx'
import { Button } from '../ui/Button.tsx'
import { Field } from '../ui/Field.tsx'
import { useToast } from '../ui/Toast.tsx'

type ActivityOutput = z.output<typeof activitySchema>

export const ACTIVITY_ICONS = { note: FileText, call: Phone, email: Mail } as const

const FIELDS = ['type', 'description', 'occurred_at', 'follow_up_date', 'done'] as const

type FieldsProps = {
  idPrefix: string
  register: UseFormRegister<ActivityValues>
  errors: FieldErrors<ActivityValues>
  /** Editing adds Done, which needs a follow-up date. */
  done?: { followUp: string }
}

/** Note, Call or Email; description; when; follow-up date; and, when editing, Done (spec 4.8). */
function ActivityFields({ idPrefix, register, errors, done }: FieldsProps) {
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold">Type</legend>
        <div className="flex w-fit gap-1 rounded-input bg-well p-1">
          {ACTIVITY_TYPES.map((type) => {
            const Icon = ACTIVITY_ICONS[type]
            return (
              <label
                key={type}
                className="flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-semibold text-muted hover:text-ink has-checked:bg-panel has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cerulean"
              >
                <input type="radio" value={type} className="sr-only" {...register('type')} />
                <Icon size={15} aria-hidden="true" />
                {ACTIVITY_LABELS[type]}
              </label>
            )
          })}
        </div>
      </fieldset>
      <Field id={`${idPrefix}-description`} label="Description" error={errors.description?.message}>
        <textarea className="input min-h-20 resize-y" rows={3} {...register('description')} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id={`${idPrefix}-when`} label="When" error={errors.occurred_at?.message}>
          <input type="datetime-local" className="input num" {...register('occurred_at')} />
        </Field>
        <Field id={`${idPrefix}-follow-up`} label="Follow-up date" optional error={errors.follow_up_date?.message}>
          <input type="date" className="input num" {...register('follow_up_date')} />
        </Field>
      </div>
      {done && (
        // A checkbox has its label beside it, so this doesn't use Field's label-above layout.
        <div className="grid gap-1">
          <label className="flex w-fit items-center gap-2 text-[14px] font-semibold has-disabled:text-muted">
            <input
              type="checkbox"
              className="size-[18px] accent-cerulean-dark"
              disabled={!done.followUp}
              aria-invalid={errors.done ? true : undefined}
              aria-describedby={`${idPrefix}-done-note`}
              {...register('done')}
            />
            Done
          </label>
          <p
            id={`${idPrefix}-done-note`}
            className={`text-[12.5px] ${errors.done ? 'font-medium text-raspberry-dark' : 'text-muted'}`}
          >
            {errors.done?.message ??
              (done.followUp ? 'Done takes it off the dashboard.' : 'Only for activities with a follow-up date.')}
          </p>
        </div>
      )}
    </>
  )
}

function blank(): ActivityValues {
  return { type: 'note', description: '', occurred_at: localInput(new Date()), follow_up_date: '', done: false }
}

/** How often "When" catches up with the clock while it's left alone. */
const NOW_EVERY_MS = 30_000

/** At the top of a timeline: log a note, call or email on this contact or deal. */
export function ActivityForm({ on }: { on: { contact_id: number } | { deal_id: number } }) {
  const toast = useToast()
  const save = useSaveActivity()
  const [problem, setProblem] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    setValue,
    getFieldState,
    formState: { errors },
  } = useForm<ActivityValues, unknown, ActivityOutput>({
    resolver: zodResolver(activitySchema),
    defaultValues: blank(),
  })

  // "When" is now by default (spec 2.4), and the page may have been open a while: until the
  // salesperson changes it, it keeps up with the clock, and saving uses the moment of saving.
  const whenLeftAlone = () => !getFieldState('occurred_at').isDirty
  useEffect(() => {
    const timer = setInterval(() => {
      if (!getFieldState('occurred_at').isDirty) setValue('occurred_at', localInput(new Date()))
    }, NOW_EVERY_MS)
    return () => clearInterval(timer)
  }, [getFieldState, setValue])

  const submit = handleSubmit(async (parsed) => {
    setProblem(null)
    const input = whenLeftAlone() ? { ...parsed, occurred_at: new Date().toISOString() } : parsed
    try {
      await save.mutateAsync({ input: { ...input, ...on } })
      toast(`${ACTIVITY_LABELS[input.type]} logged`)
      reset(blank())
    } catch (error) {
      setProblem(showServerErrors(error, setError, FIELDS))
    }
  })

  return (
    <form onSubmit={submit} noValidate aria-label="Log activity" className="grid gap-4 rounded-card bg-well p-4">
      <ActivityFields idPrefix="activity-new" register={register} errors={errors} />
      {problem && (
        <p role="alert" className="text-[13px] font-medium text-raspberry-dark">
          {problem}
        </p>
      )}
      <div>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving' : 'Log activity'}
        </Button>
      </div>
    </form>
  )
}

/** Editing a note, call or email: the same fields, plus Done. */
export function EditActivity({ entry, onClose }: { entry: Activity & { type: LoggedType }; onClose: () => void }) {
  const toast = useToast()
  const save = useSaveActivity()
  const [problem, setProblem] = useState<string | null>(null)
  const label = ACTIVITY_LABELS[entry.type]
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<ActivityValues, unknown, ActivityOutput>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: entry.type,
      description: entry.description,
      occurred_at: localInput(new Date(entry.occurred_at)),
      follow_up_date: entry.follow_up_date ?? '',
      done: entry.done,
    },
  })
  const followUp = useWatch({ control, name: 'follow_up_date' })

  const submit = handleSubmit(async (input) => {
    setProblem(null)
    try {
      const saved = await save.mutateAsync({ id: entry.id, input })
      toast(`${ACTIVITY_LABELS[saved.type as LoggedType] ?? label} saved`)
      onClose()
    } catch (error) {
      setProblem(showServerErrors(error, setError, FIELDS))
    }
  })

  return (
    <FormDialog
      title={`Edit ${label.toLowerCase()}`}
      description="Change what was logged."
      onClose={onClose}
      dirty={isDirty}
      saving={save.isPending}
      submitLabel="Save changes"
      onSubmit={submit}
      error={problem}
    >
      <ActivityFields idPrefix="activity-edit" register={register} errors={errors} done={{ followUp }} />
    </FormDialog>
  )
}
