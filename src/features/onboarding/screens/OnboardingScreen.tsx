import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { Redirect, useRouter } from 'expo-router'
import React, { useRef, useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSession } from '@/src/context/SessionContext'
import { getStartupRoute } from '@/src/auth/sessionPolicy'

// Mirrors colors['text-cta'] in tailwind.config.js — Ionicons color prop
// can't read Tailwind className, so this stays a plain constant.
const CTA_WHITE = '#FFFFFF'

const COPY = {
  heading: 'Beyond the\nsurface.',
  subtitle:
    'Privacy-preserving skin lesion screening powered by on-device artificial intelligence.',
  disclaimer: "By continuing, you agree to Varna's Terms of Service."
}

type FeatureTagProps = {
  label: string
  icon?: string
  strong?: boolean
  positionClassName: string
  rotateDeg: string
}

const FeatureTag = ({
  label,
  icon,
  strong,
  positionClassName,
  rotateDeg
}: FeatureTagProps) => (
  <View
    className={`absolute flex-row items-center gap-sm rounded-full border-[4px] border-dashed border-border-tag px-[22px] py-[14px] shadow-soft ${
      strong ? 'bg-tag-glass-strong' : 'bg-tag-glass'
    } ${positionClassName}`}
    style={{ transform: [{ rotate: rotateDeg }] }}
  >
    {icon && <Text className='text-tag leading-none'>{icon}</Text>}
    <Text className='font-heading text-tag text-text-primary' numberOfLines={1}>
      {label}
    </Text>
  </View>
)

const FEATURE_TAGS: FeatureTagProps[] = [
  {
    label: 'Mole Tracker',
    positionClassName: 'top-[8%] left-[8%]',
    rotateDeg: '-6deg'
  },
  {
    label: 'Lesion Color',
    positionClassName: 'top-[18%] right-0',
    rotateDeg: '4deg'
  },
  {
    label: 'History Log',
    strong: true,
    positionClassName: 'top-[44%] self-center',
    rotateDeg: '-2deg'
  },
  {
    label: 'Quick AI Scan',
    positionClassName: 'bottom-[8%] left-0',
    rotateDeg: '3deg'
  },
  {
    label: 'Derm Finder',
    positionClassName: 'bottom-0 right-[4%]',
    rotateDeg: '-4deg'
  }
]

type OnboardingProps = {
  onGetStarted?: () => void
  onExistingAccount?: () => void
  onGuestMode?: () => void
  accountActionsDisabled: boolean
  guestActionDisabled: boolean
  guestError: string
}

const Onboarding = ({
  onGetStarted, onExistingAccount, onGuestMode, accountActionsDisabled, guestActionDisabled, guestError,
}: OnboardingProps) => {
  const handleGetStarted = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)
    onGetStarted?.()
  }

  const handleExistingAccount = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    onExistingAccount?.()
  }

  const handleGuestMode = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    onGuestMode?.()
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} className='flex-1 bg-bg-primary'>
      <View className='w-full max-w-[448px] flex-1 self-center px-xl'>
        {/* Logo */}
        <View className='items-center pt-2xl pb-lg'>
          <Image
            source={require('../../../../assets/logo/Icon.png')}
            style={{ width: 30, height: 30 }}
            resizeMode='contain'
          />
        </View>

        {/* Heading */}
        <Text className='text-center font-heading text-hero text-text-primary'>
          {COPY.heading}
        </Text>

        {/* Subtitle */}
        <Text className='text-center font-body text-body text-text-secondary pt-md'>
          {COPY.subtitle}
        </Text>

        {/* Feature Tags */}
        <View className='relative w-full h-[230px] my-2xl'>
          {/* Glow behind cluster */}
          <View className='absolute left-1/2 top-1/2 h-[90%] w-[75%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-glow-tag' />

          {FEATURE_TAGS.map(tag => (
            <FeatureTag key={tag.label} {...tag} />
          ))}
        </View>

        {/* Bottom Actions */}
        <View className='mt-auto pb-lg'>
          <View className='rounded-[28px] border border-[#D8E2DF] bg-[#F7FAF9] p-sm'>
          <Pressable
            accessibilityRole='button'
            accessibilityLabel='Get started'
            testID='onboarding-get-started-button'
            disabled={accountActionsDisabled}
            onPress={handleGetStarted}
            className='flex-row items-center justify-center gap-[12px] rounded-[20px] bg-cta-bg px-xl py-[18px] shadow-deep active:opacity-80 disabled:opacity-50'
          >
            <Text className='font-heading text-cta-label text-text-cta'>
              Get Started
            </Text>
            <Ionicons name='arrow-forward' size={16} color={CTA_WHITE} />
          </Pressable>

          <Pressable
            accessibilityRole='button'
            accessibilityLabel='I already have an account'
            testID='onboarding-existing-account-button'
            disabled={accountActionsDisabled}
            onPress={handleExistingAccount}
            className='mt-sm flex-row items-center justify-center rounded-[18px] border border-[#D8E2DF] bg-white px-lg py-md active:opacity-70 disabled:opacity-50'
          >
            <Text className='font-body-semibold text-link text-text-primary'>
              I already have an account
            </Text>
            <Ionicons name='arrow-forward' size={16} color='#00687B' style={{ marginLeft: 8 }} />
          </Pressable>

          <Pressable
            accessibilityRole='button'
            accessibilityLabel='Continue as Guest'
            testID='onboarding-guest-button'
            disabled={guestActionDisabled}
            onPress={handleGuestMode}
            className='mt-xs flex-row items-center justify-center px-lg py-sm active:opacity-70'
          >
            <Ionicons name='eye-outline' size={16} color='#3D494D' style={{ marginRight: 6 }} />
            <Text className='font-body text-link text-text-secondary'>
              Continue as guest
            </Text>
            <Text className='ml-xs font-body text-disclaimer text-text-disclaimer'>
              (Preview)
            </Text>
          </Pressable>
          {guestError ? <Text accessibilityLiveRegion='polite' className='text-center text-sm text-red-600'>{guestError}</Text> : null}
          </View>

          <Text className='mt-lg text-center font-body text-disclaimer text-text-disclaimer'>
            {COPY.disclaimer}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  )
}

const OnboardingScreen = () => {
  const router = useRouter()
  const session = useSession()
  const guestEntry = useRef(false)
  const [isEnteringGuest, setIsEnteringGuest] = useState(false)
  const [guestRequested, setGuestRequested] = useState(false)
  const [guestError, setGuestError] = useState('')

  const handleGuest = async () => {
    if (guestEntry.current) return
    guestEntry.current = true
    setIsEnteringGuest(true)
    setGuestError('')
    try {
      await session.setGuestSession()
      setGuestRequested(true)
    } catch {
      setGuestError('Guest mode could not start. Please try again.')
    } finally {
      guestEntry.current = false
      setIsEnteringGuest(false)
    }
  }

  const destination = getStartupRoute({ ...session, showWelcomeWhileLoading: true })
  if (guestRequested && session.isGuest) return <Redirect href="/(tabs)" />
  if (!isEnteringGuest && destination !== '/onboarding' && destination) return <Redirect href={destination} />

  return (
    <Onboarding
      onGetStarted={() => router.push('/(auth)/register')}
      onExistingAccount={() => router.push('/(auth)/login')}
      onGuestMode={handleGuest}
      accountActionsDisabled={!session.isClerkLoaded || isEnteringGuest}
      guestActionDisabled={isEnteringGuest}
      guestError={guestError}
    />
  )
}

export default OnboardingScreen
