import { createBrowserRouter } from 'react-router'
import { AppShell } from './components/layout/AppShell.tsx'
import { ContactPage } from './pages/ContactPage.tsx'
import { ContactsPage } from './pages/ContactsPage.tsx'
import { DashboardPage } from './pages/DashboardPage.tsx'
import { DealPage } from './pages/DealPage.tsx'
import { DealsPage } from './pages/DealsPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { OrganizationPage } from './pages/OrganizationPage.tsx'
import { OrganizationsPage } from './pages/OrganizationsPage.tsx'
import { PipelinePage } from './pages/PipelinePage.tsx'

/** The addresses in spec 4.1. Anything else shows "Page not found". */
export const routes = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'organizations', element: <OrganizationsPage /> },
      { path: 'organizations/:id', element: <OrganizationPage /> },
      { path: 'contacts', element: <ContactsPage /> },
      { path: 'contacts/:id', element: <ContactPage /> },
      { path: 'deals', element: <DealsPage /> },
      { path: 'deals/:id', element: <DealPage /> },
      { path: 'pipeline', element: <PipelinePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export function makeRouter() {
  return createBrowserRouter(routes)
}
