let pending: Promise<unknown> = Promise.resolve()

// Native scheduling and SQLite cannot share a transaction. Serialize changes so
// replacing an alarm cannot race deletion or another edit.
export function withReminderOperation<T>(work: () => Promise<T>): Promise<T> {
  const next = pending.then(work, work)
  pending = next.catch(() => {})
  return next
}
