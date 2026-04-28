import { useEffect, useState } from 'react'
import { cameraImageUrl } from '../api/client'

interface Props {
  sampleToken: string | null
}

const CAM_LAYOUT = [
  { ch: 'CAM_FRONT_LEFT',  short: 'FL' },
  { ch: 'CAM_FRONT',       short: 'FRONT' },
  { ch: 'CAM_FRONT_RIGHT', short: 'FR' },
  { ch: 'CAM_BACK_LEFT',   short: 'BL' },
  { ch: 'CAM_BACK',        short: 'BACK' },
  { ch: 'CAM_BACK_RIGHT',  short: 'BR' },
] as const

function CameraCell({
  sampleToken,
  ch,
  short,
  onExpand,
}: {
  sampleToken: string | null
  ch: string
  short: string
  onExpand: (ch: string) => void
}) {
  const [loaded, setLoaded] = useState(false)

  useEffect(() => { setLoaded(false) }, [sampleToken, ch])

  const src = sampleToken ? cameraImageUrl(sampleToken, ch) : null

  return (
    <div className={`camera-cell ${loaded ? 'loaded' : ''}`} onClick={() => onExpand(ch)}>
      {src ? (
        <img
          className="camera-img"
          src={src}
          alt={ch}
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
        />
      ) : (
        <div style={{ width: '100%', height: '100%', background: '#050810' }} />
      )}
      {!loaded && <div className="cam-shimmer" />}
      <div className="cam-corner tl" />
      <div className="cam-corner tr" />
      <div className="cam-corner bl" />
      <div className="cam-corner br" />
      <div className="cam-label">{short}</div>
      <div className="cam-fullname">{ch}</div>
    </div>
  )
}

function Lightbox({
  sampleToken,
  ch,
  onClose,
}: {
  sampleToken: string
  ch: string
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="lightbox" onClick={onClose}>
      <div className="lightbox-frame" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-head">
          <span><span className="ch">{ch}</span> · {sampleToken}</span>
          <button className="lightbox-close" onClick={onClose}>CLOSE [esc]</button>
        </div>
        <div className="lightbox-body">
          <img src={cameraImageUrl(sampleToken, ch)} alt={ch} />
        </div>
      </div>
    </div>
  )
}

export default function CameraGrid({ sampleToken }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null)

  return (
    <div className="camera-section">
      <div className="section-head">
        <span>SURROUND CAMERAS · 6CH</span>
        <span className="right">
          <span>1600×900</span>
          <span className="v">12 FPS</span>
        </span>
      </div>
      <div className="camera-grid">
        {CAM_LAYOUT.map((c) => (
          <CameraCell
            key={c.ch}
            sampleToken={sampleToken}
            ch={c.ch}
            short={c.short}
            onExpand={(ch) => setExpanded(ch)}
          />
        ))}
      </div>
      {expanded && sampleToken && (
        <Lightbox sampleToken={sampleToken} ch={expanded} onClose={() => setExpanded(null)} />
      )}
    </div>
  )
}
