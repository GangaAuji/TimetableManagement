import { useEffect, useState, type ReactNode } from 'react'
import { ThemeModeButton } from '../ThemeModeButton'
import type { NavCrumb } from '../../../features/navigation/admin-navigation'

type HeaderProps = {
  crumbs: NavCrumb[]
  extra?: ReactNode
  onMenuToggle: () => void
  /** Rendered between the path and the clock, e.g. the institution switcher. */
  tools?: ReactNode
}

function formatClock(date: Date) {
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const hours = date.getHours()
  const hour12 = hours % 12 || 12
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const suffix = hours >= 12 ? 'PM' : 'AM'
  return `${weekdays[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()} • ${hour12}:${minutes} ${suffix}`
}

export function Header({ crumbs, extra, onMenuToggle, tools }: HeaderProps) {
  const [clock, setClock] = useState(() => formatClock(new Date()))

  useEffect(() => {
    const timer = window.setInterval(() => setClock(formatClock(new Date())), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <header className="shell-header sticky top-0 z-30 px-4 py-3 shadow-sm">
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          id="sidebar-toggle"
          type="button"
          className="shell-chip -ml-1 shrink-0 rounded-lg p-2 md:hidden"
          onClick={onMenuToggle}
          aria-label="Open menu"
        >
          <i className="fas fa-bars text-lg" />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <nav aria-label="Location" className="flex min-w-0 items-center gap-1.5 text-sm">
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1
              return (
                <span key={`${crumb.href}-${crumb.label}`} className="flex min-w-0 items-center gap-1.5">
                  {index > 0 ? <i className="fas fa-chevron-right text-[9px] opacity-40" aria-hidden="true" /> : null}
                  <span className={last ? 'truncate font-semibold' : 'truncate opacity-70'}>{crumb.label}</span>
                </span>
              )
            })}
          </nav>
          {extra}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {tools}
          <ThemeModeButton compact className="shell-chip px-2.5" />
          <div className="shell-chip hidden items-center rounded-full px-3 py-1 text-sm font-medium lg:flex">
            <i className="far fa-clock mr-2" style={{ color: 'var(--color-secondary, #10b981)' }} />
            <span className="whitespace-nowrap">{clock}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
