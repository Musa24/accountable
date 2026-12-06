import { notifyManager, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { Outlet, useLocation } from 'react-router'
import { isServerDown } from '../../api/client.ts'
import { ServerDown } from '../ui/ServerDown.tsx'
import { Sidebar } from './Sidebar.tsx'

/** Whether any query has failed because the backend can't be reached. */
function useServerDown(): boolean {
  const cache = useQueryClient().getQueryCache()
  // Queries are added to the cache while other components render, so the
  // notification is deferred (as TanStack's own hooks do) rather than run then.
  const subscribe = useCallback((onChange: () => void) => cache.subscribe(notifyManager.batchCalls(onChange)), [cache])
  const read = () => cache.getAll().some((q) => q.state.status === 'error' && isServerDown(q.state.error))
  return useSyncExternalStore(subscribe, read, read)
}

/** The skip link, the sidebar and the main area. */
export function AppShell() {
  const down = useServerDown()
  const { pathname } = useLocation()

  // A new page starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <a
        href="#main"
        className="fixed top-3 left-3 z-[80] -translate-y-24 rounded-full bg-midnight px-4 py-2 font-semibold text-white focus:translate-y-0"
      >
        Skip to content
      </a>
      <div className="grid min-h-screen grid-cols-[232px_minmax(0,1fr)]">
        <Sidebar />
        <main id="main" tabIndex={-1} className="min-w-0 px-10 pt-8 pb-12 pl-4 focus:outline-none">
          {down ? <ServerDown /> : <Outlet />}
        </main>
      </div>
    </>
  )
}
