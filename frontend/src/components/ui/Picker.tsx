import { Command } from 'cmdk'
import { ChevronsUpDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type Ref, useId, useState } from 'react'

export type Option = { id: number; label: string; detail?: string | null }

const CLEAR = '__clear__'

type Props = {
  id?: string
  value: Option | null
  placeholder: string
  options: Option[]
  loading: boolean
  search: string
  onSearch: (text: string) => void
  onChange: (option: Option | null) => void
  /** Offer a choice that clears the value, such as "No organization". */
  clearLabel?: string
  emptyText: string
  disabled?: boolean
  /** For the form to put the focus here when this field has an error. */
  ref?: Ref<HTMLButtonElement>
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** A searchable list in a popover (cmdk in Radix Popover). It searches the server as you type. */
export function Picker({
  id,
  value,
  placeholder,
  options,
  loading,
  search,
  onSearch,
  onChange,
  clearLabel,
  emptyText,
  disabled = false,
  ref,
  ...aria
}: Props) {
  const [open, setOpen] = useState(false)
  const popupId = useId()

  // The highlighted option. The list shows the last results until the new ones arrive, and the
  // arrow keys work on those. When the new results leave out the highlighted option, cmdk would
  // highlight nothing, and Enter would do nothing; this moves it to the first option instead.
  // It's set while rendering, as React advises for state that follows props, so the list never
  // shows with nothing highlighted.
  const [active, setActive] = useState('')
  const values = [...(clearLabel ? [CLEAR] : []), ...options.map((option) => String(option.id))]
  if (open && values.length > 0 && !values.includes(active)) setActive(values[0])

  function openChange(next: boolean) {
    setOpen(next)
    if (!next) setActive('')
  }

  function choose(option: Option | null) {
    onChange(option)
    openChange(false)
    onSearch('')
  }

  return (
    <Popover.Root open={open} onOpenChange={openChange}>
      <Popover.Trigger asChild disabled={disabled}>
        <button
          ref={ref}
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          // As Radix does for its trigger: the popup only exists while it's open.
          aria-controls={open ? popupId : undefined}
          aria-haspopup="listbox"
          className="input flex w-full min-w-0 items-center justify-between gap-2 text-left disabled:cursor-not-allowed"
          {...aria}
        >
          <span className={`truncate ${value ? '' : 'text-muted'}`}>{value ? value.label : placeholder}</span>
          <ChevronsUpDown size={16} className="shrink-0 text-muted" aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          id={popupId}
          align="start"
          sideOffset={6}
          className="z-[60] w-[var(--radix-popover-trigger-width)] min-w-64 rounded-2xl bg-raised p-1.5 shadow-float"
        >
          <Command shouldFilter={false} loop label={placeholder} value={active} onValueChange={setActive}>
            <Command.Input
              value={search}
              onValueChange={onSearch}
              placeholder="Type to search"
              className="input mb-1.5"
            />
            <Command.List className="max-h-64 overflow-y-auto">
              {clearLabel && (
                <Command.Item
                  value={CLEAR}
                  onSelect={() => choose(null)}
                  className="cursor-pointer rounded-xl px-3 py-2 text-muted data-[selected=true]:bg-well"
                >
                  {clearLabel}
                </Command.Item>
              )}
              {options.map((option) => (
                <Command.Item
                  key={option.id}
                  value={String(option.id)}
                  onSelect={() => choose(option)}
                  className="cursor-pointer rounded-xl px-3 py-2 data-[selected=true]:bg-well"
                >
                  <span className="block truncate font-medium">{option.label}</span>
                  {option.detail && <span className="block truncate text-[12.5px] text-muted">{option.detail}</span>}
                </Command.Item>
              ))}
              {!loading && options.length === 0 && <div className="px-3 py-2 text-muted">{emptyText}</div>}
              {loading && options.length === 0 && <div className="px-3 py-2 text-muted">Searching</div>}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
