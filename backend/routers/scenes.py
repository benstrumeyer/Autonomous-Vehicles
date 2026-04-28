from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

import main as app_state

router = APIRouter()


class SceneSummary(BaseModel):
    token: str
    name: str
    description: str
    nbr_samples: int
    first_sample_token: str


class SampleSummary(BaseModel):
    token: str
    timestamp: int
    prev: str
    next: str


@router.get("", response_model=list[SceneSummary])
def list_scenes():
    nusc = app_state.nusc
    return [
        SceneSummary(
            token=s["token"],
            name=s["name"],
            description=s["description"],
            nbr_samples=s["nbr_samples"],
            first_sample_token=s["first_sample_token"],
        )
        for s in nusc.scene
    ]


@router.get("/{scene_token}/samples", response_model=list[SampleSummary])
def list_samples(scene_token: str):
    nusc = app_state.nusc
    try:
        scene = nusc.get("scene", scene_token)
    except KeyError:
        raise HTTPException(status_code=404, detail="Scene not found")

    samples: list[SampleSummary] = []
    token = scene["first_sample_token"]
    while token:
        s = nusc.get("sample", token)
        samples.append(
            SampleSummary(
                token=s["token"],
                timestamp=s["timestamp"],
                prev=s["prev"],
                next=s["next"],
            )
        )
        token = s["next"]
    return samples


class AnnotationBox(BaseModel):
    token: str
    category: str
    translation: list[float]  # [x, y, z] center
    size: list[float]          # [width, length, height]
    rotation: list[float]      # quaternion [w, x, y, z]
    num_lidar_pts: int


class SampleDetail(BaseModel):
    token: str
    timestamp: int
    cameras: dict[str, str]   # channel → sample_data token
    lidar_token: str
    annotations: list[AnnotationBox]


@router.get("/{scene_token}/samples/{sample_token}", response_model=SampleDetail)
def get_sample(scene_token: str, sample_token: str):
    nusc = app_state.nusc
    try:
        sample = nusc.get("sample", sample_token)
    except KeyError:
        raise HTTPException(status_code=404, detail="Sample not found")

    camera_channels = [
        "CAM_FRONT", "CAM_FRONT_LEFT", "CAM_FRONT_RIGHT",
        "CAM_BACK", "CAM_BACK_LEFT", "CAM_BACK_RIGHT",
    ]
    cameras = {ch: sample["data"][ch] for ch in camera_channels if ch in sample["data"]}

    annotations = []
    for ann_token in sample["anns"]:
        ann = nusc.get("sample_annotation", ann_token)
        annotations.append(
            AnnotationBox(
                token=ann["token"],
                category=ann["category_name"],
                translation=ann["translation"],
                size=ann["size"],
                rotation=ann["rotation"],
                num_lidar_pts=ann["num_lidar_pts"],
            )
        )

    return SampleDetail(
        token=sample["token"],
        timestamp=sample["timestamp"],
        cameras=cameras,
        lidar_token=sample["data"]["LIDAR_TOP"],
        annotations=annotations,
    )
