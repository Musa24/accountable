import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'quiet'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-green text-on-bright hover:brightness-95',
  secondary: 'bg-midnight-soft text-ink hover:bg-midnight-tint',
  danger: 'bg-raspberry-dark text-white hover:brightness-95',
  quiet: 'bg-transparent text-muted hover:bg-well hover:text-ink',
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: 'md' | 'sm'
  icon?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

/** A fully rounded pill (spec 5.5). */
export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  children,
  type,
  ref,
  ...rest
}: ButtonProps) {
  const sizing = size === 'sm' ? 'px-3.5 py-1.5 text-[13px]' : 'px-[18px] py-2.5'
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-60 ${sizing} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
