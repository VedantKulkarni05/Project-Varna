import { PendingSignIn } from '@/src/features/auth/components/PendingSignIn'
import { useSession } from '@/src/context/SessionContext'
import { useClerk, useSession as useClerkSession } from '@clerk/expo'
import { Redirect, Slot, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'

export default function AuthLayout() {
  const { isSignedIn, isGuest, isClerkLoaded, startAccountAccess, setGuestSession } = useSession()
  const { session } = useClerkSession()
  const { signOut } = useClerk()
  const router = useRouter()
  const [guestRequested, setGuestRequested] = useState(false)
  useEffect(startAccountAccess, [startAccountAccess])

  if (isSignedIn || (guestRequested && isGuest)) {
    return <Redirect href="/(tabs)" />
  }

  if (!isClerkLoaded || session?.status === 'active') {
    return <View className="flex-1 items-center justify-center bg-[#F7FAF9]"><ActivityIndicator /></View>
  }

  if (session?.status === 'pending') {
    const task = session.currentTask?.key ?? ''
    return (
      <PendingSignIn
        key={session.id}
        task={task}
        onRestart={async () => {
          await signOut({ sessionId: session.id })
          router.replace(task === 'reset-password' ? '/(auth)/reset-password' : '/(auth)/login')
        }}
        onGuest={async () => {
          await setGuestSession()
          setGuestRequested(true)
        }}
      />
    )
  }

  return <Slot />
}
