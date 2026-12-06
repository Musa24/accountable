import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { makeRouter } from './routes.tsx'
import { META, page, renderWithApi } from './test/render.tsx'

/** Opens the app at an address, as typing it in the address bar would. Anything not answered is a 404. */
function openAt(path: string) {
  window.history.pushState({}, '', path)
  return renderWithApi(<RouterProvider router={makeRouter()} />, {
    '/meta': META,
    '/organizations': page([]),
    '/contacts': { ...page([]), counts: { all: 0, lead: 0, qualified: 0, customer: 0 } },
    '/deals': page([]),
  })
}

describe('every section has its own address', () => {
  it.each([
    ['/', 'Dashboard'],
    ['/organizations', 'Organizations'],
    ['/contacts', 'Contacts'],
    ['/deals', 'Deals'],
    ['/pipeline', 'Pipeline'],
  ])('%s shows %s, beside the sidebar', async (path, title) => {
    openAt(path)
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to content' })).toBeInTheDocument()
  })
})

describe('"not found"', () => {
  it('shows for an address it does not know, with a link back to the dashboard', async () => {
    const user = userEvent.setup()
    openAt('/reports')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Go to the dashboard' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/')
  })

  it.each([
    ['/organizations/999', 'Organization not found'],
    ['/contacts/999', 'Contact not found'],
    ['/deals/999', 'Deal not found'],
  ])('%s, a record that does not exist, says "%s"', async (path, heading) => {
    openAt(path)
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
  })
})
