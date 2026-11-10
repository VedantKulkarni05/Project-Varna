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
import * as FileSystem from 'expo-file-system/legacy'
import * as Linking from 'expo-linking'
import { profileStyles as styles } from '@/styles/profile.styles'
import { useFocusEffect, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  Share,
  Text,
  TextInput,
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
  const [isEditingName, setIsEditingName] = useState(false)
  const [nameInput, setNameInput] = useState('')
  const [isSavingName, setIsSavingName] = useState(false)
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

  const memberSince = isSignedIn && (user?.createdAt || session?.lastSyncAt)
    ? new Date(user?.createdAt || session?.lastSyncAt || Date.now()).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : 'Guest Mode'

  const handleOpenPersonalModal = useCallback(() => {
    setNameInput(userFullName || '')
    setIsEditingName(false)
    setActiveModal('personal')
  }, [userFullName])

  const handleSaveName = useCallback(async () => {
    const trimmed = nameInput.trim()
    if (!trimmed) {
      Alert.alert('Invalid Name', 'Please enter your name.')
      return
    }
    setIsSavingName(true)
    try {
      const parts = trimmed.split(/\s+/)
      const firstName = parts[0] || ''
      const lastName = parts.slice(1).join(' ') || ''

      let updated = false
      if (user?.update) {
        try {
          await user.update({
            firstName: firstName || undefined,
            lastName: lastName || undefined,
            unsafeMetadata: {
              ...(user.unsafeMetadata || {}),
              fullName: trimmed,
            },
          })
          updated = true
        } catch {
          // If first/last name attribute is disabled in Clerk dashboard, fall through to updateMetadata
        }
      }

      if (!updated && user?.updateMetadata) {
        await user.updateMetadata({
          unsafeMetadata: {
            ...(user.unsafeMetadata || {}),
            fullName: trimmed,
          },
        })
      }

      setIsEditingName(false)
      Alert.alert('Profile Updated', 'Your name has been updated.')
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message ?? 'Could not update name. Please try again.')
    } finally {
      setIsSavingName(false)
    }
  }, [nameInput, user])

  // ── Actions ─────────────────────────────────────────────────────────────────

  const handleSignOut = useCallback(() => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out? Your offline guest history will remain safe on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOutSession()
              await signOut()
            } catch (err) {
              console.warn('[Profile] Remote sign out failed (offline):', err)
            } finally {
              router.replace('/onboarding')
            }
          },
        },
      ],
    )
  }, [signOutSession, signOut, router])

  const handleExportData = useCallback(async () => {
    try {
      setIsExporting(true)

      const userScans = await listScans(db, { ownerId })
      const guestScans = ownerId ? await listScans(db, { ownerId: '' }) : []
      const scanMap = new Map<string, ScanRecord>()
      for (const s of [...userScans, ...guestScans]) {
        scanMap.set(s.id, s)
      }
      const scans = Array.from(scanMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )

      const exportPayload = {
        exportedAt: new Date().toISOString(),
        ownerId: ownerId || 'guest',
        totalScans: scans.length,
        version: '1.0.0',
        scans: scans.map((s) => {
          let parsedProbabilities: unknown = s.allProbabilities
          try {
            parsedProbabilities = JSON.parse(s.allProbabilities)
          } catch {}
          return {
            id: s.id,
            createdAt: s.createdAt,
            riskLevel: s.riskLevel,
            topClass: s.topClass,
            malignantProbability: s.malignantProbability,
            probabilities: parsedProbabilities,
            bodySite: s.bodySite,
            symptomNotes: s.symptomNotes,
            imagePath: s.imagePath,
            thumbnailPath: s.thumbnailPath,
          }
        }),
      }

      const jsonString = JSON.stringify(exportPayload, null, 2)
      const baseName = `varna_export_${Date.now()}`

      if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
        // Dismiss modal first so Android directory picker and alert modals render without window collisions
        setActiveModal('none')

        let directoryUri: string | null = null
        try {
          const downloadUri =
            FileSystem.StorageAccessFramework.getUriForDirectoryInRoot('Download')
          const permissions =
            await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(
              downloadUri,
            )
          if (permissions.granted && permissions.directoryUri) {
            directoryUri = permissions.directoryUri
          }
        } catch (safErr) {
          console.warn('[Profile] StorageAccessFramework directory picker error:', safErr)
        }

        if (!directoryUri) {
          Alert.alert(
            'Export Cancelled',
            'No destination folder was selected. Your scan data was not exported.',
            [{ text: 'OK' }],
          )
          return
        }

        const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
          directoryUri,
          baseName,
          'application/json',
        )

        await FileSystem.StorageAccessFramework.writeAsStringAsync(
          fileUri,
          jsonString,
          { encoding: FileSystem.EncodingType.UTF8 },
        )

        Alert.alert(
          'Export Successful',
          `Exported ${scans.length} scan record${scans.length === 1 ? '' : 's'} as JSON to your Downloads folder:\n\n${baseName}.json\n\nYou can access this file from your device Downloads folder or Files app.`,
          [{ text: 'OK' }],
        )
      } else {
        const fileName = `${baseName}.json`
        const destinationUri = `${FileSystem.documentDirectory}${fileName}`
        await FileSystem.writeAsStringAsync(destinationUri, jsonString, {
          encoding: FileSystem.EncodingType.UTF8,
        })

        try {
          await Share.share({
            title: 'Project Varna Data Export',
            url: destinationUri,
            message: `Project Varna screening records export (${scans.length} scans).`,
          })
        } catch {
          Alert.alert(
            'Export Saved',
            `Exported ${scans.length} scan record${scans.length === 1 ? '' : 's'} to local storage:\n\n${fileName}`,
            [{ text: 'OK' }],
          )
        }
      }
    } catch (err) {
      console.warn('[Profile] Export data failed:', err)
      Alert.alert('Export Failed', 'Unable to export scan data. Please try again.')
    } finally {
      setIsExporting(false)
    }
  }, [db, ownerId])

  const handleDeleteAllData = useCallback(() => {
    // Dismiss modal first so Android confirmation alerts render cleanly without window collisions
    setActiveModal('none')
    Alert.alert(
      'Delete All My Data?',
      'This will permanently delete all your scan records, notes, and local photo files from this device.\n\nThis action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => setActiveModal('privacy'),
        },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsDeleting(true)

              // Gather all possible owner identities on this device (signed-in user ID, active session ID, and guest '')
              const targetOwnerIds = new Set<string>()
              if (ownerId) targetOwnerIds.add(ownerId)
              if (activeOwnerId) targetOwnerIds.add(activeOwnerId)
              if (userId) targetOwnerIds.add(userId)
              targetOwnerIds.add('') // Always clear guest data as well to prevent auto-merge reappearance

              for (const id of targetOwnerIds) {
                await cancelAllReminders(db, id).catch((err) => {
                  console.warn(`[Profile] Failed to cancel reminders for owner "${id}":`, err)
                })
                await deleteAllScans(db, id).catch((err) => {
                  console.warn(`[Profile] Failed to delete scans for owner "${id}":`, err)
                })
              }

              // Permanently remove all stored scan photos and thumbnails
              await deleteAllPhotos().catch((err) => {
                console.warn('[Profile] Failed to delete photos on deleteAll:', err)
              })

              setActiveRemindersCount(0)
              Alert.alert(
                'Data Deleted',
                'All local scan records, reminders, and associated photos have been permanently removed from this device.',
                [{ text: 'OK' }],
              )
            } catch (err) {
              console.warn('[Profile] Delete all data failed:', err)
              Alert.alert('Delete Failed', 'Failed to remove local data. Please try again.')
            } finally {
              setIsDeleting(false)
            }
          },
        },
      ],
    )
  }, [db, ownerId, activeOwnerId, userId])

  const openGitHub = useCallback(async () => {
    try {
      const supported = await Linking.canOpenURL(GITHUB_REPO_URL)
      if (supported) {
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
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom + 100, 120) },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>

        {/* User Identity Card */}
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Ionicons
              name={isSignedIn ? 'person' : 'person-outline'}
              size={36}
              color={isSignedIn ? '#00687B' : '#191C1D'}
            />
          </View>
          <Text style={styles.userName}>{displayName}</Text>
          <Text style={styles.userSubtitle}>
            {isSignedIn ? `Member since ${memberSince}` : 'Guest Screening Mode'}
          </Text>
          <Text style={styles.userEmail}>{displayEmail}</Text>

          {!isSignedIn && (
            <TouchableOpacity
              style={styles.signInBadge}
              onPress={() => router.push('/(auth)/login')}
              activeOpacity={0.8}
            >
              <Ionicons name="log-in-outline" size={16} color="#00687B" />
              <Text style={styles.signInBadgeText}>Sign in / Create Account</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Navigation & Settings Menu */}
        <View style={styles.menuGroup}>
          <MenuItem
            icon="person-circle-outline"
            label="Personal Information"
            onPress={handleOpenPersonalModal}
          />
          <MenuItem
            icon="notifications-outline"
            label="My Reminders"
            badge={activeRemindersCount > 0 ? activeRemindersCount : undefined}
            onPress={() => router.push('/reminders' as any)}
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
        <View style={styles.actionSection}>
          {isSignedIn ? (
            <TouchableOpacity
              style={styles.signOutButton}
              onPress={handleSignOut}
              activeOpacity={0.85}
            >
              <Ionicons name="log-out-outline" size={18} color="#C62828" />
              <Text style={styles.signOutButtonText}>Sign Out</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.guestActionButton}
              onPress={async () => {
                try {
                  await signOutSession()
                } catch {}
                router.replace('/onboarding')
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-back-outline" size={18} color="#191C1D" />
              <Text style={styles.guestActionButtonText}>Return to Welcome</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* ── Modals ── */}

      {/* 1. Personal Information Modal */}
      <Modal
        visible={activeModal === 'personal'}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setActiveModal('none')}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Personal Information</Text>
              <TouchableOpacity onPress={() => setActiveModal('none')}>
                <Ionicons name="close" size={24} color="#191C1D" />
              </TouchableOpacity>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Account Status</Text>
              <Text style={styles.infoValue}>
                {isSignedIn ? 'Registered Account' : 'Guest (Local Only)'}
              </Text>
            </View>

            {isSignedIn && !isEditingName && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Full Name</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.infoValue} numberOfLines={1}>
                    {displayName}
                  </Text>
                  <TouchableOpacity
                    style={styles.inlineEditBtn}
                    onPress={() => setIsEditingName(true)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.inlineEditBtnText}>Edit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {isSignedIn && isEditingName && (
              <View style={styles.editNameContainer}>
                <Text style={styles.infoLabel}>Full Name</Text>
                <TextInput
                  value={nameInput}
                  onChangeText={setNameInput}
                  placeholder="Enter full name"
                  placeholderTextColor="#8A989D"
                  autoCapitalize="words"
                  autoFocus
                  style={styles.nameInput}
                />
                <View style={styles.editActionsRow}>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => {
                      setNameInput(userFullName || '')
                      setIsEditingName(false)
                    }}
                    disabled={isSavingName}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.saveButton}
                    onPress={handleSaveName}
                    disabled={isSavingName}
                  >
                    {isSavingName ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveButtonText}>Save</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {user?.username ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Username</Text>
                <Text style={styles.infoValue}>@{user.username}</Text>
              </View>
            ) : null}
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>User Identifier</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {userId || user?.id || 'Local Guest Session'}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{displayEmail}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Storage Mode</Text>
              <Text style={styles.infoValue}>Offline SQLite Sandbox</Text>
            </View>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setActiveModal('none')}
            >
              <Text style={styles.modalCloseButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 2. Privacy & Security Modal */}
      <Modal
        visible={activeModal === 'privacy'}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setActiveModal('none')}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Privacy & Security</Text>
              <TouchableOpacity onPress={() => setActiveModal('none')}>
                <Ionicons name="close" size={24} color="#191C1D" />
              </TouchableOpacity>
            </View>

            <View style={styles.privacyCallout}>
              <Ionicons name="lock-closed" size={20} color="#00687B" />
              <Text style={styles.privacyCalloutText}>
                Project Varna processes your images and performs ML inference 100% on this device. Your photos are never sent to external cloud servers.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.privacyOptionButton}
              onPress={handleExportData}
              disabled={isExporting}
            >
              {isExporting ? (
                <ActivityIndicator color="#191C1D" />
              ) : (
                <>
                  <Ionicons name="download-outline" size={20} color="#191C1D" />
                  <View style={styles.optionCopy}>
                    <Text style={styles.optionTitle}>Export My Data</Text>
                    <Text style={styles.optionSubtitle}>
                      Export all scan records and notes as JSON to your device Downloads folder.
                    </Text>
                  </View>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.privacyOptionButton, styles.deleteOptionButton]}
              onPress={handleDeleteAllData}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <ActivityIndicator color="#C62828" />
              ) : (
                <>
                  <Ionicons name="trash-outline" size={20} color="#C62828" />
                  <View style={styles.optionCopy}>
                    <Text style={[styles.optionTitle, { color: '#C62828' }]}>
                      Delete All My Data
                    </Text>
                    <Text style={styles.optionSubtitle}>
                      Permanently wipes all SQLite scan history and photo files.
                    </Text>
                  </View>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setActiveModal('none')}
            >
              <Text style={styles.modalCloseButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* 3. Help & Support Modal */}
      <Modal
        visible={activeModal === 'help'}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setActiveModal('none')}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Help & Support</Text>
              <TouchableOpacity onPress={() => setActiveModal('none')}>
                <Ionicons name="close" size={24} color="#191C1D" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.faqHeading}>Medical Disclaimer</Text>
              <Text style={styles.faqText}>
                Project Varna is an early-stage assistive screening tool. It does NOT provide a medical diagnosis, medical advice, or treatment plans. Any suspicious or changing lesion should always be evaluated in person by a certified dermatologist.
              </Text>

              <Text style={styles.faqHeading}>How does scanning work?</Text>
              <Text style={styles.faqText}>
                A three-tier gatekeeper validates skin coverage, lighting, and edge structure before on-device TensorFlow Lite inference classifies the lesion into 8 categories.
              </Text>

              <Text style={styles.faqHeading}>Does the app require internet?</Text>
              <Text style={styles.faqText}>
                No. Scanning, image analysis, gatekeeping, and local history persistence operate entirely offline.
              </Text>
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setActiveModal('none')}
            >
              <Text style={styles.modalCloseButtonText}>Understood</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
      style={styles.menuItem}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.menuIconWrap}>
        <Ionicons name={icon} size={20} color="#00687B" />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      {badge != null && (
        <View style={{ backgroundColor: '#E0F7FA', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, marginRight: 8 }}>
          <Text style={{ color: '#00687B', fontSize: 12, fontWeight: '600' }}>{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={18} color="#9BA8AD" />
    </TouchableOpacity>
  )
}

