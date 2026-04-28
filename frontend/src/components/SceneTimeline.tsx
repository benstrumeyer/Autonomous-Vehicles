import { useEffect, useRef, useState } from 'react'
import type { ViewSample } from '../types/nuscenes'

interface Props {
  samples: ViewSample[]
  sampleIndex: number
  visited: Set<number>
  onGoTo: (i: number) => void
  onPlay: () => void
  playing: boolean
  onNext: () => void
  onPrev: () => void
  onFirst: () => void
  onLast: () => void
}

export default function SceneTimeline({
  samples, sampleIndex, visited, onGoTo, onPlay,
  playing, onNext, onPrev, onFirst, onLast,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [pulse, setPulse] = useState(false)
  const lastIdxRef = useRef(sampleIndex)

  useEffect(() => {
    if (lastIdxRef.current !== sampleIndex && playing) {
      setPulse(true)
      const t = setTimeout(() => setPulse(false), 500)
      return () => clearTimeout(t)
    }
    lastIdxRef.current = sampleIndex
  }, [sampleIndex, playing])

  const total = samples.length
  const tOffset = samples[sampleIndex]?.timestampOffsetSec ?? 0

  function handleTrackClick(e: React.MouseEvent) {
    const r = trackRef.current!.getBoundingClientRect()
    const f = (e.clientX - r.left) / r.width
    onGoTo(Math.max(0, Math.min(total - 1, Math.round(f * (total - 1)))))
  }

  function handleTrackMove(e: React.MouseEvent) {
    const r = trackRef.current!.getBoundingClientRect()
    const f = (e.clientX - r.left) / r.width
    setHoverIdx(Math.max(0, Math.min(total - 1, Math.round(f * (total - 1)))))
  }

  const fillPct = total > 1 ? (sampleIndex / (total - 1)) * 100 : 0
  const thumbPct = fillPct

  return (
    <div className="timeline">
      <div className="timeline-row1">
        <div className="transport">
          <button onClick={onFirst} title="first">⏮</button>
          <button onClick={onPrev} title="prev">◀</button>
          <button className={`play ${playing ? 'playing' : ''}`} onClick={onPlay} title="play/pause">
            {playing ? '⏸' : '▶'}
          </button>
          <button onClick={onNext} title="next">▶</button>
          <button onClick={onLast} title="last">⏭</button>
        </div>

        <div className="scrubber" onMouseLeave={() => setHoverIdx(null)}>
          <div
            className="scrubber-track"
            ref={trackRef}
            onClick={handleTrackClick}
            onMouseMove={handleTrackMove}
          >
            <div className="scrubber-fill" style={{ width: `${fillPct}%` }} />
            {samples.map((_, i) => (
              <div
                key={i}
                className="scrubber-tick"
                style={{ left: `${total > 1 ? (i / (total - 1)) * 100 : 0}%` }}
              />
            ))}
            <div
              className={`scrubber-thumb ${pulse ? 'pulse' : ''}`}
              style={{ left: `${thumbPct}%` }}
            />
            {hoverIdx != null && (
              <div
                className="scrubber-tooltip"
                style={{ left: `${total > 1 ? (hoverIdx / (total - 1)) * 100 : 0}%` }}
              >
                T+{(samples[hoverIdx]?.timestampOffsetSec ?? 0).toFixed(1)}s · #{hoverIdx.toString().padStart(2, '0')}
              </div>
            )}
          </div>
        </div>

        <div className="frame-counter">
          <span>
            frame{' '}
            <span className="fc-frame">{sampleIndex.toString().padStart(2, '0')}</span>
            {' / '}
            <span className="fc-total">{Math.max(0, total - 1).toString().padStart(2, '0')}</span>
          </span>
          <span className="fc-ts">T+<span className="v">{tOffset.toFixed(1)}s</span></span>
        </div>
      </div>

      <div className="timeline-row2">
        {samples.map((_, i) => (
          <div
            key={i}
            className={`sample-block ${i === sampleIndex ? 'current' : visited.has(i) ? 'visited' : ''}`}
            onClick={() => onGoTo(i)}
            title={`frame ${i}`}
          />
        ))}
      </div>
    </div>
  )
}
