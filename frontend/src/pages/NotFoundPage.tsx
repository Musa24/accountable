import { Link } from 'react-router'
import { usePageTitle } from '../components/layout/PageHeader.tsx'

export function NotFoundPage({ what = 'Page' }: { what?: string }) {
  usePageTitle(`${what} not found`)
  return (
    <div className="mx-auto mt-16 max-w-xl rounded-panel bg-panel p-8 text-center">
      <h1 className="text-2xl font-bold">{what} not found</h1>
      <p className="mt-2 text-[15px] text-muted">
        {what === 'Page' ? "There's nothing at this address." : `This ${what.toLowerCase()} may have been deleted.`}
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex rounded-full bg-green px-[18px] py-2.5 font-semibold text-on-bright no-underline hover:brightness-95"
      >
        Go to the dashboard
      </Link>
    </div>
  )
}
