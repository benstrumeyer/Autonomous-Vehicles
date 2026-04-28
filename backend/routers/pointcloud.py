import os

import numpy as np
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

import main as app_state

router = APIRouter()

# nuScenes LiDAR .pcd.bin format: float32, stride 5 — [x, y, z, intensity, ring_index]
LIDAR_STRIDE = 5


@router.get("/{sample_token}")
def get_pointcloud(sample_token: str):
    nusc = app_state.nusc
    try:
        sample = nusc.get("sample", sample_token)
    except KeyError:
        raise HTTPException(status_code=404, detail="Sample not found")

    lidar_token = sample["data"]["LIDAR_TOP"]
    lidar_data = nusc.get("sample_data", lidar_token)
    lidar_path = os.path.join(app_state.NUSCENES_ROOT, lidar_data["filename"])

    if not os.path.exists(lidar_path):
        raise HTTPException(status_code=404, detail=f"Point cloud file not found: {lidar_data['filename']}")

    points = np.fromfile(lidar_path, dtype=np.float32).reshape(-1, LIDAR_STRIDE)

    # Return as raw binary float32: [x, y, z, intensity] per point (drop ring index)
    # Client parses as Float32Array with stride 4
    out = points[:, :4].astype(np.float32)

    return Response(
        content=out.tobytes(),
        media_type="application/octet-stream",
        headers={"X-Point-Count": str(len(points))},
    )
