# Autonomous-Vehicles — AV Web Visualization Tooling

A full-stack web tool for inspecting real autonomous vehicle sensor data — LiDAR point clouds, 6 surround cameras, and 3D bounding box annotations — built against Motional's open-source **nuScenes** dataset.

This is the kind of tooling that ML engineers at AV companies like Motional use every day to close the data flywheel: inspect logs, verify annotations, and debug model failures.

---

## Screenshots

**BEV (Bird's Eye View) — 35k LiDAR points with 3D bounding boxes**
![BEV point cloud view](docs/screenshots/av-viz-wide.png)

**3D perspective view — height-colored point cloud with annotation overlays**
![3D point cloud view](docs/screenshots/av-viz-3d.png)

**Camera hover tooltip**
![Camera hover tooltip](docs/screenshots/av-viz-hover-camera.png)

**Annotation legend — category counts and toggle bars**
![Annotation legend](docs/screenshots/av-viz-hover-legend.png)

---

## What You Can Do With It

- **3D point cloud viewer** — render real LiDAR sweeps (35k–120k points) in the browser with height-based coloring (blue=ground, red=high)
- **3D bounding boxes** — overlay annotated objects (cars, pedestrians, cyclists, cones) with category-colored wireframes
- **6-camera surround view** — synced grid of all cameras from the same timestamp (click to expand)
- **Scene timeline** — scrub through all 39 keyframes in a scene, with playback at 2 Hz
- **Annotation legend** — toggle object categories on/off in the 3D viewer

---

## Tech Stack

| Layer | Technology |
|---|---|
| Dataset | nuScenes (Motional open-source) |
| Backend | Python, FastAPI, nuscenes-devkit |
| Point cloud delivery | Binary `application/octet-stream` (Float32, stride 4) |
| Frontend | React 18, TypeScript, Vite |
| 3D rendering | Raw Three.js (WebGL) via `useEffect` + `useRef` |
| Camera images | Served as JPEG via FastAPI `FileResponse` |

---

## Setup

### 1. Get the nuScenes mini dataset

Download `v1.0-mini` (~400MB) from [nuscenes.org/download](https://www.nuscenes.org/download).
Extract it so the structure is:

```
/data/nuscenes/
  v1.0-mini/
    maps/
    samples/
    sweeps/
    v1.0-mini/
      scene.json
      sample.json
      ...
```

### 2. Backend

```bash
cd backend
cp .env.example .env
# Edit .env — set NUSCENES_ROOT to wherever you extracted the dataset

python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

uvicorn main:app --reload
# → http://localhost:8000
# → http://localhost:8000/docs  (Swagger UI)
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/scenes` | List all scenes |
| `GET` | `/scenes/{scene_token}/samples` | All sample tokens in a scene |
| `GET` | `/scenes/{scene_token}/samples/{sample_token}` | Sample detail: cameras, annotations |
| `GET` | `/pointcloud/{sample_token}` | Binary float32 point cloud `[x,y,z,intensity]×N` |
| `GET` | `/cameras/{sample_token}/{camera}` | JPEG image for one camera |
| `GET` | `/health` | Backend health check |

---

## Project Structure

```
Autonomous-Vehicles/
├── backend/
│   ├── main.py                   # FastAPI app + nuScenes init
│   ├── routers/
│   │   ├── scenes.py             # Scene/sample listing + annotation data
│   │   ├── pointcloud.py         # Binary LiDAR serving
│   │   └── cameras.py            # JPEG camera serving
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── App.tsx               # Layout shell, state management
│   │   ├── api/client.ts         # Typed API fetch helpers
│   │   ├── types/nuscenes.ts     # TypeScript types + category colors
│   │   ├── hooks/useScene.ts     # Data fetching hooks
│   │   └── components/
│   │       ├── PointCloudViewer.tsx   # Raw Three.js WebGL viewer
│   │       ├── CameraGrid.tsx         # 3×2 surround camera grid
│   │       ├── SceneTimeline.tsx      # Scrubber + playback controls
│   │       └── AnnotationLegend.tsx   # Category toggle list
│   ├── package.json
│   └── vite.config.ts
└── docs/
    └── design-prompt.md          # Detailed prompt for frontend redesign
```

---

## Key Concepts

**nuScenes coordinate system**: x=forward, y=left, z=up. The viewer transforms to Three.js space (swap y/z, negate y) for correct BEV orientation.

**Binary point cloud delivery**: LiDAR data is served as raw `float32` binary rather than JSON, matching how real AV tooling backends serve sensor data. The browser parses it directly into a `Float32Array` — zero parsing overhead.

**Annotation quaternions**: nuScenes uses `[w, x, y, z]` quaternions. Three.js `Quaternion` takes `(x, y, z, w)` — the constructor order is swapped.

**Data flywheel**: This tool sits at the "inspect logs / verify annotations" step of the AV learning loop: drive → collect → mine → annotate → train → simulate → deploy → repeat.
