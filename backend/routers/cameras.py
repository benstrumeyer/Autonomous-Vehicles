import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

import main as app_state

router = APIRouter()

VALID_CAMERAS = {
    "CAM_FRONT", "CAM_FRONT_LEFT", "CAM_FRONT_RIGHT",
    "CAM_BACK", "CAM_BACK_LEFT", "CAM_BACK_RIGHT",
}


@router.get("/{sample_token}/{camera}")
def get_camera_image(sample_token: str, camera: str):
    if camera not in VALID_CAMERAS:
        raise HTTPException(status_code=400, detail=f"Invalid camera: {camera}. Must be one of {VALID_CAMERAS}")

    nusc = app_state.nusc
    try:
        sample = nusc.get("sample", sample_token)
    except KeyError:
        raise HTTPException(status_code=404, detail="Sample not found")

    if camera not in sample["data"]:
        raise HTTPException(status_code=404, detail=f"Camera {camera} not in this sample")

    cam_token = sample["data"][camera]
    cam_data = nusc.get("sample_data", cam_token)
    img_path = os.path.join(app_state.NUSCENES_ROOT, cam_data["filename"])

    if not os.path.exists(img_path):
        raise HTTPException(status_code=404, detail=f"Image file not found: {cam_data['filename']}")

    return FileResponse(img_path, media_type="image/jpeg")
