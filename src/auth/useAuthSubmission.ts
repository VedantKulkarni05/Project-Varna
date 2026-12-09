import { useRef, useState } from 'react'
import { useSession } from '../context/SessionContext'

export function useAuthSubmission(fetchStatus: 'idle' | 'fetching') {
  const { isClerkLoaded } = useSession()
  const inFlight = useRef(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const authDisabled = !isClerkLoaded || isSubmitting || fetchStatus === 'fetching'

  const submit = async (work: () => Promise<void>) => {
    if (authDisabled || inFlight.current) return
    inFlight.current = true
    setIsSubmitting(true)
    try {
      await work()
    } finally {
      inFlight.current = false
      setIsSubmitting(false)
    }
  }

  return { authDisabled, isSubmitting, submit }
}
