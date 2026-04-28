import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { categoryMeta, type ViewAnnotation } from '../types/nuscenes'

interface Props {
  sampleIndex: number
  pointCloud: Float32Array | null
  annotations: ViewAnnotation[]
  visibleCategories: Set<string>
  loading: boolean
  view: 'BEV' | '3D'
  onChangeView: (v: 'BEV' | '3D') => void
}

interface TooltipData {
  category: string
  short: string
  numLidarPts: number
  center: [number, number, number]
  size: [number, number, number]
  id: string
  colorHex: number
  opacity: number
  x: number
  y: number
}

function heightColor(t: number): [number, number, number] {
  const stops: Array<[number, [number, number, number]]> = [
    [0.00, [0.10, 0.25, 0.85]],
    [0.25, [0.00, 0.83, 1.00]],
    [0.50, [0.00, 0.95, 0.45]],
    [0.75, [1.00, 0.85, 0.20]],
    [1.00, [1.00, 0.30, 0.20]],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const [t1, c1] = stops[i]
    const [t2, c2] = stops[i + 1]
    if (t >= t1 && t <= t2) {
      const f = (t - t1) / (t2 - t1)
      return [c1[0] + (c2[0] - c1[0]) * f, c1[1] + (c2[1] - c1[1]) * f, c1[2] + (c2[2] - c1[2]) * f]
    }
  }
  return [1, 1, 1]
}

export default function PointCloudViewer({
  sampleIndex, pointCloud, annotations, visibleCategories, loading, view, onChangeView,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const mountRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<{
    renderer?: THREE.WebGLRenderer
    scene?: THREE.Scene
    camera?: THREE.PerspectiveCamera
    controls?: OrbitControls
    pointGroup?: THREE.Group
    boxGroup?: THREE.Group
    boxMeta?: Map<THREE.Object3D, TooltipData>
    lastMouse?: { x: number; y: number }
    tooltipDraft?: TooltipData | null
    yawDeg?: number
  }>({})

  const [tooltip, setTooltip] = useState<TooltipData | null>(null)
  const [yaw, setYaw] = useState(0)

  // Init Three.js once
  useEffect(() => {
    const canvas = canvasRef.current!
    const mount = mountRef.current!

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x080b12, 1)

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x080b12, 60, 140)

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500)
    camera.position.set(0, 0, 60)
    camera.up.set(0, 1, 0)
    camera.lookAt(0, 0, 0)

    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.screenSpacePanning = true

    // Ground grid (XY plane, z-up)
    const grid = new THREE.GridHelper(200, 40, 0x1e2a3a, 0x12192a)
    grid.rotation.x = Math.PI / 2
    grid.position.z = -1.65
    scene.add(grid)

    // Ego vehicle wireframe
    const egoVerts = [
      -2.3, -0.9, -0.8,  2.3, -0.9, -0.8,
       2.3, -0.9, -0.8,  2.3,  0.9, -0.8,
       2.3,  0.9, -0.8, -2.3,  0.9, -0.8,
      -2.3,  0.9, -0.8, -2.3, -0.9, -0.8,
      -2.3, -0.9,  0.8,  2.3, -0.9,  0.8,
       2.3, -0.9,  0.8,  2.3,  0.9,  0.8,
       2.3,  0.9,  0.8, -2.3,  0.9,  0.8,
      -2.3,  0.9,  0.8, -2.3, -0.9,  0.8,
      -2.3, -0.9, -0.8, -2.3, -0.9,  0.8,
       2.3, -0.9, -0.8,  2.3, -0.9,  0.8,
       2.3,  0.9, -0.8,  2.3,  0.9,  0.8,
      -2.3,  0.9, -0.8, -2.3,  0.9,  0.8,
    ]
    const egoGeo = new THREE.BufferGeometry()
    egoGeo.setAttribute('position', new THREE.Float32BufferAttribute(egoVerts, 3))
    scene.add(new THREE.LineSegments(egoGeo, new THREE.LineBasicMaterial({ color: 0x7c5cfc, transparent: true, opacity: 0.9 })))

    // Forward direction line
    const dirGeo = new THREE.BufferGeometry()
    dirGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.6, 6, 0, -0.6], 3))
    scene.add(new THREE.Line(dirGeo, new THREE.LineBasicMaterial({ color: 0x00d4ff })))

    const pointGroup = new THREE.Group()
    scene.add(pointGroup)
    const boxGroup = new THREE.Group()
    scene.add(boxGroup)

    const raycaster = new THREE.Raycaster()
    raycaster.params.Line = { threshold: 0.5 }
    const mouse = new THREE.Vector2()

    function onMouseMove(e: MouseEvent) {
      const r = canvas.getBoundingClientRect()
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1
      mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1
      stateRef.current.lastMouse = { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    canvas.addEventListener('mousemove', onMouseMove)

    function resize() {
      const w = mount.clientWidth, h = mount.clientHeight
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(mount)

    let raf: number
    function tick() {
      controls.update()
      raycaster.setFromCamera(mouse, camera)
      const meta = stateRef.current.boxMeta ?? new Map()
      const hits = raycaster.intersectObjects([...meta.keys()], false)

      meta.forEach((m, obj) => {
        const mat = (obj as THREE.LineSegments).material as THREE.LineBasicMaterial
        mat.color.setHex(m.colorHex)
        mat.opacity = m.opacity
      })

      let tt: TooltipData | null = null
      if (hits.length > 0) {
        const hit = hits[0].object
        const m = meta.get(hit)
        if (m) {
          ;(hit as THREE.LineSegments).material instanceof THREE.LineBasicMaterial &&
            ((hit as THREE.LineSegments).material as THREE.LineBasicMaterial).color.setHex(0xffffff)
          tt = { ...m, x: stateRef.current.lastMouse?.x ?? 0, y: stateRef.current.lastMouse?.y ?? 0 }
        }
      }
      stateRef.current.tooltipDraft = tt

      renderer.render(scene, camera)
      const az = Math.atan2(camera.position.x, camera.position.y)
      stateRef.current.yawDeg = az * 180 / Math.PI
      raf = requestAnimationFrame(tick)
    }
    tick()

    stateRef.current = { renderer, scene, camera, controls, pointGroup, boxGroup, boxMeta: new Map() }

    const ttInt = setInterval(() => {
      setTooltip(stateRef.current.tooltipDraft ?? null)
      setYaw(stateRef.current.yawDeg ?? 0)
    }, 60)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('mousemove', onMouseMove)
      clearInterval(ttInt)
      renderer.dispose()
    }
  }, [])

  // Apply view
  useEffect(() => {
    const { camera, controls } = stateRef.current
    if (!camera || !controls) return
    if (view === 'BEV') {
      camera.position.set(0, 0, 70)
      camera.up.set(0, 1, 0)
      controls.target.set(0, 0, 0)
    } else {
      camera.position.set(-22, -32, 22)
      camera.up.set(0, 0, 1)
      controls.target.set(8, 0, 0)
    }
    controls.update()
  }, [view])

  // Update point cloud
  useEffect(() => {
    const { pointGroup } = stateRef.current
    if (!pointGroup) return
    while (pointGroup.children.length) {
      const c = pointGroup.children[0]
      ;(c as THREE.Points).geometry?.dispose()
      ;((c as THREE.Points).material as THREE.Material)?.dispose()
      pointGroup.remove(c)
    }
    if (!pointCloud) return

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pointCloud, 3))

    const colors = new Float32Array(pointCloud.length)
    for (let i = 0; i < pointCloud.length; i += 3) {
      const z = pointCloud[i + 2]
      const t = Math.max(0, Math.min(1, (z + 2) / 6))
      const [r, g, b] = heightColor(t)
      colors[i] = r; colors[i + 1] = g; colors[i + 2] = b
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1.0 })
    pointGroup.add(new THREE.Points(geo, mat))
  }, [pointCloud])

  // Update bounding boxes
  useEffect(() => {
    const { boxGroup, scene } = stateRef.current
    if (!boxGroup || !scene) return
    while (boxGroup.children.length) {
      const c = boxGroup.children[0]
      ;(c as THREE.LineSegments).geometry?.dispose()
      ;((c as THREE.LineSegments).material as THREE.Material)?.dispose()
      boxGroup.remove(c)
    }
    const newMeta = new Map<THREE.Object3D, TooltipData>()
    stateRef.current.boxMeta = newMeta

    for (const ann of annotations) {
      if (!visibleCategories.has(ann.category)) continue
      const meta = categoryMeta(ann.category)
      const colorHex = parseInt(meta.color.replace('#', ''), 16)
      const [sx, sy, sz] = ann.size
      const verts: number[] = []

      // 8 corners in object space, rotated by yaw, offset by center
      const corners: [number, number, number][] = []
      for (const dz of [-1, 1]) for (const dy of [-1, 1]) for (const dx of [-1, 1]) {
        const lx = dx * sx / 2, ly = dy * sy / 2, lz = dz * sz / 2
        const c = Math.cos(ann.yaw), s = Math.sin(ann.yaw)
        corners.push([lx * c - ly * s + ann.center[0], lx * s + ly * c + ann.center[1], lz + ann.center[2]])
      }

      const edges: [number, number][] = [
        [0,1],[1,3],[3,2],[2,0],
        [4,5],[5,7],[7,6],[6,4],
        [0,4],[1,5],[2,6],[3,7],
      ]
      for (const [a, b] of edges) verts.push(...corners[a], ...corners[b])

      // Forward direction tick
      const fwdLen = sx * 0.4
      const fc = Math.cos(ann.yaw), fs = Math.sin(ann.yaw)
      verts.push(ann.center[0], ann.center[1], ann.center[2] + sz / 2)
      verts.push(ann.center[0] + fwdLen * fc, ann.center[1] + fwdLen * fs, ann.center[2] + sz / 2)

      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
      const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
      const line = new THREE.LineSegments(geo, mat)
      boxGroup.add(line)

      newMeta.set(line, {
        category: ann.category,
        short: meta.short,
        numLidarPts: ann.numLidarPts,
        center: ann.center,
        size: ann.size,
        colorHex,
        opacity: 0.9,
        id: ann.id,
        x: 0, y: 0,
      })
    }
  }, [annotations, visibleCategories])

  const ptCount = pointCloud ? pointCloud.length / 3 : 0

  return (
    <div ref={mountRef} className={`viewer ${pointCloud && !loading ? 'loaded' : ''}`} style={{ position: 'relative' }}>
      <div className="viewer-grid-bg" />
      <canvas ref={canvasRef} />

      {loading && (
        <div className="viewer-loading">
          <div className="radar-grid">
            {Array.from({ length: 49 }).map((_, i) => (
              <div key={i} style={{ animationDelay: `${(i % 7) * 0.05 + Math.floor(i / 7) * 0.05}s` }} />
            ))}
          </div>
        </div>
      )}

      <div className="viewer-overlay">
        <div className="viewer-toolbar">
          <button className={`tool-btn ${view === 'BEV' ? 'active' : ''}`} onClick={() => onChangeView('BEV')}>BEV</button>
          <button className={`tool-btn ${view === '3D' ? 'active' : ''}`} onClick={() => onChangeView('3D')}>3D</button>
          <button className="tool-btn" onClick={() => onChangeView(view)}>RESET</button>
        </div>

        <div className="viewer-hud-tl">
          <div className="compass">
            <div className="compass-rose">
              <div className="compass-label n">N</div>
              <div className="compass-label s">S</div>
              <div className="compass-label e">E</div>
              <div className="compass-label w">W</div>
            </div>
            <div className="compass-needle" style={{ transform: `rotate(${yaw}deg)` }} />
          </div>
        </div>

        <div className="viewer-hud-bl">
          <div className="row"><span className="k">POINTS</span><span className="v">{ptCount > 0 ? ptCount.toLocaleString() : '—'}</span></div>
          <div className="row"><span className="k">RANGE</span><span className="v">52.0 m</span></div>
          <div className="row"><span className="k">SENSOR</span><span className="v">LIDAR_TOP · 20Hz</span></div>
          <div className="row"><span className="k">FRAME</span><span className="v">#{sampleIndex.toString().padStart(3, '0')}</span></div>
        </div>

        <div className="viewer-hud-br">
          <span className="key">DRAG</span><span>orbit</span>
          <span className="key">SCROLL</span><span>zoom</span>
          <span className="key">RIGHT</span><span>pan</span>
        </div>

        {tooltip && (
          <div className="viewer-tooltip" style={{ left: tooltip.x + 14, top: tooltip.y + 14 }}>
            <div className="ttl">{tooltip.short}</div>
            <div className="row">id <span className="v">{tooltip.id.slice(-8)}</span></div>
            <div className="row">lidar_pts <span className="v">{tooltip.numLidarPts}</span></div>
            <div className="row">size <span className="v">{tooltip.size.map((n) => n.toFixed(1)).join(' × ')}</span> m</div>
            <div className="row">range <span className="v">{Math.hypot(tooltip.center[0], tooltip.center[1]).toFixed(1)}</span> m</div>
          </div>
        )}
      </div>
    </div>
  )
}
