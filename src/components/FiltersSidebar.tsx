import type { Category } from '../lib/types'

export type NeighborhoodProgress = {
  id: string
  name: string
  discovered: number
  visited: number
  percent: number
  perCategory: Record<Category, { discovered: number; visited: number }>
}

const CAT_ORDER: Category[] = ['restaurant', 'cafe', 'park', 'beach', 'shop', 'attraction']
const CAT_ICON: Record<Category, string> = {
  restaurant: '🍴',
  cafe: '☕',
  park: '🌳',
  beach: '🏖️',
  shop: '🛍️',
  attraction: '⭐',
}

export function FiltersSidebar(props: {
  progress: NeighborhoodProgress[]
  discoveredTotal: number
  visitedTotal: number
}) {
  return (
    <aside className="panel panel--left" aria-label="Area Completion">
      <div className="panel__header">
        <div className="brand">
          <div className="brand__dot" />
          <div>
            <div className="brand__title">ChiDex</div>
            <div className="brand__subtitle">City-wide Explorer</div>
          </div>
        </div>
      </div>

      <div className="panel__body">
        <div className="sectionTitle">Community area completion</div>
        <div className="completionSummary">
          <div className="completionSummary__row">
            <span className="muted">Discovered</span>
            <span className="completionSummary__val">{props.discoveredTotal}</span>
          </div>
          <div className="completionSummary__row">
            <span className="muted">Visited</span>
            <span className="completionSummary__val">{props.visitedTotal}</span>
          </div>
        </div>

        <div className="completionList" role="list">
          {props.progress
            .filter((p) => p.discovered > 0)
            .map((p) => (
              <div key={p.id} className="completionItem" role="listitem">
                <div className="completionItem__top">
                  <div className="completionItem__name">{p.name}</div>
                  <div className="completionItem__pct">{p.percent}%</div>
                </div>
                <div className="completionItem__bar" aria-hidden="true">
                  <div className="completionItem__barFill" style={{ width: `${p.percent}%` }} />
                </div>
                <div className="completionItem__meta">
                  {p.visited}/{p.discovered} visited
                </div>

                <div className="completionCats" aria-label={`${p.name} category completion`}>
                  {CAT_ORDER.map((cat) => {
                    const d = p.perCategory[cat].discovered
                    const v = p.perCategory[cat].visited
                    if (!d) return null
                    return (
                      <div key={cat} className="completionCat">
                        <span className="completionCat__icon" aria-hidden="true">
                          {CAT_ICON[cat]}
                        </span>
                        <span className="completionCat__val">
                          {v}/{d}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
        </div>

        <div className="hint">
          Grouping uses approximate neighborhood bounds (Loop, River North, etc.). If you want exact
          borders later, we can switch to polygon boundaries.
        </div>
      </div>
    </aside>
  )
}

