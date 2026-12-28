import { useSync, useSyncRefresh } from '@/src/sync/SyncProvider'
/**
 * Profile Screen — matches Profile.pdf design with working privacy & account controls.
 *
 * Sections:
 *   • Header & User identity card (signed-in user details vs. offline guest mode)
 *   • Navigation & Settings menu items:
 *       1. Personal Information (modal with user ID, email, account status)
 *       2. Find a Dermatologist (navigates to dermatologist locator & clinical guidance)
 *       3. Privacy & Security (Export all data, Delete all data with confirmation)
 *       4. Help & Support (medical disclaimer, screening guidance, FAQs)
 *       5. Checkout on GitHub (external link to project source repository)
 *   • Primary action: Sign Out (for registered users) or Sign In / Register (for guests)
 */

import { deleteOwnerScans, pendingCleanupCount, retryPrivacyCleanup, exportUserData, listReminders } from '@/src/storage'
import { ownerScreen, useSession } from '@/src/context/SessionContext'
import { useUser } from '@clerk/expo'
import { Ionicons } from '@expo/vector-icons'
import * as Linking from 'expo-linking'
import { HelpModal, PersonalInfoModal, PrivacyModal } from '@/src/features/profile/components'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useState } from 'react'
import {
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const GITHUB_REPO_URL = 'https://github.com/project-varna'

function ProfileScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()
  const sync = useSync()
  const { user: clerkUser } = useUser()
  const { session, activeOwnerId, isSignedIn: isSessionSignedIn, signOutSession, isCurrentOwner } = useSession()

  const [activeModal, setActiveModal] = useState<
    'none' | 'personal' | 'privacy' | 'help'
  >('none')
  const [isExporting, setIsExporting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [pendingCleanup, setPendingCleanup] = useState(0)
  const [activeRemindersCount, setActiveRemindersCount] = useState<number>(0)

  const isSignedIn = isSessionSignedIn
  const ownerId = activeOwnerId
  const user = clerkUser?.id === ownerId ? clerkUser : null

  const refreshCounts = useCallback(() => {
    void pendingCleanupCount(db, ownerId).then(count => {
      if (isCurrentOwner()) setPendingCleanup(count)
    }).catch(() => {})
    listReminders(db, { ownerId, includePaused: false })
      .then((records) => {
        if (isCurrentOwner()) setActiveRemindersCount(records.length)
      })
      .catch(() => {})
  }, [db, ownerId, isCurrentOwner])
  useFocusEffect(refreshCounts)
  useSyncRefresh(refreshCounts)

  const userFullName =
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    (user?.unsafeMetadata?.fullName as string | undefined) ||
    (user?.unsafeMetadata?.name as string | undefined) ||
    user?.firstName ||
    session?.fullName ||
    undefined

  const displayName = isSignedIn
    ? userFullName || session?.fullName || session?.username || session?.email?.split('@')[0] || user?.primaryEmailAddress?.emailAddress?.split('@')[0] || 'User'
    : 'Guest User'

  const displayEmail = isSignedIn
    ? session?.email ||
      user?.primaryEmailAddress?.emailAddress ||
      user?.emailAddresses?.[0]?.emailAddress ||
      'Signed in'
    : 'Offline Screening Mode'

  const memberSince = isSignedIn
    ? user?.createdAt
      ? new Date(user.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        })
      : 'Active Member'
    : 'Local device only'

  // ── Actions ─────────────────────────────────────────────────────────────────

  const finishSignOut = async () => {
    try {
      await signOutSession()
      router.replace('/onboarding')
    } catch {
      // The root lock screen keeps the retry available even if this route unmounts.
    }
  }

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => {
        if (isCurrentOwner()) void finishSignOut()
      } },
    ])
  }

  const handleOpenPersonalModal = () => {
    setActiveModal('personal')
  }

  const handleSaveName = async (newName: string) => {
    try {
      if (user) {
        const parts = newName.split(' ')
        const firstName = parts[0]
        const lastName = parts.slice(1).join(' ') || undefined

        try {
          await user.update({
            firstName,
            lastName,
            unsafeMetadata: {
              ...(user.unsafeMetadata || {}),
              fullName: newName,
              name: newName,
            },
          })
        } catch {
          await user.update({
            unsafeMetadata: {
              ...(user.unsafeMetadata || {}),
              fullName: newName,
              name: newName,
            },
          })
        }
      }
      Alert.alert('Success', 'Profile name updated successfully.')
    } catch (err) {
      console.error('[Profile] Failed to update name on Clerk:', err)
      Alert.alert('Update Failed', 'Could not update your profile name.')
      throw err
    }
  }

  const refreshCleanup = async () => {
    const pending = await pendingCleanupCount(db, ownerId)
    if (isCurrentOwner()) setPendingCleanup(pending)
  }

  const retryCleanup = async () => {
    if (!isCurrentOwner()) return
    try {
      setIsDeleting(true)
      await retryPrivacyCleanup(db, ownerId)
      await refreshCleanup()
    } catch {
      Alert.alert('Cleanup pending', 'Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleExportData = async () => {
    if (!isCurrentOwner()) return
    try {
      setIsExporting(true)
      const result = await exportUserData(db, ownerId, {
        isCurrent: isCurrentOwner,
        onProtectedFolder: () => Alert.alert(
          'Permission Restricted',
          'Android restricts saving directly into system root folders. Falling back to the share menu.',
        ),
      })
      if (result.status === 'saved' && isCurrentOwner()) {
        Alert.alert(
          'Export Saved',
          `Your scan data was successfully saved to ${result.destinationLabel} as "${result.fileName}".`,
          [{ text: 'OK' }],
        )
      }
    } catch (err) {
      console.error('[Profile] Export data failed:', err)
      Alert.alert('Export Failed', 'Unable to export your data. Please try again.')
    } finally {
      setIsExporting(false)
    }
  }

  const handleDeleteAllData = () => {
    Alert.alert(
      sync && ownerId ? 'Delete all data everywhere?' : 'Delete All Data?',
      sync && ownerId
        ? 'Erase all your Varna scans, photos, notes and reminders here, in the cloud and on all your other devices. Offline devices erase even newer scans when they reconnect. Sync will turn off. This cannot be undone.'
        : 'This will permanently delete all scan records, clinical assessments, photos, and follow-up reminders. This action CANNOT be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsDeleting(true)
              if (!isCurrentOwner()) return
              const result = sync && ownerId
                ? await sync.remove()
                : await deleteOwnerScans(db, ownerId, undefined, isCurrentOwner)
              if (!isCurrentOwner()) return
              setActiveRemindersCount(0)
              setPendingCleanup(result.pending)
              if (result.pending) {
                Alert.alert('Cleanup pending', 'Scan records were removed. Remaining files or reminders will be retried.', [
                  { text: 'Retry', onPress: () => { void retryCleanup() } },
                  { text: 'Later', style: 'cancel' },
                ])
              } else {
                Alert.alert('Data deleted on this device', sync && ownerId
                  ? 'Check cloud deletion status in Privacy & Security. Other devices clear their data when they reconnect.'
                  : 'Your scan history, saved photos, and reminders were removed.')
              }
            } catch (err) {
              console.error('[Profile] Delete all data failed:', err)
              Alert.alert('Error', 'Failed to delete some data. Please check your storage settings.')
            } finally {
              setIsDeleting(false)
            }
          },
        },
      ],
    )
  }

  const openGitHub = useCallback(async () => {
    try {
      const canOpen = await Linking.canOpenURL(GITHUB_REPO_URL)
      if (canOpen) {
        await Linking.openURL(GITHUB_REPO_URL)
      } else {
        Alert.alert('Source Code', `Visit our repository at:\n${GITHUB_REPO_URL}`)
      }
    } catch {
      Alert.alert('Source Code', `Visit our repository at:\n${GITHUB_REPO_URL}`)
    }
  }, [])

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          // CustomTabBar is absolutely positioned and does not reserve layout space.
          paddingBottom: Math.max(insets.bottom + 140, 160),
        }}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between py-3.5">
          <Text className="text-text-primary font-body-semibold text-title-md">Profile</Text>
        </View>

        {/* User Identity Card */}
        <View className="bg-surface border border-border rounded-card-2xl p-6 items-center mb-6">
          <View className="w-20 h-20 rounded-full bg-primary-light items-center justify-center mb-3">
            <Ionicons
              name={isSignedIn ? 'person' : 'person-outline'}
              size={36}
              color={isSignedIn ? '#00687B' : '#191C1D'}
            />
          </View>
          <Text className="text-text-primary font-body-semibold text-lg mb-1">{displayName}</Text>
          <Text className="text-text-muted font-body text-caption mb-1">
            {isSignedIn ? `Member since ${memberSince}` : 'Guest Screening Mode'}
          </Text>
          <Text className="text-text-link font-body text-xs mb-3">{displayEmail}</Text>

          {!isSignedIn && (
            <TouchableOpacity
              className="flex-row items-center gap-1.5 bg-primary-light border border-primary-border px-3.5 py-2 rounded-card-sm mt-1"
              onPress={() => router.push('/(auth)/login')}
              activeOpacity={0.8}
            >
              <Ionicons name="log-in-outline" size={16} color="#00687B" />
              <Text className="text-text-link font-body-semibold text-xs">Sign in / Create Account</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Navigation & Settings Menu */}
        <View className="bg-surface border border-border rounded-card-2xl overflow-hidden mb-6">
          <MenuItem
            icon="person-circle-outline"
            label="Personal Information"
            onPress={handleOpenPersonalModal}
          />
          <MenuItem
            icon="notifications-outline"
            label="My Reminders"
            badge={activeRemindersCount > 0 ? activeRemindersCount : undefined}
            onPress={() => router.push('/reminders')}
          />
          <MenuItem
            icon="medical-outline"
            label="Find a Dermatologist"
            onPress={() => router.push('/find-dermatologist')}
          />
          <MenuItem
            icon="shield-checkmark-outline"
            label="Privacy & Security"
            onPress={() => { setActiveModal('privacy'); void refreshCleanup().catch(() => {}) }}
          />
          <MenuItem
            icon="help-circle-outline"
            label="Help & Support"
            onPress={() => setActiveModal('help')}
          />
          <MenuItem
            icon="logo-github"
            label="Checkout on Github"
            onPress={openGitHub}
          />
        </View>

        {/* Primary Action Button */}
        <View className="mb-8">
          {isSignedIn ? (
            <TouchableOpacity
              className="flex-row items-center justify-center gap-2 border border-danger-border bg-danger-bg py-3.5 rounded-card-xl"
              onPress={handleSignOut}
              activeOpacity={0.85}
            >
              <Ionicons name="log-out-outline" size={18} color="#C62828" />
              <Text className="text-danger font-body-semibold text-sm">Sign Out</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              className="flex-row items-center justify-center gap-2 border border-border-subtle bg-surface-alt py-3.5 rounded-card-xl"
              onPress={() => { if (isCurrentOwner()) void finishSignOut() }}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-back-outline" size={18} color="#191C1D" />
              <Text className="text-text-primary font-body-semibold text-sm">Return to Welcome</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* ── Modals ── */}
      <PersonalInfoModal
        visible={activeModal === 'personal'}
        onClose={() => setActiveModal('none')}
        isSignedIn={isSignedIn}
        displayName={displayName}
        displayEmail={displayEmail}
        userId={ownerId || undefined}
        username={user?.username}
        initialName={userFullName || ''}
        onSaveName={handleSaveName}
      />

      <PrivacyModal
        visible={activeModal === 'privacy'}
        onClose={() => setActiveModal('none')}
        isExporting={isExporting}
        isDeleting={isDeleting}
        pendingCleanup={pendingCleanup}
        onRetryCleanup={() => { void retryCleanup() }}
        onExportData={handleExportData}
        onDeleteAllData={handleDeleteAllData}
      />

      <HelpModal
        visible={activeModal === 'help'}
        onClose={() => setActiveModal('none')}
      />
    </View>
  )
}

function MenuItem({
  icon,
  label,
  onPress,
  badge,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  badge?: string | number
}) {
  return (
    <TouchableOpacity
      className="flex-row items-center py-4 px-4.5 border-b border-surface-alt"
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View className="w-9 h-9 rounded-full bg-surface-alt items-center justify-center mr-3.5">
        <Ionicons name={icon} size={20} color="#00687B" />
      </View>
      <Text className="flex-1 text-text-primary font-body-semibold text-sm">{label}</Text>
      {badge != null && (
        <View className="bg-primary-light px-2 py-0.5 rounded-card-sm mr-2">
          <Text className="text-text-link text-xs font-body-semibold">{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={18} color="#9BA8AD" />
    </TouchableOpacity>
  )
}

export default ownerScreen(ProfileScreen)
