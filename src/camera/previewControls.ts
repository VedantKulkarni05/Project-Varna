/** Omit native control commands until the current camera preview is running. */
export function getPreviewControls({
  active,
  deviceId,
  readyDeviceId,
  zoom,
  minZoom,
  maxZoom,
  hasTorch,
  torchOn,
}: {
  active: boolean
  deviceId: string
  readyDeviceId: string | null
  zoom: number
  minZoom: number
  maxZoom: number
  hasTorch: boolean
  torchOn: boolean
}): { zoom?: number; torchMode?: 'on' | 'off' } {
  if (!active || readyDeviceId !== deviceId) return {}
  return {
    zoom: Math.min(maxZoom, Math.max(minZoom, zoom)),
    torchMode: hasTorch ? (torchOn ? 'on' : 'off') : undefined,
  }
}
