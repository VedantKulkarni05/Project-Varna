import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export interface EmailVerificationStepProps {
  emailAddress: string
  code: string
  setCode: (code: string) => void
  isSubmitting: boolean
  errorMsg: string
  onVerify: () => void
  onResend: () => void
  onBack: () => void
  otpInputRef: React.RefObject<TextInput | null>
}

export function EmailVerificationStep({
  emailAddress,
  code,
  setCode,
  isSubmitting,
  errorMsg,
  onVerify,
  onResend,
  onBack,
  otpInputRef,
}: EmailVerificationStepProps) {
  return (
    <SafeAreaView className='flex-1 bg-[#F7FAF9]'>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className='flex-1'
      >
        <View className='flex-1 px-xl pt-xl'>
          {/* Back */}
          <Pressable
            onPress={onBack}
            disabled={isSubmitting}
            className='h-11 w-11 items-center justify-center rounded-2xl border border-[#D8E2DF] bg-white'
            style={{ opacity: isSubmitting ? 0.5 : 1 }}
          >
            <Ionicons name='chevron-back' size={20} color='#191C1D' />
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
              accessibilityLabel='Email verification code'
              keyboardType='number-pad'
              autoComplete='one-time-code'
              textContentType='oneTimeCode'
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
                onPress={onResend}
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
              onPress={onVerify}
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

