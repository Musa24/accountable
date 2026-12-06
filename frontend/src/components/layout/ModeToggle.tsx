import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { type Mode, readMode, setMode } from '../../lib/mode.ts'

/**
 * Switches between light and dark mode at once, with no reload, so nothing on the page is lost
 * (spec 4.1). It names the mode it switches to, and looks like a sidebar link that isn't current.
 */
export function ModeToggle() {
  // The inline script in index.html has already set the page from the same stored choice.
  const [mode, setShown] = useState<Mode>(readMode)
  const next: Mode = mode === 'dark' ? 'light' : 'dark'
  const Icon = next === 'dark' ? Moon : Sun

  function toggle() {
    setMode(next)
    setShown(next)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-left text-[14.5px] font-medium text-ink hover:bg-midnight-soft"
    >
      <Icon size={18} aria-hidden="true" className="text-muted" />
      {next === 'dark' ? 'Dark mode' : 'Light mode'}
    </button>
  )
}
