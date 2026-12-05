import { Building, Check, CircleDollarSign, LayoutDashboard, SquareKanban, Users } from 'lucide-react'
import { NavLink } from 'react-router'

const LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/organizations', label: 'Organizations', icon: Building, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/deals', label: 'Deals', icon: CircleDollarSign, end: false },
  { to: '/pipeline', label: 'Pipeline', icon: SquareKanban, end: false },
]

/** The wordmark and five links. It sits on the page background; the current section is a Midnight pill. */
export function Sidebar() {
  return (
    <div className="sticky top-0 h-screen px-4 py-7.5">
      <div className="flex items-center gap-2.5 px-2.5 pb-8.5">
        <span className="grid size-7.5 place-items-center rounded-[9px] bg-ink text-green" aria-hidden="true">
          <Check size={18} strokeWidth={3} />
        </span>
        <span className="text-xl font-bold tracking-[-0.02em]">Accountable</span>
      </div>
      <nav aria-label="Sections">
        <ul className="grid gap-1">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-full px-3.5 py-2.5 text-[14.5px] font-medium no-underline ${
                    isActive ? 'bg-ink text-white' : 'text-ink hover:bg-midnight-soft'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={18} aria-hidden="true" className={isActive ? 'text-green' : 'text-muted'} />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
