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

import { deleteAllPhotos, deleteAllScans, listReminders, listScans, type ScanRecord } from '@/src/storage'
import { cancelAllReminders } from '@/src/notifications/notificationService'
import { useSession } from '@/src/context/SessionContext'
import { useAuth, useUser } from '@clerk/expo'
import { Ionicons } from '@expo/vector-icons'
import { Directory, File, Paths } from 'expo-file-system'
import * as Linking from 'expo-linking'
import {
  ANDROID_DOWNLOAD_INITIAL_URI,
  buildExportFileName,
  buildScanExportPayload,
  formatExportFileName,
  formatExportLocationLabel,
  isPickerCancelledError,
  isProtectedAndroidFolderError,
} from '@/src/utils/dataExport'
import { HelpModal, PersonalInfoModal, PrivacyModal } from '@/components/profile'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useState } from 'react'
import {
  Alert,
  Platform,
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const GITHUB_REPO_URL = 'https://github.com/project-varna'

export default function ProfileScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const db = useSQLiteContext()
  const { isSignedIn: isAuthSignedIn, userId, signOut } = useAuth()
  const { isSignedIn: isUserSignedIn, user } = useUser()
  const { session, activeOwnerId, isSignedIn: isSessionSignedIn, signOutSession } = useSession()

  const [activeModal, setActiveModal] = useState<
    'none' | 'personal' | 'privacy' | 'help'
  >('none')
  const [isExporting, setIsExporting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [activeRemindersCount, setActiveRemindersCount] = useState<number>(0)

  const isSignedIn = isSessionSignedIn || Boolean(isAuthSignedIn || isUserSignedIn)
  const ownerId = activeOwnerId || userId || user?.id || ''

  useFocusEffect(
    useCallback(() => {
      let isMounted = true
      listReminders(db, { ownerId, includePaused: false })
        .then((records) => {
          if (isMounted) setActiveRemindersCount(records.length)
        })
        .catch(() => {})
      return () => {
        isMounted = false
      }
    }, [db, ownerId]),
  )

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

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOutSession()
            if (signOut) {
              await signOut()
            }
          } catch (err) {
            console.error('[Profile] Sign out failed:', err)
          }
          router.replace('/(tabs)')
        },
      },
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

  const exportViaFileShare = async (jsonString: string, fileName: string) => {
    const file = new File(Paths.cache, fileName)
    try {
      file.create({ overwrite: true })
      file.write(jsonString)

      await Share.share({
        url: file.uri,
        message: 'Project Varna Skin Health Export (JSON)',
        title: 'Project Varna — Export Data',
      })
    } finally {
      try {
        if (file.exists) {
          file.delete()
        }
      } catch {}
    }
  }

  const handleExportData = async () => {
    try {
      setIsExporting(true)
      const scans: ScanRecord[] = await listScans(db, { ownerId })
      const fileName = buildExportFileName()
      const payload = buildScanExportPayload({
        ownerId,
        scans,
      })
      const jsonString = JSON.stringify(payload, null, 2)

      if (Platform.OS === 'android') {
        let directory: Directory | null = null
        try {
          const picked = await Directory.pickDirectoryAsync(ANDROID_DOWNLOAD_INITIAL_URI)
          if (picked?.uri) {
            directory = new Directory(picked.uri)
          }
        } catch (pickErr) {
          if (isPickerCancelledError(pickErr)) {
            return
          }
          console.warn('[Profile] Android directory picker fallback to Share Sheet:', pickErr)
        }

        if (directory) {
          try {
            const exportedFile = directory.createFile(fileName, 'application/json')
            exportedFile.write(jsonString)

            const destinationLabel = formatExportLocationLabel(directory.uri)
            const savedFileName = formatExportFileName(exportedFile.uri, fileName)

            Alert.alert(
              'Export Saved',
              `Your scan data was successfully saved to ${destinationLabel} as "${savedFileName}".`,
              [{ text: 'OK' }],
            )
            return
          } catch (writeErr) {
            console.warn('[Profile] Failed to save in selected Android directory:', writeErr)
            if (isProtectedAndroidFolderError(writeErr)) {
              Alert.alert(
                'Permission Restricted',
                'Android restricts saving directly into system root folders. Falling back to the share menu.',
              )
            }
          }
        }
      }

      await exportViaFileShare(jsonString, fileName)
    } catch (err) {
      console.error('[Profile] Export data failed:', err)
      Alert.alert('Export Failed', 'Unable to export your data. Please try again.')
    } finally {
      setIsExporting(false)
    }
  }

  const handleDeleteAllData = () => {
    Alert.alert(
      'Delete All Data?',
      'This will permanently delete all scan records, clinical assessments, photos, and follow-up reminders. This action CANNOT be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsDeleting(true)
              await cancelAllReminders(db, ownerId)
              await deleteAllScans(db, ownerId, () => deleteAllPhotos())
              setActiveModal('none')
              Alert.alert('Data Deleted', 'All scan history and photo records have been permanently wiped from this device.')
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
          paddingBottom: Math.max(insets.bottom + 100, 120),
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
            onPress={() => setActiveModal('privacy')}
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
              onPress={async () => {
                try {
                  await signOutSession()
                } catch {}
                router.replace('/onboarding')
              }}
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
        userId={userId || user?.id}
        username={user?.username}
        initialName={userFullName || ''}
        onSaveName={handleSaveName}
      />

      <PrivacyModal
        visible={activeModal === 'privacy'}
        onClose={() => setActiveModal('none')}
        isExporting={isExporting}
        isDeleting={isDeleting}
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
