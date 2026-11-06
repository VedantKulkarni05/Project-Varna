import { mergeGuestScans } from '@/src/storage'
import { useSession } from '@/src/context/SessionContext'
import { useAuth, useClerk, useSignIn, useSignUp } from '@clerk/expo'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { Link, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import AuthLogo from '@/assets/logo/InnerLogo-Main.png'

function isSessionExistsError(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false
  return (
    error.code === 'session_exists' ||
    /already\s+signed\s+in/i.test(error.message ?? '')
  )
}

function generateFallbackUsername(name: string, email: string): string {
  const cleanName = (name || '').toLowerCase().replace(/[^a-z0-9_]/g, '')
  const cleanEmail = (email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
  const base = cleanName.length >= 3 ? cleanName : cleanEmail.length >= 3 ? cleanEmail : 'user'
  const truncated = base.slice(0, 15)
  const suffix = Math.floor(1000 + Math.random() * 9000)
  return `${truncated}_${suffix}`
}

export default function RegisterScreen() {
  const router = useRouter()
  const db = useSQLiteContext()
  const { isLoaded, isSignedIn, userId } = useAuth()
  const { signUp, fetchStatus } = useSignUp()
  const { signIn } = useSignIn()
  const { setActive, user, client, session } = useClerk()

  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [emailAddress, setEmailAddress] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [code, setCode] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const otpInputRef = useRef<TextInput>(null)

  const { setSignedInSession } = useSession()

  useEffect(() => {
    if (isLoaded && isSignedIn && userId) {
      void setSignedInSession({
        id: userId,
        email: user?.primaryEmailAddress?.emailAddress ?? null,
        fullName:
          user?.fullName ||
          [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
          null,
        username: user?.username ?? null,
      })
      mergeGuestScans(db, userId).catch(() => {})
      router.replace('/(tabs)')
    }
  }, [isLoaded, isSignedIn, userId, user, db, router, setSignedInSession])

  const goToHome = async (targetUserId?: string) => {
    try {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } catch {}
    const finalUserId =
      targetUserId ||
      userId ||
      user?.id ||
      session?.user?.id ||
      client?.sessions?.find((s) => s.id === signUp?.createdSessionId)?.user?.id
    if (finalUserId) {
      try {
        await setSignedInSession({
          id: finalUserId,
          email: emailAddress || user?.primaryEmailAddress?.emailAddress || null,
          fullName:
            fullName ||
            user?.fullName ||
            [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
            null,
          username: username || user?.username || null,
        })
        await mergeGuestScans(db, finalUserId)
      } catch (err) {
        console.warn('[Register] Guest scan merge / session save failed:', err)
      }
    }
    router.replace('/(tabs)')
  }

  const handleSignUp = async () => {
    if (isSignedIn) return

    if (!signUp) {
      setErrorMsg('Authentication is still loading. Please try again.')
      return
    }

    setErrorMsg('')

    // — Validate inputs before hitting Clerk —
    const trimmedName = fullName.trim()
    if (!trimmedName) {
      setErrorMsg('Please enter your full name.')
      return
    }
    const trimmedUsername = username.trim().toLowerCase()
    if (trimmedUsername) {
      if (trimmedUsername.length < 4) {
        setErrorMsg('Username must be at least 4 characters.')
        return
      }
      if (!/^[a-zA-Z0-9_.-]+$/.test(trimmedUsername)) {
        setErrorMsg('Username can only contain letters, numbers, and underscores.')
        return
      }
    }
    const trimmedEmail = emailAddress.trim().toLowerCase()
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
      setErrorMsg('Please enter a password.')
      return
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const nameParts = trimmedName.split(/\s+/)
      const firstName = nameParts[0] || trimmedName
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : nameParts[0]
      const finalUsername =
        trimmedUsername || generateFallbackUsername(trimmedName, trimmedEmail)

      const { error } = await signUp.password({
        emailAddress: trimmedEmail,
        password,
        username: finalUsername,
        firstName: firstName || undefined,
        lastName: lastName || undefined,
        unsafeMetadata: {
          fullName: trimmedName,
          firstName,
          lastName,
          username: finalUsername,
        },
      })

      if (error) {
        if (isSessionExistsError(error)) {
          await goToHome()
          return
        }
        setErrorMsg(error.message ?? 'Something went wrong.')
        setIsSubmitting(false)
        return
      }

      const { error: sendError } = await signUp.verifications.sendEmailCode()

      if (sendError) {
        if (isSessionExistsError(sendError)) {
          await goToHome()
          return
        }
        setErrorMsg(sendError.message ?? 'Could not send verification code.')
        setIsSubmitting(false)
        return
      }

      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      setIsVerifying(true)
      setIsSubmitting(false)
    } catch (err: any) {
      if (isSessionExistsError(err)) {
        await goToHome()
        return
      }
      setErrorMsg(err?.message ?? 'An unexpected error occurred. Please try again.')
      setIsSubmitting(false)
    }
  }

  const handleVerify = async () => {
    if (isSignedIn) return

    if (!signUp) {
      setErrorMsg('Authentication is still loading. Please try again.')
      return
    }

    setErrorMsg('')

    if (!code || code.length < 6) {
      setErrorMsg('Please enter the full 6-digit code.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await signUp.verifications.verifyEmailCode({ code })

      if (error) {
        if (isSessionExistsError(error)) {
          await goToHome()
          return
        }
        setErrorMsg(error.message ?? 'Invalid code.')
        setIsSubmitting(false)
        return
      }

      const nameParts = fullName.trim().split(/\s+/)
      const firstName = nameParts[0] || fullName.trim()
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : nameParts[0]
      const finalUsername =
        username.trim().toLowerCase() ||
        generateFallbackUsername(fullName.trim(), emailAddress.trim().toLowerCase())

      // If sign-up requires missing fields, attempt to supply them
      if (signUp.status === 'missing_requirements') {
        const missing = signUp.missingFields || []
        const updates: { firstName?: string; lastName?: string; username?: string } = {}
        if (missing.includes('first_name')) updates.firstName = firstName
        if (missing.includes('last_name')) updates.lastName = lastName
        if (missing.includes('username')) updates.username = finalUsername

        if (Object.keys(updates).length > 0) {
          try {
            await signUp.update(updates)
          } catch (updateErr) {
            console.warn('[Register] signUp.update missing requirements failed:', updateErr)
          }
        }
      }

      // Check all possible places where session ID might be
      let sessionId =
        signUp.createdSessionId ||
        signUp.existingSession?.sessionId ||
        client?.signUp?.createdSessionId ||
        client?.sessions?.[0]?.id ||
        null

      // If active session wasn't auto-created by sign-up verification, sign in with credentials
      if (!sessionId && signIn) {
        try {
          const { error: signInError } = await signIn.password({
            emailAddress: emailAddress.trim().toLowerCase(),
            password,
          })
          if (!signInError && signIn.status === 'complete' && signIn.createdSessionId) {
            sessionId = signIn.createdSessionId
          }
        } catch (signInErr) {
          console.warn('[Register] Fallback signIn attempt failed:', signInErr)
        }
      }

      // If session ID was acquired, set it active on the native device
      if (sessionId && setActive) {
        await setActive({ session: sessionId })

        // Best-effort name sync to the newly created user object if not populated
        if (user && (!user.firstName || !user.lastName)) {
          try {
            await user.update({
              firstName: firstName || undefined,
              lastName: lastName || undefined,
              unsafeMetadata: {
                ...(user.unsafeMetadata || {}),
                fullName: fullName.trim(),
              },
            })
          } catch {
            try {
              await user.updateMetadata({
                unsafeMetadata: {
                  ...(user.unsafeMetadata || {}),
                  fullName: fullName.trim(),
                },
              })
            } catch {}
          }
        }

        const targetUserId =
          signUp.createdUserId ||
          client?.sessions?.find((s) => s.id === sessionId)?.user?.id ||
          user?.id ||
          session?.user?.id ||
          userId

        await goToHome(targetUserId || undefined)
        return
      }

      // If still not complete, display specific missing/unverified requirements
      if (signUp.status !== 'complete') {
        const missing = (signUp.missingFields || []).join(', ')
        const unverified = (signUp.unverifiedFields || []).join(', ')
        if (missing) {
          setErrorMsg(`Account creation incomplete. Missing required field: ${missing}`)
        } else if (unverified) {
          setErrorMsg(`Please complete verification for: ${unverified}`)
        } else {
          setErrorMsg('Account requires additional verification before sign-up can complete.')
        }
        setIsSubmitting(false)
        return
      }

      await goToHome()
    } catch (err: any) {
      if (isSessionExistsError(err)) {
        await goToHome()
        return
      }
      setErrorMsg(err?.message ?? 'An unexpected error occurred. Please try again.')
      setIsSubmitting(false)
    }
  }

  const handleResendCode = async () => {
    if (!signUp) {
      setErrorMsg('Authentication is still loading. Please try again.')
      return
    }

    setErrorMsg('')
    setIsSubmitting(true)
    try {
      const { error } = await signUp.verifications.sendEmailCode()

      if (error) {
        setErrorMsg(error.message ?? 'Could not resend verification code.')
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      }
    } catch (err: any) {
      setErrorMsg(err?.message ?? 'An unexpected error occurred. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGoogleSignUp = async () => {
    Alert.alert(
      'Coming Soon',
      'Google sign-in is coming soon. Stay tuned!',
      [{ text: 'OK' }]
    )
  }

  if (isLoaded && isSignedIn) {
    return (
      <SafeAreaView className='flex-1 bg-bg-primary items-center justify-center'>
        <ActivityIndicator size='large' />
      </SafeAreaView>
    )
  }

  if (isVerifying) {
    return (
      <SafeAreaView className='flex-1 bg-[#F7FAF9]'>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className='flex-1'
        >
          <View className='flex-1 px-xl pt-xl'>
            {/* Back */}
            <Pressable
              onPress={() => setIsVerifying(false)}
              disabled={isSubmitting}
              className='h-11 w-11 items-center justify-center rounded-2xl border border-[#D8E2DF] bg-white'
              style={{ opacity: isSubmitting ? 0.5 : 1 }}
            >
              <Ionicons
                name='chevron-back'
                size={20}
                color='#191C1D'
              />
            </Pressable>

            {/* Center Content */}
            <View className='flex-1 items-center justify-center'>
              <Text className='text-center font-heading text-hero text-text-primary'>
                Verify Code
              </Text>

              <Text className='mt-md text-center font-body text-body text-text-secondary'>
                Enter the six-digit code sent to
              </Text>

              <Text className='mt-xs text-center font-body-semibold text-text-primary'>
                {emailAddress}
              </Text>

              {/* OTP Boxes */}
              <Pressable
                onPress={() => otpInputRef.current?.focus()}
                className='mt-2xl flex-row justify-center gap-sm'
              >
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <View
                    key={index}
                    className='h-16 w-12 items-center justify-center rounded-2xl border border-[#D8E2DF] bg-white'
                  >
                    <Text className='font-body-semibold text-body text-text-primary'>
                      {code[index] ?? ''}
                    </Text>
                  </View>
                ))}
              </Pressable>

              {/* Hidden Input */}
              <TextInput
                ref={otpInputRef}
                value={code}
                onChangeText={(text) =>
                  setCode(text.replace(/[^0-9]/g, '').slice(0, 6))
                }
                keyboardType='number-pad'
                maxLength={6}
                className='absolute h-0 w-0 opacity-0'
                autoFocus
                editable={!isSubmitting}
              />

              {errorMsg ? (
                <Text className='mt-lg text-center font-body text-sm text-red-500'>
                  {errorMsg}
                </Text>
              ) : null}

              {/* Resend */}
              <View className='mt-xl items-center'>
                <Text className='font-body text-link text-text-secondary'>
                  Didn&apos;t receive the code?
                </Text>

                <Pressable
                  onPress={handleResendCode}
                  disabled={isSubmitting}
                  style={{ opacity: isSubmitting ? 0.5 : 1 }}
                >
                  <Text className='mt-xs font-body-semibold text-link text-text-link'>
                    {isSubmitting ? 'Sending…' : 'Resend code'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Bottom Button */}
            <View className='pb-xl'>
              <Pressable
                onPress={handleVerify}
                disabled={isSubmitting}
                className='rounded-2xl bg-cta-bg py-md items-center shadow-soft'
                style={{ opacity: isSubmitting ? 0.6 : 1 }}
              >
                <Text className='font-heading text-cta-label text-text-cta'>
                  {isSubmitting ? 'Verifying…' : 'Verify'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView className='flex-1 bg-[#F7FAF9]'>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className='flex-1'
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          className='flex-1 px-xl pt-xl'
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {/* Header with Back Navigation */}
          <View className='flex-row items-center'>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              className='h-10 w-10 items-center justify-center rounded-2xl border border-[#D8E2DF] bg-white mr-sm active:opacity-70'
              accessibilityLabel='Go back'
            >
              <Ionicons name='arrow-back' size={20} color='#191C1D' />
            </Pressable>
            <Image
              source={AuthLogo}
              className='h-10 w-10'
              resizeMode='contain'
            />
            <Text className='ml-sm font-body-semibold text-sm tracking-[1.5px] text-text-secondary'>
              PROJECT VARNA
            </Text>
          </View>

          <View className='mt-xl mb-xl'>
            <Text className='font-heading text-hero text-text-primary'>
              Create your account
            </Text>
            <Text className='mt-sm max-w-[320px] font-body text-body text-text-secondary'>
              Keep your scan history private and close at hand.
            </Text>
          </View>

          {/* Google */}
          <Pressable
            onPress={handleGoogleSignUp}
            disabled={isSubmitting}
            className='flex-row items-center justify-center rounded-2xl border border-[#D8E2DF] bg-white px-lg py-md mb-xl'
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            <Ionicons
              name='logo-google'
              size={18}
              color='#191C1D'
            />
            <Text className='ml-3 font-body text-body text-text-primary'>
              Continue with Google <Text className='text-xs text-text-secondary'>(Coming Soon)</Text>
            </Text>
          </Pressable>

          {/* Divider */}
          <View className='flex-row items-center mb-xl'>
            <View className='flex-1 h-px bg-[#D8E2DF]' />
            <Text className='mx-md font-body text-text-secondary'>or</Text>
            <View className='flex-1 h-px bg-[#D8E2DF]' />
          </View>

          {/* Full Name */}
          <Text className='font-body-semibold text-text-primary mb-sm'>
            Full Name
          </Text>

          <View className='rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-md'>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder='Enter your full name'
              placeholderTextColor='#8A989D'
              autoCapitalize='words'
              editable={!isSubmitting}
              className='h-10 font-body text-body text-text-primary'
            />
          </View>

          {/* Email */}
          <Text className='font-body-semibold text-text-primary mb-sm'>
            Email
          </Text>

          <View className='rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-md'>
            <TextInput
              value={emailAddress}
              onChangeText={setEmailAddress}
              placeholder='Enter your email'
              placeholderTextColor='#8A989D'
              autoCapitalize='none'
              keyboardType='email-address'
              editable={!isSubmitting}
              className='h-10 font-body text-body text-text-primary'
            />
          </View>

          {/* Username (Optional) */}
          <View className='flex-row items-center justify-between mb-sm'>
            <Text className='font-body-semibold text-text-primary'>
              Username
            </Text>
            <Text className='font-body text-xs text-text-secondary'>
              Optional (auto-generated if empty)
            </Text>
          </View>

          <View className='rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-md'>
            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder='e.g. johndoe'
              placeholderTextColor='#8A989D'
              autoCapitalize='none'
              autoCorrect={false}
              editable={!isSubmitting}
              className='h-10 font-body text-body text-text-primary'
            />
          </View>

          {/* Password with Eye Toggle */}
          <Text className='font-body-semibold text-text-primary mb-sm'>
            Password
          </Text>

          <View className='flex-row items-center rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-md'>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder='Create a password (min 8 chars)'
              placeholderTextColor='#8A989D'
              secureTextEntry={!showPassword}
              editable={!isSubmitting}
              className='h-10 flex-1 font-body text-body text-text-primary'
            />
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color='#728085'
              />
            </Pressable>
          </View>

          {/* Confirm Password with Eye Toggle */}
          <Text className='font-body-semibold text-text-primary mb-sm'>
            Confirm Password
          </Text>

          <View className='flex-row items-center rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-md'>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder='Re-enter your password'
              placeholderTextColor='#8A989D'
              secureTextEntry={!showConfirmPassword}
              editable={!isSubmitting}
              className='h-10 flex-1 font-body text-body text-text-primary'
            />
            <Pressable
              onPress={() => setShowConfirmPassword((prev) => !prev)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color='#728085'
              />
            </Pressable>
          </View>

          {errorMsg ? (
            <Text className='font-body text-sm text-red-500 mb-md'>
              {errorMsg}
            </Text>
          ) : null}

          {/* Create Account */}
          <Pressable
            onPress={handleSignUp}
            disabled={isSubmitting || fetchStatus === 'fetching' || !signUp}
            className='rounded-2xl bg-cta-bg py-md items-center shadow-soft mt-sm active:opacity-80'
            style={{ opacity: isSubmitting || fetchStatus === 'fetching' || !signUp ? 0.6 : 1 }}
          >
            <Text className='font-heading text-cta-label text-text-cta'>
              {isSubmitting ? 'Creating account…' : 'Create account'}
            </Text>
          </Pressable>

          {/* Required for Clerk web */}
          <View nativeID='clerk-captcha' />

          {/* Bottom Link */}
          <View className='flex-row justify-center mt-xl pb-lg'>
            <Text className='font-body text-link text-text-secondary'>
              Already have an account?{' '}
            </Text>

            <Link href='/(auth)/login'>
              <Text className='font-body-semibold text-link text-text-link'>
                Log in
              </Text>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
