import { useSignUp } from '@clerk/expo'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { Link, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import {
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
import { EmailVerificationStep } from '@/src/features/auth/components/EmailVerificationStep'
import {
  generateFallbackUsername,
  getAuthErrorMessage,
} from '@/src/auth/authHelpers'
import { finalizePasswordAttempt, requireClerkSuccess } from '@/src/auth/passwordFlow'
import { useAuthSubmission } from '@/src/auth/useAuthSubmission'

export default function RegisterScreen() {
  const router = useRouter()
  const { signUp, fetchStatus } = useSignUp()
  const { authDisabled, isSubmitting, submit } = useAuthSubmission(fetchStatus)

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

  const otpInputRef = useRef<TextInput>(null)
  const identity = useRef<{ firstName: string; lastName: string; username: string } | null>(null)

  const handleSignUp = () => submit(async () => {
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

    try {
      const nameParts = trimmedName.split(/\s+/)
      const firstName = nameParts[0] || trimmedName
      const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : nameParts[0]
      const finalUsername =
        trimmedUsername || generateFallbackUsername(trimmedName, trimmedEmail)

      identity.current = { firstName, lastName, username: finalUsername }
      requireClerkSuccess(await signUp.password({
        emailAddress: trimmedEmail,
        password,
        ...identity.current,
        unsafeMetadata: { fullName: trimmedName, ...identity.current },
      }))

      if (signUp.status === 'complete') {
        await finalizePasswordAttempt(signUp)
      } else {
        requireClerkSuccess(await signUp.verifications.sendEmailCode())
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        setCode('')
        setIsVerifying(true)
      }
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error, 'Could not create your account. Please try again.'))
    }
  })

  const handleVerify = () => submit(async () => {
    setErrorMsg('')
    if (signUp.status !== 'complete' && signUp.verifications.emailAddress?.status !== 'verified' && !/^\d{6}$/.test(code)) {
      setErrorMsg('Please enter the full 6-digit code.')
      return
    }

    try {
      if (signUp.status !== 'complete' && signUp.verifications.emailAddress?.status !== 'verified') {
        requireClerkSuccess(await signUp.verifications.verifyEmailCode({ code }))
      }
      if (signUp.status === 'missing_requirements' && identity.current) {
        const missing = signUp.missingFields ?? []
        const details = identity.current
        const updates = {
          ...(missing.includes('first_name') && { firstName: details.firstName }),
          ...(missing.includes('last_name') && { lastName: details.lastName }),
          ...(missing.includes('username') && { username: details.username }),
        }
        if (Object.keys(updates).length) requireClerkSuccess(await signUp.update(updates))
      }

      await finalizePasswordAttempt(signUp)
    } catch (error) {
      setErrorMsg(getAuthErrorMessage(error, 'Could not finish verifying your account. Please try again.'))
    }
  })

  const handleResendCode = () => submit(async () => {
    if (signUp.status === 'complete') return

    setErrorMsg('')
    try {
      const { error } = await signUp.verifications.sendEmailCode()

      if (error) {
        setErrorMsg(error.message ?? 'Could not resend verification code.')
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      }
    } catch (err: unknown) {
      setErrorMsg(getAuthErrorMessage(err))
    }
  })

  if (isVerifying) {
    return (
      <EmailVerificationStep
        emailAddress={emailAddress.trim().toLowerCase()}
        code={code}
        setCode={setCode}
        isSubmitting={authDisabled}
        errorMsg={errorMsg}
        onVerify={handleVerify}
        onResend={handleResendCode}
        onBack={() => { setCode(''); setErrorMsg(''); setIsVerifying(false) }}
        otpInputRef={otpInputRef}
      />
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
              disabled={authDisabled}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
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
            disabled={authDisabled}
            className='rounded-2xl bg-cta-bg py-md items-center shadow-soft mt-sm active:opacity-80'
            style={{ opacity: authDisabled ? 0.6 : 1 }}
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

            <Link href='/(auth)/login' onPress={(event) => { if (authDisabled) event.preventDefault() }}>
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
