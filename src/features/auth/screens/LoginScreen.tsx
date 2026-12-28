import { useSignIn } from '@clerk/expo'
import { Ionicons } from '@expo/vector-icons'
import { Link, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import AuthLogo from '@/assets/logo/InnerLogo-Main.png'
import { getAuthErrorMessage } from '@/src/auth/authHelpers'
import { finalizePasswordAttempt, needsSignInEmailCode, requireClerkSuccess } from '@/src/auth/passwordFlow'
import { useAuthSubmission } from '@/src/auth/useAuthSubmission'
import { EmailVerificationStep } from '@/src/features/auth/components/EmailVerificationStep'

export default function LoginScreen() {
  const router = useRouter()
  const { signIn, fetchStatus } = useSignIn()
  const { authDisabled, isSubmitting, submit } = useAuthSubmission(fetchStatus)
  const [emailAddress, setEmailAddress] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null)
  const [finalizingSessionId, setFinalizingSessionId] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const otpInputRef = useRef<TextInput>(null)

  const handleSignIn = () => submit(async () => {
    setErrorMsg('')

    // — Validate inputs before hitting Clerk —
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
    const retryFinalization = signIn.status === 'complete' && finalizingSessionId !== null &&
      signIn.createdSessionId === finalizingSessionId && signIn.identifier?.toLowerCase() === trimmedEmail
    if (!password && !retryFinalization) {
      setErrorMsg('Please enter your password.')
      return
    }

    try {
      if (!retryFinalization) {
        requireClerkSuccess(await signIn.password({ emailAddress: trimmedEmail, password }))
      }
      if (needsSignInEmailCode(signIn)) {
        requireClerkSuccess(await signIn.mfa.sendEmailCode())
        setCode('')
        setPassword('')
        setVerificationEmail(trimmedEmail)
      } else if (signIn.status === 'complete') {
        setFinalizingSessionId(signIn.createdSessionId)
        setPassword('')
        await finalizePasswordAttempt(signIn)
      } else if (signIn.status === 'needs_new_password') {
        setPassword('')
        router.replace('/(auth)/reset-password')
      } else {
        setErrorMsg('Your account requires a verification method this screen does not support.')
      }
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error, 'Could not sign in. Please try again.'))
    }
  })

  const handleEmailCode = (resend: boolean) => submit(async () => {
    if (resend && signIn.status === 'complete') return
    if (!resend && signIn.status !== 'complete' && !/^\d{6}$/.test(code)) {
      setErrorMsg('Please enter the full 6-digit code.')
      return
    }

    setErrorMsg('')
    try {
      if (resend) {
        requireClerkSuccess(await signIn.mfa.sendEmailCode())
        setCode('')
      } else {
        if (signIn.status !== 'complete') {
          requireClerkSuccess(await signIn.mfa.verifyEmailCode({ code }))
        }
        if (signIn.status === 'needs_new_password') {
          setCode('')
          router.replace('/(auth)/reset-password')
          return
        }
        await finalizePasswordAttempt(signIn)
      }
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error, 'Could not verify the code. Please try again.'))
    }
  })

  if (verificationEmail) {
    return (
      <EmailVerificationStep
        emailAddress={verificationEmail}
        code={code}
        setCode={setCode}
        isSubmitting={authDisabled}
        errorMsg={errorMsg}
        onVerify={() => { void handleEmailCode(false) }}
        onResend={() => { void handleEmailCode(true) }}
        onBack={() => { setCode(''); setErrorMsg(''); setVerificationEmail(null) }}
        otpInputRef={otpInputRef}
      />
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7FAF9]">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="flex-1 px-xl pt-xl">
          {/* Header with Back Navigation */}
          <View className="flex-row items-center">
            <Pressable
              disabled={authDisabled}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              className="h-10 w-10 items-center justify-center rounded-2xl border border-[#D8E2DF] bg-white mr-sm active:opacity-70"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={20} color="#191C1D" />
            </Pressable>
            <Image source={AuthLogo} className="h-10 w-10" resizeMode="contain" />
            <Text className="ml-sm font-body-semibold text-sm tracking-[1.5px] text-text-secondary">
              PROJECT VARNA
            </Text>
          </View>

          <View className="mt-xl mb-xl">
            <Text className="font-heading text-hero text-text-primary">
              Welcome back
            </Text>
            <Text className="mt-sm max-w-[320px] font-body text-body text-text-secondary">
              Continue your private skin health journey.
            </Text>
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
              placeholderTextColor="#8A989D"
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!isSubmitting}
              className="h-10 font-body text-body text-text-primary"
            />
          </View>

          {/* Password with Eye Toggle */}
          <Text className="font-body-semibold text-text-primary mb-sm">
            Password
          </Text>

          <View className="flex-row items-center rounded-2xl border border-[#D8E2DF] bg-white px-lg py-sm mb-md">
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor="#8A989D"
              secureTextEntry={!showPassword}
              editable={!isSubmitting}
              className="h-10 flex-1 font-body text-body text-text-primary"
            />
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#728085"
              />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={authDisabled}
            onPress={() => {
              setFinalizingSessionId(null)
              setPassword('')
              router.push('/(auth)/reset-password')
            }}
            className="mb-sm self-end p-xs disabled:opacity-50"
          >
            <Text className="font-body-semibold text-link text-text-link">Forgot password?</Text>
          </Pressable>

          {/* Error */}
          {errorMsg ? (
            <Text className="font-body text-sm text-red-500 mb-md">
              {errorMsg}
            </Text>
          ) : null}

          {/* Login Button */}
          <Pressable
            onPress={handleSignIn}
            disabled={authDisabled}
            className="rounded-2xl bg-cta-bg py-md items-center shadow-soft mt-sm active:opacity-80"
            style={{ opacity: authDisabled ? 0.6 : 1 }}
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

            <Link href="/(auth)/register" onPress={(event) => { if (authDisabled) event.preventDefault() }}>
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
