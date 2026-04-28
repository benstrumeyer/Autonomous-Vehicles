import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from nuscenes.nuscenes import NuScenes

load_dotenv()

NUSCENES_ROOT = os.getenv("NUSCENES_ROOT", "/data/nuscenes")
NUSCENES_VERSION = os.getenv("NUSCENES_VERSION", "v1.0-mini")

# Shared nuScenes instance — loaded once at startup
nusc: NuScenes | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global nusc
    print(f"Loading nuScenes {NUSCENES_VERSION} from {NUSCENES_ROOT}...")
    nusc = NuScenes(version=NUSCENES_VERSION, dataroot=NUSCENES_ROOT, verbose=False)
    print(f"Loaded {len(nusc.scene)} scenes, {len(nusc.sample)} samples")
    yield


app = FastAPI(title="AV Visualization API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("CORS_ORIGIN", "http://localhost:5173")],
    allow_methods=["GET"],
    allow_headers=["*"],
)

from routers import cameras, pointcloud, scenes  # noqa: E402 — after app init

app.include_router(scenes.router, prefix="/scenes", tags=["scenes"])
app.include_router(pointcloud.router, prefix="/pointcloud", tags=["pointcloud"])
app.include_router(cameras.router, prefix="/cameras", tags=["cameras"])


@app.get("/health")
def health():
    return {"status": "ok", "scenes": len(nusc.scene) if nusc else 0}
