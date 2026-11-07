import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondary,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
  secondary?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-orbit" aria-hidden="true">
        <span className="empty-sun">
          <Icon size={26} strokeWidth={1.5} />
        </span>
        <span className="empty-ring ring-one" />
        <span className="empty-ring ring-two" />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="empty-actions">{action}</div>}
      {secondary && <div className="empty-secondary">{secondary}</div>}
    </div>
  )
}
