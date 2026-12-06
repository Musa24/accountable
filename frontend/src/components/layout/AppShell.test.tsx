import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'
import { useMeta } from '../../api/hooks.ts'
import { NotFoundPage } from '../../pages/NotFoundPage.tsx'
import { META, renderWithApi } from '../../test/render.tsx'
import { AppShell } from './AppShell.tsx'
import { PageHeader } from './PageHeader.tsx'

/** A page that needs the server: it shows today's date once it has it. */
function TodayPage() {
  const meta = useMeta()
  return <PageHeader title="Today" subtitle={meta.data?.today} />
}

const SECTIONS = [
  { name: 'Dashboard', href: '/' },
  { name: 'Organizations', href: '/organizations' },
  { name: 'Contacts', href: '/contacts' },
  { name: 'Deals', href: '/deals' },
  { name: 'Pipeline', href: '/pipeline' },
]

/**
 * The shell at an address, with a stand-in page per section. `reachable` says whether the fake
 * backend answers; while it's false, every request fails as if nothing were listening.
 */
function renderAt(address: string, { reachable = true } = {}) {
  const server = { reachable }
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <AppShell />,
        children: [
          ...SECTIONS.map(({ name, href }) =>
            href === '/'
              ? { index: true, element: <PageHeader title={name} /> }
              : { path: href.slice(1), element: <PageHeader title={name} /> },
          ),
          { path: 'contacts/:id', element: <PageHeader title="Ana Ruiz" /> },
          { path: 'today', element: <TodayPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
    { initialEntries: [address] },
  )
  renderWithApi(<RouterProvider router={router} />, {
    '/meta': () => {
      if (!server.reachable) throw new TypeError('Failed to fetch')
      return META
    },
  })
  return server
}

const sections = () => within(screen.getByRole('navigation', { name: 'Sections' }))
const link = (name: string) => sections().getByRole('link', { name })
/** The sections marked as the current one. */
const current = () =>
  sections()
    .getAllByRole('link', { current: 'page' })
    .map((element) => element.textContent)

let scrollTo: MockInstance<typeof window.scrollTo>
beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})
afterEach(() => scrollTo.mockRestore())

describe('the sidebar', () => {
  it('has the wordmark and a link to each section, in order', () => {
    renderAt('/')
    expect(screen.getByText('Accountable')).toBeInTheDocument()
    const links = sections().getAllByRole('link')
    expect(links.map((element) => element.textContent)).toEqual(SECTIONS.map(({ name }) => name))
    expect(links.map((element) => element.getAttribute('href'))).toEqual(SECTIONS.map(({ href }) => href))
  })

  it('marks only the dashboard as current on the dashboard', () => {
    renderAt('/')
    expect(current()).toEqual(['Dashboard'])
  })

  it("marks a record's section as current, and not the dashboard", () => {
    renderAt('/contacts/7')
    expect(screen.getByRole('heading', { level: 1, name: 'Ana Ruiz' })).toBeInTheDocument()
    expect(current()).toEqual(['Contacts'])
  })

  it('opens a section when its link is clicked, marks it, and starts the page at the top', async () => {
    const user = userEvent.setup()
    renderAt('/organizations')
    scrollTo.mockClear()

    await user.click(link('Deals'))
    expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument()
    expect(current()).toEqual(['Deals'])
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })
})

describe('the mode button', () => {
  it.each([...SECTIONS.map(({ href }) => href), '/contacts/7', '/reports'])('is in the sidebar at %s', (address) => {
    renderAt(address)
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
  })

  it('is in the sidebar while the server is down', async () => {
    renderAt('/today', { reachable: false })
    await screen.findByRole('alert')
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
  })

  it('is outside the Sections nav, and comes straight after the last section link in the tab order', async () => {
    const user = userEvent.setup()
    renderAt('/')
    const button = screen.getByRole('button', { name: 'Dark mode' })
    expect(screen.getByRole('navigation', { name: 'Sections' })).not.toContainElement(button)

    link('Pipeline').focus()
    await user.tab()
    expect(button).toHaveFocus()
  })
})

describe('the shell', () => {
  it('puts "Skip to content" first, leading to the main area', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await user.tab()

    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(skip).toHaveFocus()
    expect(skip).toHaveAttribute('href', '#main')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('shows "Page not found" at an unknown address, with a link back to the dashboard', async () => {
    const user = userEvent.setup()
    renderAt('/reports')

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByText("There's nothing at this address.")).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Page not found · Accountable'))

    await user.click(screen.getByRole('link', { name: 'Go to the dashboard' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(current()).toEqual(['Dashboard'])
  })

  it("says when the server isn't responding, keeps the sidebar, and Try again brings the page back", async () => {
    const user = userEvent.setup()
    const server = renderAt('/today', { reachable: false })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Accountable's server isn't responding.")
    expect(alert).toHaveTextContent('Check that npm run dev is still running.')
    expect(screen.queryByRole('heading', { name: 'Today' })).not.toBeInTheDocument()
    expect(link('Dashboard')).toBeInTheDocument()

    server.reachable = true
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument()
    expect(screen.getByText(META.today)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
