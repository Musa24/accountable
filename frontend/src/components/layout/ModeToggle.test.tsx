import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MODE_KEY } from '../../lib/mode.ts'
import { ModeToggle } from './ModeToggle.tsx'

const html = document.documentElement
/** Which Lucide icon the button shows. */
const icon = (button: HTMLElement) => button.querySelector('svg')?.getAttribute('class') ?? ''

describe('the mode button', () => {
  it('offers dark mode with a moon in light mode, and light mode with a sun once dark, keeping the focus', async () => {
    const user = userEvent.setup()
    render(<ModeToggle />)
    const button = screen.getByRole('button', { name: 'Dark mode' })
    expect(icon(button)).toContain('lucide-moon')
    expect(html).not.toHaveAttribute('data-mode')

    await user.click(button)
    expect(html).toHaveAttribute('data-mode', 'dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
    expect(button).toHaveAccessibleName('Light mode')
    expect(icon(button)).toContain('lucide-sun')
    expect(button).toHaveFocus()

    await user.click(button)
    expect(html).not.toHaveAttribute('data-mode')
    expect(localStorage.getItem(MODE_KEY)).toBe('light')
    expect(button).toHaveAccessibleName('Dark mode')
    expect(icon(button)).toContain('lucide-moon')
    expect(button).toHaveFocus()
  })

  it('switches with Enter and with Space', async () => {
    const user = userEvent.setup()
    render(<ModeToggle />)
    await user.tab()
    const button = screen.getByRole('button', { name: 'Dark mode' })
    expect(button).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(html).toHaveAttribute('data-mode', 'dark')
    expect(button).toHaveAccessibleName('Light mode')
    expect(button).toHaveFocus()

    await user.keyboard(' ')
    expect(html).not.toHaveAttribute('data-mode')
    expect(button).toHaveAccessibleName('Dark mode')
    expect(button).toHaveFocus()
  })

  it('shows "Light mode" when the page is already dark as it mounts, as the script in index.html leaves it', () => {
    localStorage.setItem(MODE_KEY, 'dark')
    html.dataset.mode = 'dark'
    render(<ModeToggle />)
    const button = screen.getByRole('button', { name: 'Light mode' })
    expect(icon(button)).toContain('lucide-sun')
  })
})
