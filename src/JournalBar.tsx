import type { ReactNode } from 'react'
import { BookOpenCheck, GitBranch, ScrollText, Waypoints } from 'lucide-react'

export function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 52 52" fill="none" stroke="currentColor" aria-hidden>
        <circle cx="26" cy="26" r="19" />
        <circle cx="26" cy="26" r="15" strokeDasharray="1 4" />
        <path d="M26 1L31 21 51 26 31 31 26 51 21 31 1 26 21 21Z M26 1V51M1 26H51M12 12L40 40M12 40L40 12" />
        <path fill="currentColor" d="M26 6L30 26H26V45L22 26H26Z" />
      </svg>
      <div>
        交界地手札<div className="latin">Elden Ring</div>
      </div>
    </div>
  )
}

const pages = [
  ['plan', '周目规划', '规划', GitBranch],
  ['map', '世界关系图', '世界', Waypoints],
  ['story', '支线推演', '支线', ScrollText],
] as const

export type JournalPage = (typeof pages)[number][0] | 'progress'

type Props = {
  current: JournalPage
  navigate: (page: JournalPage) => void
  children?: ReactNode
}

export function JournalBar({ current, navigate, children }: Props) {
  return (
    <div className="journalBar" role="banner">
      <Brand />
      <nav aria-label="主导航">
        {pages.map(([page, label, short, Icon]) => (
          <button
            key={page}
            aria-label={label}
            aria-current={current === page ? 'page' : undefined}
            onClick={() => navigate(page)}
          >
            <Icon />
            <span>{label}</span>
            <span className="shortName">{short}</span>
          </button>
        ))}
      </nav>
      {children && <div className="journalLookup">{children}</div>}
      <button
        className="journalLog"
        aria-label="实玩记录"
        title="实玩记录"
        aria-current={current === 'progress' ? 'page' : undefined}
        onClick={() => navigate('progress')}
      >
        <BookOpenCheck />
        <span>实玩记录</span>
      </button>
    </div>
  )
}
