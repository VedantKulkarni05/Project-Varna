import { useAuth, useSignUp } from '@clerk/expo'
import { Link, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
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

export default function RegisterScreen() {
  const router = useRouter()
  const { isLoaded, isSignedIn } = useAuth()
  const { signUp, fetchStatus } = useSignUp()

  const [emailAddress, setEmailAddress] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const otpInputRef = useRef<TextInput>(null)

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace('/(tabs)')
    }
  }, [isLoaded, isSignedIn, router])

  const goToHome = () => {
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
      setErrorMsg('Please enter a password.')
      return
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await signUp.password({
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

      const { error: sendError } = await signUp.verifications.sendEmailCode()

      if (sendError) {
        if (isSessionExistsError(sendError)) {
          goToHome()
          return
        }
        setErrorMsg(sendError.message ?? 'Could not send verification code.')
        setIsSubmitting(false)
        return
      }

      setIsVerifying(true)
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
          goToHome()
          return
        }
        setErrorMsg(error.message ?? 'Invalid code.')
        setIsSubmitting(false)
        return
      }

      const { error: finalizeError } = await signUp.finalize()

      if (finalizeError) {
        if (isSessionExistsError(finalizeError)) {
          goToHome()
          return
        }
        setErrorMsg(finalizeError.message ?? 'Something went wrong.')
        setIsSubmitting(false)
        return
      }

      if (signUp.status !== 'complete') {
        setErrorMsg(
          'Your account requires additional verification before it can be completed.'
        )
        setIsSubmitting(false)
        return
      }

      goToHome()
    } catch (err: any) {
      if (isSessionExistsError(err)) {
        goToHome()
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
      <SafeAreaView className='flex-1 bg-bg-primary'>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className='flex-1'
        >
          <View className='flex-1 px-xl pt-2xl'>
            {/* Back */}
            <Pressable
              onPress={() => setIsVerifying(false)}
              disabled={isSubmitting}
              className='h-10 w-10 items-center justify-center rounded-full border border-border-tag'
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
              <Text className='text-center font-heading text-cta-label text-text-primary'>
                Verify Code
              </Text>

              <Text className='mt-md text-center font-body text-body text-text-secondary'>
                Please enter the verification code sent to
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
                    className='h-14 w-12 items-center justify-center rounded-2xl border border-border-tag bg-white'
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
                className='rounded-full bg-cta-bg py-md items-center shadow-soft'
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
    <SafeAreaView className='flex-1 bg-bg-primary'>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className='flex-1'
      >
        <View className='flex-1 px-xl pt-2xl'>
          {/* Logo */}
          <View className='items-center mt-lg mb-lg'>
            <Image
              source={AuthLogo}
              className='h-40 w-40'
            />
          </View>

          {/* Title */}
          <Text className='text-center font-heading text-cta-label text-text-primary mb-xl'>
            Create account
          </Text>

          {/* Google */}
          <Pressable
            onPress={handleGoogleSignUp}
            disabled={isSubmitting}
            className='flex-row items-center justify-center rounded-full border border-border-tag px-lg py-md mb-lg'
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            <Ionicons
              name='logo-google'
              size={18}
              color='#191C1D'
            />
            <Text className='ml-3 font-body text-body text-text-primary'>
              Continue with Google
            </Text>
          </Pressable>

          {/* Divider */}
          <View className='flex-row items-center mb-lg'>
            <View className='flex-1 h-px bg-border-tag' />
            <Text className='mx-md font-body text-text-secondary'>or</Text>
            <View className='flex-1 h-px bg-border-tag' />
          </View>

          {/* Email */}
          <Text className='font-body-semibold text-text-primary mb-sm'>
            Email
          </Text>

          <View className='rounded-full border border-border-tag px-lg py-md mb-lg'>
            <TextInput
              value={emailAddress}
              onChangeText={setEmailAddress}
              placeholder='Enter your email'
              placeholderTextColor='#3D494D'
              autoCapitalize='none'
              keyboardType='email-address'
              editable={!isSubmitting}
              className='font-body text-body text-text-primary'
            />
          </View>

          {/* Password */}
          <Text className='font-body-semibold text-text-primary mb-sm'>
            Password
          </Text>

          <View className='rounded-full border border-border-tag px-lg py-md mb-md'>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder='Create a password'
              placeholderTextColor='#3D494D'
              secureTextEntry
              editable={!isSubmitting}
              className='font-body text-body text-text-primary'
            />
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
            className='rounded-full bg-cta-bg py-md items-center shadow-soft mt-sm'
            style={{ opacity: isSubmitting || fetchStatus === 'fetching' || !signUp ? 0.6 : 1 }}
          >
            <Text className='font-heading text-cta-label text-text-cta'>
              {isSubmitting ? 'Creating account…' : 'Create account'}
            </Text>
          </Pressable>

          {/* Required for Clerk web */}
          <View nativeID='clerk-captcha' />

          {/* Bottom Link */}
          <View className='flex-row justify-center mt-xl'>
            <Text className='font-body text-link text-text-secondary'>
              Already have an account?{' '}
            </Text>

            <Link href='/(auth)/login'>
              <Text className='font-body-semibold text-link text-text-link'>
                Log in
              </Text>
            </Link>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
