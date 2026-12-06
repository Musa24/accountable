import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout. Radix Popover measures its trigger, and cmdk scrolls the
// highlighted choice into view, so both need these to exist.
class NoResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoResizeObserver
Element.prototype.scrollIntoView ??= function scrollIntoView() {}
// jsdom has no scrolling either, and prints "Not implemented" for each page change in AppShell.
window.scrollTo = function scrollTo() {}

// findBy and waitFor give up after 1 s by default. The first fetch and render in a file take over half a
// second, and past 1 s on a busy machine.
configure({ asyncUtilTimeout: 5_000 })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  // jsdom keeps both between the tests in a file: each test starts in light mode with nothing stored.
  localStorage.clear()
  delete document.documentElement.dataset.mode
})
