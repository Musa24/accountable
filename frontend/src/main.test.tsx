import { screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
// Loaded before the test, so its time limit covers the app starting rather than every page's code loading.
import './routes.tsx'

it('starts the app in #root, with its sidebar and pages', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  window.history.pushState({}, '', '/reports')
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ error: 'Not found' }), { status: 404 })),
  )

  await import('./main.tsx')

  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  expect(root).toContainElement(screen.getByRole('navigation', { name: 'Sections' }))
  expect(document.title).toBe('Page not found · Accountable')
})
