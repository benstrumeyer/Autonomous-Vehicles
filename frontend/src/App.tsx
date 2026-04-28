import { useCallback, useEffect, useRef, useState } from 'react'
import AnnotationLegend from './components/AnnotationLegend'
import CameraGrid from './components/CameraGrid'
import Header from './components/Header'
import PointCloudViewer from './components/PointCloudViewer'
import SceneTimeline from './components/SceneTimeline'
import { useScene, useScenes } from './hooks/useScene'

export default function App() {
  const { scenes } = useScenes()
  const [sceneToken, setSceneToken] = useState<string | null>(null)
  const [view, setView] = useState<'BEV' | '3D'>('BEV')
  const [playing, setPlaying] = useState(false)
  const [visited, setVisited] = useState<Set<number>>(new Set([0]))
  const [visibleCategories, setVisibleCategories] = useState<Set<string>>(new Set())
  const [status, setStatus] = useState<'connected' | 'warning' | 'disconnected'>('disconnected')

  const { viewSamples, sampleIndex, pointCloud, annotations, loadingPC, goTo, next, prev } = useScene(sceneToken)

  // Auto-select first scene
  useEffect(() => {
    if (scenes.length > 0 && !sceneToken) setSceneToken(scenes[0].token)
  }, [scenes, sceneToken])

  // Sync visible categories when annotations change
  useEffect(() => {
    if (annotations.length > 0) {
      setVisibleCategories(new Set(annotations.map((a) => a.category)))
    }
  }, [annotations])

  // Reset on scene change
  useEffect(() => {
    setVisited(new Set([0]))
    setPlaying(false)
  }, [sceneToken])

  // Track visited frames
  useEffect(() => {
    setVisited((prev) => { const s = new Set(prev); s.add(sampleIndex); return s })
  }, [sampleIndex])

  // Auto-play
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => {
      goTo(sampleIndex + 1)
      if (sampleIndex >= viewSamples.length - 2) setPlaying(false)
    }, 500)
    return () => clearInterval(id)
  }, [playing, sampleIndex, viewSamples.length, goTo])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p) }
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Home') goTo(0)
      else if (e.key === 'End') goTo(viewSamples.length - 1)
      else if (e.key === 'b' || e.key === 'B') setView('BEV')
      else if (e.key === '3') setView('3D')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, goTo, viewSamples.length])

  // Persist position in URL hash
  useEffect(() => {
    if (!sceneToken) return
    const hash = `#scene=${sceneToken}&i=${sampleIndex}`
    if (location.hash !== hash) history.replaceState(null, '', hash)
  }, [sceneToken, sampleIndex])

  useEffect(() => {
    const m = location.hash.match(/scene=([^&]+)&i=(\d+)/)
    if (m && scenes.length > 0) {
      const sc = scenes.find((s) => s.token === m[1])
      if (sc) { setSceneToken(sc.token); setTimeout(() => goTo(parseInt(m[2], 10) || 0), 100) }
    }
  }, [scenes])  // eslint-disable-line react-hooks/exhaustive-deps

  // Health check
  useEffect(() => {
    const check = () =>
      fetch('/health')
        .then(() => setStatus('connected'))
        .catch(() => setStatus('disconnected'))
    check()
    const id = setInterval(check, 10_000)
    return () => clearInterval(id)
  }, [])

  const toggleCategory = useCallback((cat: string) => {
    setVisibleCategories((prev) => {
      const s = new Set(prev)
      if (s.has(cat)) s.delete(cat); else s.add(cat)
      return s
    })
  }, [])

  const currentSampleToken = viewSamples[sampleIndex]?.token ?? null

  return (
    <div className="app">
      <Header scenes={scenes} sceneToken={sceneToken} onSelect={setSceneToken} status={status} />

      <div className="main">
        <PointCloudViewer
          sampleIndex={sampleIndex}
          pointCloud={pointCloud}
          annotations={annotations}
          visibleCategories={visibleCategories}
          loading={loadingPC}
          view={view}
          onChangeView={setView}
        />
        <div className="right-col">
          <CameraGrid sampleToken={currentSampleToken} />
          <AnnotationLegend
            annotations={annotations}
            visibleCategories={visibleCategories}
            onToggle={toggleCategory}
          />
        </div>
      </div>

      <SceneTimeline
        samples={viewSamples}
        sampleIndex={sampleIndex}
        visited={visited}
        onGoTo={goTo}
        onPlay={() => setPlaying((p) => !p)}
        playing={playing}
        onNext={next}
        onPrev={prev}
        onFirst={() => goTo(0)}
        onLast={() => goTo(viewSamples.length - 1)}
      />
    </div>
  )
}
