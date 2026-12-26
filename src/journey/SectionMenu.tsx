import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import styles from './sectionMenu.css?inline'

export function SectionMenu<K extends string>({
  edition,
  items,
  current,
  choose,
  compact,
  children,
}: {
  edition: string
  items: readonly (readonly [K, string, LucideIcon])[]
  current: K
  choose: (id: K) => void
  compact?: boolean
  children?: ReactNode
}) {
  return (
    <div
      className={'sectionMenu' + (compact ? ' compactMenu' : '')}
      role="navigation"
      aria-label={edition}
    >
      <style>{styles}</style>
      <div className="sectionIdentity">
        <strong>艾尔登法环</strong>
        <span>{edition}</span>
      </div>
      <div className="sectionLinks">
        {items.map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            aria-current={current === id ? 'page' : undefined}
            onClick={() => choose(id)}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      {children && <div className="sectionBottom">{children}</div>}
    </div>
  )
}
