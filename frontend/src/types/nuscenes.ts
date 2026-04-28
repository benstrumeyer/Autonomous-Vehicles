export interface SceneSummary {
  token: string
  name: string
  description: string
  nbr_samples: number
  first_sample_token: string
}

export interface SampleSummary {
  token: string
  timestamp: number
  prev: string
  next: string
}

export interface AnnotationBox {
  token: string
  category: string
  translation: [number, number, number]
  size: [number, number, number]  // [width, length, height]
  rotation: [number, number, number, number]  // [w, x, y, z] quaternion
  num_lidar_pts: number
}

export interface SampleDetail {
  token: string
  timestamp: number
  cameras: Record<string, string>
  lidar_token: string
  annotations: AnnotationBox[]
}

export const CAMERA_CHANNELS = [
  'CAM_FRONT',
  'CAM_FRONT_LEFT',
  'CAM_FRONT_RIGHT',
  'CAM_BACK',
  'CAM_BACK_LEFT',
  'CAM_BACK_RIGHT',
] as const

export type CameraChannel = typeof CAMERA_CHANNELS[number]

// Design-compatible annotation format (after adapting from API)
export interface ViewAnnotation {
  id: string
  category: string
  center: [number, number, number]
  size: [number, number, number]  // [sx=length, sy=width, sz=height]
  yaw: number
  numLidarPts: number
}

// Adapted sample for timeline
export interface ViewSample {
  token: string
  timestampOffsetSec: number
}

// Category display metadata (matching design)
export const CATEGORIES: Record<string, { color: string; short: string }> = {
  'vehicle.car':            { color: '#00d4ff', short: 'car' },
  'human.pedestrian':       { color: '#00e676', short: 'pedestrian' },
  'vehicle.truck':          { color: '#4d8bff', short: 'truck' },
  'vehicle.bicycle':        { color: '#ffd740', short: 'bicycle' },
  'vehicle.bus':            { color: '#b388ff', short: 'bus' },
  'movable_object.cone':    { color: '#ff9100', short: 'cone' },
  'movable_object.barrier': { color: '#ff5252', short: 'barrier' },
}

export function categoryMeta(category: string): { color: string; short: string } {
  for (const [key, meta] of Object.entries(CATEGORIES)) {
    if (category.startsWith(key)) return meta
  }
  return { color: '#ffffff', short: category.split('.').pop() ?? category }
}

// Extract yaw from nuScenes quaternion [w, x, y, z]
function quatToYaw([w, , , z]: [number, number, number, number], x: number, y: number): number {
  return Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z))
}

export function toViewAnnotation(ann: AnnotationBox): ViewAnnotation {
  const [w, qx, qy, qz] = ann.rotation
  const yaw = quatToYaw([w, qx, qy, qz], qx, qy)
  return {
    id: ann.token,
    category: ann.category,
    center: ann.translation,
    // nuScenes: [width, length, height] → design: [sx=length, sy=width, sz=height]
    size: [ann.size[1], ann.size[0], ann.size[2]],
    yaw,
    numLidarPts: ann.num_lidar_pts,
  }
}

// Strip intensity channel: stride-4 [x,y,z,i] → stride-3 [x,y,z]
export function extractXYZ(data: Float32Array): Float32Array {
  const n = data.length / 4
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    out[i * 3]     = data[i * 4]
    out[i * 3 + 1] = data[i * 4 + 1]
    out[i * 3 + 2] = data[i * 4 + 2]
  }
  return out
}

export function adaptSamples(samples: SampleSummary[]): ViewSample[] {
  const t0 = samples[0]?.timestamp ?? 0
  return samples.map(s => ({
    token: s.token,
    timestampOffsetSec: (s.timestamp - t0) / 1e6,
  }))
}
