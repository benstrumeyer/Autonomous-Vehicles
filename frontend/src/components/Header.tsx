import { useEffect, useRef, useState } from 'react'
import type { SceneSummary } from '../types/nuscenes'

interface Props {
  scenes: SceneSummary[]
  sceneToken: string | null
  onSelect: (token: string) => void
  status: 'connected' | 'warning' | 'disconnected'
}

export default function Header({ scenes, sceneToken, onSelect, status }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const cur = scenes.find((s) => s.token === sceneToken)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  return (
    <div className="header">
      <div className="brand">
        <div className="brand-mark" />
        <div>AV·VIZ <span className="brand-build">build 26.04 · internal</span></div>
      </div>

      <div className="scene-select-wrap">
        <span className="scene-label">SCENE</span>
        <div className="scene-select" ref={ref}>
          <button className="scene-select-btn" onClick={() => setOpen((o) => !o)}>
            <span className="token">{cur?.token ?? '—'}</span>
            <span className="desc">{cur?.description || cur?.name || 'select a scene'}</span>
            <span className="count">{cur ? `${cur.nbr_samples} smp` : ''}</span>
            <span className="chev">{open ? '▴' : '▾'}</span>
          </button>
          {open && (
            <div className="scene-select-menu">
              {scenes.map((s) => (
                <div
                  key={s.token}
                  className={`scene-option ${s.token === sceneToken ? 'active' : ''}`}
                  onClick={() => { onSelect(s.token); setOpen(false) }}
                >
                  <span className="token">{s.token}</span>
                  <span className="samples">{s.nbr_samples} smp</span>
                  <span className="desc">{s.description || s.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="header-right">
        <div className="hwinfo">
          <span><span className="k">SENSOR</span> <span className="v">LIDAR_TOP · 20Hz</span></span>
          <span><span className="k">SDK</span> <span className="v">nuScenes v1.0</span></span>
        </div>
        <div className="status-pill">
          <span className={`status-dot ${status}`} />
          <span>{status === 'connected' ? 'CONNECTED' : status === 'warning' ? 'PARTIAL' : 'DISCONNECTED'}</span>
        </div>
      </div>
    </div>
  )
}
