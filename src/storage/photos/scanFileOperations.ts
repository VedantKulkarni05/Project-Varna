let scanFileOperation: Promise<unknown> = Promise.resolve()

export function withScanFiles<T>(work: () => Promise<T>): Promise<T> {
  const next = scanFileOperation.then(work, work)
  scanFileOperation = next.catch(() => {})
  return next
}
