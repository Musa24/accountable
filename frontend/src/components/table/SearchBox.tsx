import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type Props = {
  value: string
  onChange: (text: string) => void
  /** Such as "Search deals". */
  label: string
  /** "/" puts the cursor here. Only one search box on a page takes it. */
  shortcut?: boolean
}

const PAUSE_MS = 300

function typingSomewhere(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/** Searches as you type, after a short pause. */
export function SearchBox({ value, onChange, label, shortcut = false }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)

  // Take changes made elsewhere, such as "Clear search" or the back button.
  if (value !== seen) {
    setSeen(value)
    if (value !== text.trim()) setText(value)
  }

  useEffect(() => {
    if (text.trim() === value) return
    const timer = setTimeout(() => onChange(text), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text, value, onChange])

  useEffect(() => {
    if (!shortcut) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      if (typingSomewhere(event.target) || document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      event.preventDefault()
      input.current?.focus()
      input.current?.select()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shortcut])

  return (
    <div className="relative w-full max-w-80">
      <Search
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={shortcut ? `${label}  ( / )` : label}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && text) {
            event.preventDefault()
            setText('')
            onChange('')
          }
        }}
        className="input pl-9"
      />
    </div>
  )
}
