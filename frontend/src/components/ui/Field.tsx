import { type ReactElement, type ReactNode, cloneElement } from 'react'

/** What links a control to its label and messages. */
export type FieldProps = { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }

type Props = {
  id: string
  label: string
  optional?: boolean
  error?: string
  hint?: ReactNode
  className?: string
  /** The control. A function gets the props to spread on it, for controls wrapped in something else. */
  children: ReactElement<Record<string, unknown>> | ((props: FieldProps) => ReactNode)
}

/** A visible label linked to its field, "(optional)" where it applies, and an error linked by aria-describedby. */
export function Field({ id, label, optional = false, error, hint, className = '', children }: Props) {
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined
  const control: FieldProps = { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy }
  return (
    <div className={`grid min-w-0 content-start gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {typeof children === 'function' ? children(control) : cloneElement(children, control)}
      {hint && !error && (
        <p id={hintId} className="text-[12.5px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-[13px] font-medium text-raspberry-text">
          {error}
        </p>
      )}
    </div>
  )
}
