import { useSignIn } from '@clerk/expo'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { EmailVerificationStep } from '@/src/features/auth/components/EmailVerificationStep'
import { getAuthErrorMessage } from '@/src/auth/authHelpers'
import {
  beginPasswordReset, completePasswordReset, requireClerkSuccess, verifyPasswordResetCode,
} from '@/src/auth/passwordFlow'
import { useAuthSubmission } from '@/src/auth/useAuthSubmission'

const inputClass = 'rounded-2xl border border-[#D8E2DF] bg-white px-lg py-md font-body text-body text-text-primary'

export default function ResetPasswordScreen() {
  const router = useRouter()
  const { signIn, fetchStatus } = useSignIn()
  const { authDisabled, isSubmitting, submit } = useAuthSubmission(fetchStatus)
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const codeInput = useRef<TextInput>(null)

  const requestCode = () => submit(async () => {
    const address = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError('Enter a valid email address.')
      return
    }

    setError('')
    try {
      await beginPasswordReset(signIn, address)
      setEmail(address)
      setCode('')
      setStep('code')
    } catch {
      setError('Could not send a reset code. Check your email address and connection, then try again.')
    }
  })

  const handleCode = (resend: boolean) => submit(async () => {
    if (!resend && !/^\d{6}$/.test(code)) {
      setError('Enter the full six-digit code.')
      return
    }

    setError('')
    try {
      if (resend) {
        requireClerkSuccess(await signIn.resetPasswordEmailCode.sendCode())
      } else {
        await verifyPasswordResetCode(signIn, code)
        setStep('password')
      }
      setCode('')
    } catch (cause) {
      setError(getAuthErrorMessage(cause, 'Could not verify the code. Request a new one and try again.'))
    }
  })

  const savePassword = () => submit(async () => {
    if (signIn.status !== 'complete') {
      if (password.length < 8) {
        setError('Use at least eight characters.')
        return
      }
      if (password !== confirmation) {
        setError('Passwords do not match.')
        return
      }
    }

    setError('')
    try {
      await completePasswordReset(signIn, password)
      setPassword('')
      setConfirmation('')
    } catch (cause) {
      setError(getAuthErrorMessage(cause, 'Could not finish resetting your password. Please try again.'))
    }
  })

  const startOver = () => {
    setCode('')
    setPassword('')
    setConfirmation('')
    setError('')
    setStep('email')
  }

  if (step === 'code') {
    return (
      <EmailVerificationStep
        emailAddress={email}
        code={code}
        setCode={setCode}
        isSubmitting={authDisabled}
        errorMsg={error}
        onVerify={() => { void handleCode(false) }}
        onResend={() => { void handleCode(true) }}
        onBack={startOver}
        otpInputRef={codeInput}
      />
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7FAF9]">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView className="px-xl" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-md py-xl">
          <Text accessibilityRole="header" className="font-heading text-hero text-text-primary">
            {step === 'email' ? 'Reset password' : 'Choose a new password'}
          </Text>
          {step === 'email' ? (
            <TextInput
              accessibilityLabel="Account email"
              placeholder="Account email"
              placeholderTextColor="#8A989D"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              editable={!authDisabled}
              value={email}
              onChangeText={setEmail}
              className={inputClass}
            />
          ) : (
            <>
              <TextInput
                accessibilityLabel="New password"
                placeholder="New password"
                placeholderTextColor="#8A989D"
                autoComplete="new-password"
                secureTextEntry
                editable={!authDisabled}
                value={password}
                onChangeText={setPassword}
                className={inputClass}
              />
              <TextInput
                accessibilityLabel="Confirm new password"
                placeholder="Confirm new password"
                placeholderTextColor="#8A989D"
                autoComplete="new-password"
                secureTextEntry
                editable={!authDisabled}
                value={confirmation}
                onChangeText={setConfirmation}
                className={inputClass}
              />
            </>
          )}
          {error ? <Text accessibilityLiveRegion="polite" className="font-body text-sm text-red-600">{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: isSubmitting, disabled: authDisabled }}
            disabled={authDisabled}
            onPress={step === 'email' ? requestCode : savePassword}
            className="items-center rounded-2xl bg-cta-bg py-md disabled:opacity-50"
          >
            <Text className="font-heading text-cta-label text-text-cta">
              {step === 'email' ? 'Send reset code' : 'Save new password'}
            </Text>
          </Pressable>
          {step === 'password' && error ? (
            <Pressable
              accessibilityRole="button"
              disabled={authDisabled}
              onPress={startOver}
              className="items-center p-sm disabled:opacity-50"
            >
              <Text className="font-body-semibold text-text-link">Request another code</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={authDisabled}
            onPress={() => {
              startOver()
              router.dismissTo('/(auth)/login')
            }}
            className="items-center p-sm disabled:opacity-50"
          >
            <Text className="font-body-semibold text-text-link">Back to login</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
