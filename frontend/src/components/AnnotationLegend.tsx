import { categoryMeta, type ViewAnnotation } from '../types/nuscenes'

interface Props {
  annotations: ViewAnnotation[]
  visibleCategories: Set<string>
  onToggle: (category: string) => void
}

export default function AnnotationLegend({ annotations, visibleCategories, onToggle }: Props) {
  const counts = new Map<string, number>()
  for (const ann of annotations) {
    counts.set(ann.category, (counts.get(ann.category) ?? 0) + 1)
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const total = annotations.length
  const max = rows[0]?.[1] ?? 1

  return (
    <div className="legend">
      <div className="section-head">
        <span>ANNOTATIONS · {total} OBJECTS</span>
        <span className="right">
          <span>3D BBOX</span>
          <span className="v">v1.0</span>
        </span>
      </div>
      <div className="legend-list">
        {rows.length === 0 && (
          <div style={{ padding: '14px 12px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
            no annotations in this frame
          </div>
        )}
        {rows.map(([cat, count]) => {
          const meta = categoryMeta(cat)
          const hidden = !visibleCategories.has(cat)
          const pct = (count / max) * 100

          return (
            <div
              key={cat}
              className={`legend-row ${hidden ? 'hidden' : ''}`}
              onClick={() => onToggle(cat)}
            >
              <div
                className="swatch"
                style={{ background: meta.color, boxShadow: hidden ? 'none' : `0 0 6px ${meta.color}` }}
              />
              <div className="name">
                {cat}
                <span className="sub">· {meta.short}</span>
              </div>
              <div className="bar">
                <div
                  className="bar-fill"
                  style={{ width: `${pct}%`, background: meta.color, opacity: hidden ? 0.2 : 0.7 }}
                />
              </div>
              <div className="count">{count}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
