import { useCallback, useEffect, useState } from 'react'
import { fetchPointCloud, fetchSampleDetail, fetchSamples, fetchScenes } from '../api/client'
import {
  adaptSamples,
  extractXYZ,
  toViewAnnotation,
  type SceneSummary,
  type ViewAnnotation,
  type ViewSample,
} from '../types/nuscenes'

export function useScenes() {
  const [scenes, setScenes] = useState<SceneSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchScenes()
      .then(setScenes)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return { scenes, loading, error }
}

export function useScene(sceneToken: string | null) {
  const [viewSamples, setViewSamples] = useState<ViewSample[]>([])
  const [sampleIndex, setSampleIndex] = useState(0)
  const [pointCloud, setPointCloud] = useState<Float32Array | null>(null)
  const [annotations, setAnnotations] = useState<ViewAnnotation[]>([])
  const [loadingPC, setLoadingPC] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Load sample list when scene changes
  useEffect(() => {
    if (!sceneToken) return
    setViewSamples([])
    setSampleIndex(0)
    setPointCloud(null)
    setAnnotations([])
    fetchSamples(sceneToken)
      .then((raw) => setViewSamples(adaptSamples(raw)))
      .catch(() => {})
  }, [sceneToken])

  // Load point cloud + annotations when sample changes
  useEffect(() => {
    if (!sceneToken || viewSamples.length === 0) return
    const sample = viewSamples[sampleIndex]

    setLoadingDetail(true)
    fetchSampleDetail(sceneToken, sample.token)
      .then((detail) => setAnnotations(detail.annotations.map(toViewAnnotation)))
      .catch(() => setAnnotations([]))
      .finally(() => setLoadingDetail(false))

    setLoadingPC(true)
    fetchPointCloud(sample.token)
      .then((raw) => setPointCloud(extractXYZ(raw)))
      .catch(() => setPointCloud(null))
      .finally(() => setLoadingPC(false))
  }, [sceneToken, viewSamples, sampleIndex])

  const goTo = useCallback(
    (index: number) => setSampleIndex(Math.max(0, Math.min(index, viewSamples.length - 1))),
    [viewSamples.length]
  )
  const next = useCallback(() => goTo(sampleIndex + 1), [goTo, sampleIndex])
  const prev = useCallback(() => goTo(sampleIndex - 1), [goTo, sampleIndex])

  return {
    viewSamples,
    sampleIndex,
    pointCloud,
    annotations,
    loadingPC,
    loadingDetail,
    goTo,
    next,
    prev,
  }
}
