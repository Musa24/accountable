import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MODE_KEY, readMode, setMode } from './mode.ts'

const html = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
})

describe('readMode', () => {
  it('is light with nothing stored', () => {
    expect(readMode()).toBe('light')
  })

  it('is dark with "dark" stored', () => {
    localStorage.setItem(MODE_KEY, 'dark')
    expect(readMode()).toBe('dark')
  })

  it.each(['purple', '', 'Dark', 'light'])('is light with %j stored', (value) => {
    localStorage.setItem(MODE_KEY, value)
    expect(readMode()).toBe('light')
  })
})

describe('setMode', () => {
  it('dark sets data-mode="dark" on <html> and stores dark', () => {
    setMode('dark')
    expect(html).toHaveAttribute('data-mode', 'dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
    expect(readMode()).toBe('dark')
  })

  it('light removes the attribute and stores light', () => {
    setMode('dark')
    setMode('light')
    expect(html).not.toHaveAttribute('data-mode')
    expect(localStorage.getItem(MODE_KEY)).toBe('light')
    expect(readMode()).toBe('light')
  })
})

describe('when local storage is blocked', () => {
  const blocked = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  }

  // "dark" is stored first in each, so reading light shows the block took effect.
  beforeEach(() => {
    localStorage.setItem(MODE_KEY, 'dark')
  })

  it('reads as light, and switching still changes the page without throwing, when reading and writing throw', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)

    expect(readMode()).toBe('light')
    expect(() => setMode('dark')).not.toThrow()
    expect(html).toHaveAttribute('data-mode', 'dark')
    expect(() => setMode('light')).not.toThrow()
    expect(html).not.toHaveAttribute('data-mode')
  })

  it('does the same when even reaching local storage throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blocked)

    expect(readMode()).toBe('light')
    expect(() => setMode('dark')).not.toThrow()
    expect(html).toHaveAttribute('data-mode', 'dark')
  })
})
