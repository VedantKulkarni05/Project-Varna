import type { SkinAssessmentResult } from '@/src/ml/types'

interface ScanDependencies {
  isCurrentOwner: () => boolean
  crop: (file: string) => Promise<string>
  assess: (crop: string) => Promise<SkinAssessmentResult>
  remove: (uri: string) => Promise<void>
  setCapturing: (busy: boolean) => void
  setLoading: (busy: boolean) => void
  setSaving: (busy: boolean) => void
  setResult: (result: SkinAssessmentResult | null) => void
  setError: (message: string | null) => void
}

// One workflow per owner screen. A successful crop lives until retake, save or unmount.
export function createScanWorkflow(deps: ScanDependencies) {
  let mounted = false
  let capturing = false
  let saving = false
  let retained: string | null = null

  const current = () => mounted && deps.isCurrentOwner()

  function discard() {
    const uri = retained
    retained = null
    if (uri) return deps.remove(uri)
  }

  function mount() {
    mounted = true
    return () => {
      mounted = false
      if (!saving) void discard()
    }
  }

  async function processImage(file: string) {
    let crop: string | undefined
    try {
      if (!current()) return
      deps.setLoading(true)
      deps.setError(null)
      crop = await deps.crop(file)
      if (!current()) return
      const assessment = await deps.assess(crop)
      if (!current()) return
      if (assessment.success) {
        retained = crop
        crop = undefined
      }
      deps.setResult(assessment)
    } catch {
      if (current()) deps.setError('Could not process this image. Please try another photo.')
    } finally {
      await Promise.all([deps.remove(file), crop && deps.remove(crop)])
      if (mounted) deps.setLoading(false)
    }
  }

  async function capture(getFile: () => Promise<string | undefined>) {
    if (capturing || retained || !current()) return
    capturing = true
    deps.setCapturing(true)
    try {
      const file = await getFile()
      if (file) await processImage(file)
    } finally {
      capturing = false
      if (mounted) deps.setCapturing(false)
    }
  }

  function reset() {
    if (saving) return
    void discard()
    deps.setResult(null)
    deps.setError(null)
  }

  async function save(write: (uri: string) => Promise<string>) {
    if (saving || !current()) return
    if (!retained) return 'missing'
    saving = true
    deps.setSaving(true)
    try {
      await write(retained)
      await discard()
      if (current()) return 'saved'
    } finally {
      saving = false
      if (mounted) deps.setSaving(false)
      // A failed write can be retried only while this screen still belongs to the user.
      if (!current()) await discard()
    }
  }

  return { mount, current, capture, reset, save }
}

export type ScanWorkflow = ReturnType<typeof createScanWorkflow>
