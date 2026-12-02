import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'

/** A short set of tones. Brand colors follow the saved theme; the rest stay fixed. */
export const statTones = {
  accent: 'var(--color-accent)',
  brand: 'var(--color-brand-accent)',
  sky: '#0284c7',
  amber: '#d97706',
  green: '#059669',
  rose: '#e11d48',
  slate: '#64748b',
  teal: '#0f766e',
} as const

const hints: { test: (label: string) => boolean; tone: string; icon: string }[] = [
  { test: (label) => /absent|fail|reject|conflict|unassigned|defaulter/.test(label), tone: statTones.rose, icon: 'fa-user-times' },
  { test: (label) => /below|pending|waiting|late/.test(label), tone: statTones.amber, icon: 'fa-clock' },
  { test: (label) => /not marked|unmarked/.test(label), tone: statTones.slate, icon: 'fa-clipboard-list' },
  { test: (label) => /present|attended|approved|processed|conducted|allocated/.test(label), tone: statTones.green, icon: 'fa-check' },
  { test: (label) => /excused|proxy/.test(label), tone: statTones.teal, icon: 'fa-user-clock' },
  { test: (label) => /student/.test(label), tone: statTones.brand, icon: 'fa-user-graduate' },
  { test: (label) => /faculty|people|session/.test(label), tone: statTones.accent, icon: 'fa-chalkboard-teacher' },
  { test: (label) => /attendance|percent/.test(label), tone: statTones.accent, icon: 'fa-chart-pie' },
  { test: (label) => /lecture|class|scheduled|countable|held|record|total|active|shift/.test(label), tone: statTones.sky, icon: 'fa-calendar-alt' },
]

export function hintFor(label: string) {
  const key = label.toLowerCase()
  return hints.find((item) => item.test(key)) || { tone: statTones.accent, icon: 'fa-chart-bar' }
}

export function StatCard({
  label,
  value,
  note,
  icon,
  tone,
  to,
}: {
  label: string
  value: number | string
  note?: string
  icon?: string
  tone?: string
  to?: string
}) {
  const hint = hintFor(label)
  const body = (
    <>
      <span className="stat-card-icon" aria-hidden="true"><i className={`fas ${icon || hint.icon}`} /></span>
      <span className="min-w-0">
        <span className="stat-card-label">{label}</span>
        <span className="stat-card-value">{value}</span>
        {note ? <span className="stat-card-note">{note}</span> : null}
      </span>
    </>
  )
  const style = { '--stat': tone || hint.tone } as CSSProperties
  if (to) return <Link to={to} className="stat-card" style={style}>{body}</Link>
  return <div className="stat-card" style={style}>{body}</div>
}

export function SummaryRow({ items }: { items: { label: string; value: number | string; icon?: string; tone?: string }[] }) {
  const wide = items.length >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : items.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
  return (
    <div className={`grid shrink-0 grid-cols-2 gap-2 ${wide}`}>
      {items.map((item) => <StatCard key={item.label} label={item.label} value={item.value} icon={item.icon} tone={item.tone} />)}
    </div>
  )
}
