import type { AnnotationBox, SampleDetail, SampleSummary, SceneSummary } from '../types/nuscenes'

const BASE = ''  // proxied via vite to http://localhost:8000

export async function fetchScenes(): Promise<SceneSummary[]> {
  const res = await fetch(`${BASE}/scenes`)
  if (!res.ok) throw new Error(`fetchScenes: ${res.status}`)
  return res.json()
}

export async function fetchSamples(sceneToken: string): Promise<SampleSummary[]> {
  const res = await fetch(`${BASE}/scenes/${sceneToken}/samples`)
  if (!res.ok) throw new Error(`fetchSamples: ${res.status}`)
  return res.json()
}

export async function fetchSampleDetail(
  sceneToken: string,
  sampleToken: string
): Promise<SampleDetail> {
  const res = await fetch(`${BASE}/scenes/${sceneToken}/samples/${sampleToken}`)
  if (!res.ok) throw new Error(`fetchSampleDetail: ${res.status}`)
  return res.json()
}

/**
 * Fetch LiDAR point cloud as raw binary.
 * Returns Float32Array with stride 4: [x, y, z, intensity] per point.
 */
export async function fetchPointCloud(sampleToken: string): Promise<Float32Array> {
  const res = await fetch(`${BASE}/pointcloud/${sampleToken}`)
  if (!res.ok) throw new Error(`fetchPointCloud: ${res.status}`)
  const buffer = await res.arrayBuffer()
  return new Float32Array(buffer)
}

export function cameraImageUrl(sampleToken: string, camera: string): string {
  return `${BASE}/cameras/${sampleToken}/${camera}`
}
