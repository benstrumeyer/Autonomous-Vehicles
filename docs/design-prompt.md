# Frontend Design Prompt — AV Visualization Tooling

Use this prompt with Claude (or any design-capable AI) to implement the visual frontend for this project.

---

## Prompt

You are building a **professional internal tooling UI** for autonomous vehicle engineers at a company like Motional. The interface is used daily by ML engineers to inspect real sensor data — LiDAR point clouds, camera images, and 3D bounding box annotations — from a self-driving car fleet.

Design and implement the full React + TypeScript frontend for this tool. The aesthetic should feel like **mission-critical engineering software**: dark, precise, data-dense, and fast. Think NASA mission control meets a modern dev tool (e.g., Linear, Vercel, or Grafana's dark mode). Not consumer. Not playful. Clean, sharp, and serious.

---

## Visual Language

**Color palette:**
- Background: `#080b12` (near-black blue-black)
- Surface / panels: `#0e1420` with subtle `1px` borders at `#1e2a3a`
- Accent primary: `#00d4ff` (electric cyan — used for selections, active states, highlights)
- Accent secondary: `#7c5cfc` (purple — used for playback controls, timeline)
- Text primary: `#e8eaf0`
- Text secondary / muted: `#5a6a80`
- Success: `#00e676` (green — annotation counts, loaded states)
- Warning: `#ffd740` (amber — loading, partial data)
- Danger: `#ff5252` (red — errors, no-data states)

**Typography:**
- UI font: `'Inter'` or `system-ui`
- Monospace (tokens, timestamps, coordinates): `'JetBrains Mono'` or `'Fira Code'`
- Very small label sizes are OK — engineers are comfortable with dense UIs

**Borders / surfaces:**
- All panels use hairline `1px` borders at `#1e2a3a`
- Subtle box-shadow: `0 0 0 1px #1e2a3a, 0 4px 24px rgba(0,0,0,0.4)`
- No rounded corners on main panels (sharp engineering aesthetic); `4px` radius on small chips/tags only

---

## Layout

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  HEADER: "AV Viz" logo  |  scene selector dropdown  |  status pill          │
├──────────────────────────────────────┬──────────────────────────────────────┤
│                                      │  ┌──────────┬──────────┬──────────┐  │
│                                      │  │CAM_FRONT │CAM_FL    │CAM_FR    │  │
│      3D POINT CLOUD VIEWER           │  ├──────────┼──────────┼──────────┤  │
│         (WebGL — Three.js)           │  │CAM_BACK  │CAM_BL    │CAM_BR    │  │
│                                      │  └──────────┴──────────┴──────────┘  │
│                                      │  ┌──────────────────────────────────┐ │
│                                      │  │  ANNOTATION LEGEND               │ │
│                                      │  │  • vehicle.car  ████ 12          │ │
│                                      │  │  • pedestrian   ████  3          │ │
│                                      │  └──────────────────────────────────┘ │
├──────────────────────────────────────┴──────────────────────────────────────┤
│  TIMELINE: [◀◀] [◀] [▶] [▶▶]  ━━━━━━●━━━━━━━━━━━━━━━  frame 14/39  ts    │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Proportions:**
- Header: 48px fixed
- Main area: remaining height, split left/right at 60/40
- Left: point cloud viewer (full height of main area)
- Right: camera grid (top ~65%) + annotation legend (bottom ~35%)
- Timeline: 64px fixed at bottom

---

## Header Component

- Left: `AV Viz` wordmark in `#00d4ff`, small, monospaced. Optional: tiny car icon.
- Center: Scene selector — a styled `<select>` or custom dropdown. Shows scene name + description truncated. On load, shows "Loading scenes..." in muted text. Each option shows `scene-XXXX · N samples · [description preview]`.
- Right: A status pill — green dot + "Connected" when backend is live, red dot + "Disconnected" on error. Fetches `/health` every 10s.

---

## 3D Point Cloud Viewer

This is the hero component. Use **raw Three.js** (not @react-three/fiber) via `useEffect` + `useRef<HTMLCanvasElement>`.

**Rendering:**
- Render ~35,000–120,000 points as `THREE.Points` with `THREE.BufferGeometry`
- Point size: `2px` — sharp, not blurry
- Color points by **height (Z value)**: use a perceptual color map — blue at ground level (`z ≈ -2`), cyan → green → yellow → red at top (`z ≈ 4`). This matches what real AV tools look like.
- Background: solid `#080b12`

**Camera:**
- Default view: **Bird's Eye View (BEV)** — camera at `(0, 0, 60)`, looking straight down, `up = (0, 1, 0)`
- `OrbitControls` enabled — engineer can orbit, zoom, pan
- A "BEV" button (top-left corner of the viewer) resets camera to top-down
- A "3D" button switches to a 45° perspective view

**3D Bounding Boxes:**
- Render each annotation as `THREE.LineSegments` (wireframe box, not solid)
- Color by category using a fixed color map (car=cyan, pedestrian=green, truck=blue, etc.)
- On hover: highlight the box (brighten color, increase line width if possible), show a tooltip with category name + num_lidar_pts
- Boxes should be clearly visible but not overwhelming

**HUD (heads-up display):**
- Bottom-left overlay (inside the canvas): show `N pts` in small cyan monospace text
- Top-right: compass rose or simple N/S/E/W orientation indicator

**Loading state:**
- While point cloud is loading: show a grid of dots pulsing in cyan on the dark canvas (like a radar sweep animation)

---

## Camera Grid

Six cameras arranged in a 3×2 grid (top row: FRONT_LEFT, FRONT, FRONT_RIGHT / bottom row: BACK_LEFT, BACK, BACK_RIGHT — matching the physical layout around the car).

- Each cell: `<img>` loading from `/cameras/{sampleToken}/{channel}` — use the `cameraImageUrl` helper
- Label: small pill in the top-left corner of each image: `FRONT`, `FL`, `FR`, `BACK`, `BL`, `BR` in dark semi-transparent background
- On hover: show the full channel name
- Loading: show a dark placeholder with a pulsing shimmer
- On click: expand that camera to a larger lightbox/modal overlay with full resolution

---

## Annotation Legend

Below the camera grid. Shows a summary of what's in the current frame:

```
ANNOTATIONS  ·  18 objects

vehicle.car          ━━━━━━━━  12   ████ cyan
human.pedestrian      ━━━━      3   ████ green
vehicle.truck         ━━        2   ████ blue
movable_object.trafficcone  ━   1   ████ amber
```

- Sorted by count descending
- Category color matches the 3D box color
- Small bar chart visualization for relative counts
- Clicking a category toggles visibility of that category's boxes in the 3D viewer

---

## Timeline Component

Full-width strip at the bottom. Two rows:

**Row 1 — transport controls + scrubber:**
- `[⏮]` go to first sample
- `[◀]` previous sample
- `[▶/⏸]` play/pause (auto-advances every 500ms)
- `[▶▶]` next sample
- `[⏭]` go to last sample
- Scrubber: custom range input — a track with a marker for each sample as a tick mark. Current position shown as cyan filled dot. Hover over a tick to see the timestamp.
- `frame 14 / 39` counter in monospace on the right
- Timestamp: shown as `T+12.4s` relative to scene start (not raw epoch)

**Row 2 — sample metadata strip:**
- A thin strip of colored blocks, one per sample in the scene
- All blocks grey by default; current = cyan; previously visited = slightly lighter grey
- This gives a visual sense of scene progress

---

## Micro-interactions

- All panel borders glow faintly cyan (`box-shadow: 0 0 8px rgba(0,212,255,0.15)`) when their data is actively loading
- Smooth fade-in when new point cloud data arrives (opacity 0 → 1 over 200ms)
- Bounding boxes fade in as annotations load
- Camera images use `loading="lazy"` and fade in on load
- The scrubber thumb pulses briefly when auto-play advances

---

## State & Data Flow

This component tree maps to the hooks already defined:

```
App
├── Header (scene selector → sets sceneToken)
├── PointCloudViewer (receives: pointCloud: Float32Array, annotations: AnnotationBox[], visibleCategories: Set<string>)
├── CameraGrid (receives: sampleToken: string, cameras: Record<string, string>)
├── AnnotationLegend (receives: annotations: AnnotationBox[], onToggleCategory)
└── SceneTimeline (receives: samples[], sampleIndex, goTo, next, prev)
```

Use `useScene(sceneToken)` hook for all data. Lift `visibleCategories` state to `App` so legend toggles affect the 3D viewer.

---

## Files to Implement

- `src/App.tsx` — layout shell, scene state, visible categories state
- `src/components/PointCloudViewer.tsx` — raw Three.js, WebGL, bounding boxes
- `src/components/CameraGrid.tsx` — 3×2 image grid with lightbox
- `src/components/AnnotationLegend.tsx` — category list with toggle
- `src/components/SceneTimeline.tsx` — scrubber + playback controls
- `src/components/Header.tsx` — scene dropdown + health status
- `src/index.css` — global styles, CSS variables for the color palette

---

## Do Not

- Do not use Tailwind (write explicit CSS modules or inline styles)
- Do not use any UI component library (shadcn, MUI, etc.) — hand-craft the components
- Do not use @react-three/fiber — use raw Three.js for maximum control
- Do not make it look like a consumer app — this is engineering tooling, not a dashboard SaaS
