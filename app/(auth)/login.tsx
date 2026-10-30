import { useAuth, useSignIn } from '@clerk/expo'
import { Link, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  Image,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import AuthLogo from '@/assets/logo/InnerLogo-Main.png'

function isSessionExistsError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === 'session_exists' ||
    /already\s+signed\s+in/i.test(error.message ?? '')
  )
}

export default function LoginScreen() {
  const router = useRouter()
  const { isLoaded, isSignedIn } = useAuth()
  const { signIn, fetchStatus } = useSignIn()
  const [emailAddress, setEmailAddress] = useState('')
  const [password, setPassword] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace('/(tabs)')
    }
  }, [isLoaded, isSignedIn, router])

  const goToHome = () => {
    router.replace('/(tabs)')
  }

  const handleSignIn = async () => {
    if (isSignedIn) return

    if (!signIn) {
      setErrorMsg('Authentication is still loading. Please try again.')
      return
    }

    setErrorMsg('')

    // — Validate inputs before hitting Clerk —
    const trimmedEmail = emailAddress.trim()
    if (!trimmedEmail) {
      setErrorMsg('Please enter your email address.')
      return
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.')
      return
    }
    if (!password) {
      setErrorMsg('Please enter your password.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await signIn.password({
        emailAddress: trimmedEmail,
        password,
      })

      if (error) {
        if (isSessionExistsError(error)) {
          goToHome()
          return
        }
        setErrorMsg(error.message ?? 'Something went wrong.')
        setIsSubmitting(false)
        return
      }

      if (signIn.status === 'complete') {
        const { error: finalizeError } = await signIn.finalize()

        if (finalizeError) {
          if (isSessionExistsError(finalizeError)) {
            goToHome()
            return
          }
          setErrorMsg(finalizeError.message ?? 'Something went wrong.')
          setIsSubmitting(false)
          return
        }

        goToHome()
        return
      }

      // Handle non-complete states
      setErrorMsg(
        'Your sign-in requires additional verification. Please complete the required step.'
      )
      setIsSubmitting(false)
    } catch (err: any) {
      if (isSessionExistsError(err)) {
        goToHome()
        return
      }
      setErrorMsg(err?.message ?? 'An unexpected error occurred. Please try again.')
      setIsSubmitting(false)
    }
  }

  if (isLoaded && isSignedIn) {
    return (
      <SafeAreaView className="flex-1 bg-bg-primary items-center justify-center">
        <ActivityIndicator size="large" />
      </SafeAreaView>
    )
  }

  const handleGoogleSignIn = async () => {
    Alert.alert(
      'Coming Soon',
      'Google sign-in is coming soon. Stay tuned!',
      [{ text: 'OK' }]
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7FAF9]">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="flex-1 px-xl pt-xl">
          <View className="flex-row items-center">
            <Image source={AuthLogo} className="h-12 w-12" resizeMode="contain" />
            <Text className="ml-sm font-body-semibold text-sm tracking-[1.5px] text-text-secondary">
              PROJECT VARNA
            </Text>
          </View>

          <View className="mt-2xl mb-xl">
            <Text className="font-heading text-hero text-text-primary">
              Welcome back
            </Text>
            <Text className="mt-sm max-w-[320px] font-body text-body text-text-secondary">
              Continue your private skin health journey.
            </Text>
          </View>

          {/* Google Sign In */}
          <Pressable
            onPress={handleGoogleSignIn}
            disabled={isSubmitting}
            className="flex-row items-center justify-center rounded-2xl border border-[#D8E2DF] bg-white px-lg py-md mb-xl"
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            <Ionicons name="logo-google" size={18} color="#191C1D" />

            <Text className="ml-3 font-body text-body text-text-primary">
              Continue with Google
            </Text>
          </Pressable>

          {/* Divider */}
          <View className="flex-row items-center mb-xl">
            <View className="flex-1 h-px bg-[#D8E2DF]" />

            <Text className="mx-md font-body text-text-secondary">
              or
            </Text>

            <View className="flex-1 h-px bg-[#D8E2DF]" />
          </View>

          {/* Email */}
          <Text className="font-body-semibold text-text-primary mb-sm">
            Email
          </Text>

          <View className="rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-lg">
            <TextInput
              value={emailAddress}
              onChangeText={setEmailAddress}
              placeholder="Enter your email"
              placeholderTextColor="#3D494D"
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!isSubmitting}
              className="h-10 font-body text-body text-text-primary"
            />
          </View>

          {/* Password */}
          <Text className="font-body-semibold text-text-primary mb-sm">
            Password
          </Text>

          <View className="rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-md">
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor="#3D494D"
              secureTextEntry
              editable={!isSubmitting}
              className="h-10 font-body text-body text-text-primary"
            />
          </View>

          {/* Error */}
          {errorMsg ? (
            <Text className="font-body text-sm text-red-500 mb-md">
              {errorMsg}
            </Text>
          ) : null}

          {/* Login Button */}
          <Pressable
            onPress={handleSignIn}
            disabled={isSubmitting || fetchStatus === 'fetching' || !signIn}
            className="rounded-2xl bg-cta-bg py-md items-center shadow-soft mt-sm"
            style={{ opacity: isSubmitting || fetchStatus === 'fetching' || !signIn ? 0.6 : 1 }}
          >
            <Text className="font-heading text-cta-label text-text-cta">
              {isSubmitting ? 'Logging in…' : 'Log in'}
            </Text>
          </Pressable>

          {/* Bottom Link */}
          <View className="flex-row justify-center mt-xl">
            <Text className="font-body text-link text-text-secondary">
              Don&apos;t have an account?{' '}
            </Text>

            <Link href="/(auth)/register">
              <Text className="font-body-semibold text-link text-text-link">
                Sign up
              </Text>
            </Link>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
