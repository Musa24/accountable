/**
 * Light or dark mode (spec 4.1, 5.7 and 7.1). Dark mode is data-mode="dark" on <html>, which
 * styles/index.css reads, and the choice is kept in local storage. The inline script in index.html
 * sets the mode before the first frame with the same key, attribute and rules: keep the two the same.
 */

export type Mode = 'light' | 'dark'

export const MODE_KEY = 'accountable-mode'

/** The stored choice. Light unless "dark" is stored, and light when storage can't be read. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/** Switches the page at once and keeps the choice. When storage can't be written, the page still switches. */
export function setMode(mode: Mode): void {
  if (mode === 'dark') document.documentElement.dataset.mode = 'dark'
  else delete document.documentElement.dataset.mode
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    // Blocked or full: this page keeps the mode, and the next one starts light.
  }
}
