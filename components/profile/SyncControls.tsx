import { Alert, Pressable, Text, View } from 'react-native'
import { useSession } from '@/src/context/SessionContext'
import { preview } from '@/src/sync/syncMode'
import { useSync } from '@/src/sync/SyncProvider'

const labels = {
  off: 'Sync off',
  enabled: 'Sync on',
  enabling: 'Waiting to enable sync',
  disabling: 'Cloud deletion pending',
  wiping: 'Account wipe pending',
  erasing: 'Cloud deletion pending',
}

export function SyncControls() {
  const sync = useSync()
  const { isSignedIn } = useSession()
  if (!sync) return null
  const enable = sync.state === 'off'
  const showError = () => Alert.alert('Action failed', 'Try again from Privacy & Security.')
  const confirm = () => Alert.alert(
    enable ? (preview ? 'Share scan results across your devices?' : 'Enable test sync?') : 'Turn off sync and erase cloud results?',
    enable
      ? preview
        ? 'Send up to 10 recent eligible results from this phone and new signed-in results across your account to Render and MongoDB Atlas. Your Clerk account ID links scan IDs, dates, model versions, risk levels, predictions and scores. Other signed-in devices can download them. Turn sync off to erase cloud results and keep local copies.'
        : 'Upload up to 10 recent synthetic results from this phone, then new test results across your account. Only IDs, dates, model versions, predictions and scores sync. Photos, body sites, notes and reminders stay on each phone.'
      : 'Keep local copies on each device. Cloud results will be erased when the server receives this request.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: enable ? 'Enable' : 'Erase cloud results', style: enable ? 'default' : 'destructive',
        onPress: () => { void sync.toggle(enable).catch(showError) } },
    ])
  return (
    <View className="mb-3 rounded-card-md border border-border p-4">
      <Text className="font-body-semibold text-text-primary">{preview ? 'Cloud sync' : 'Test sync · Synthetic results only'}</Text>
      {preview && <Text className="font-body text-text-secondary mt-2">
        Photos, body sites, notes and reminders stay on this phone. Sync is optional. Results stay online until you delete them or turn sync off. Even with sync off, signed-in devices check for deletion requests. The server retains account, operation and deletion IDs to prevent deleted scans from returning.
      </Text>}
      {isSignedIn && <>
        <Text accessibilityLiveRegion="polite" className="font-body text-text-secondary mt-2">
          {labels[sync.state]}{sync.pending ? ' · ' + sync.pending + ' pending' : ''}
          {sync.failed ? ' · Unable to connect. Retrying.' : ''}
        </Text>
        {(enable || sync.state === 'enabled' || sync.state === 'enabling') && (
          <Pressable accessibilityRole="button" className="py-3" onPress={confirm}>
            <Text className="font-body-semibold text-primary">{enable ? 'Enable sync' : 'Turn off and erase cloud results'}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" onPress={sync.retry} className="py-3">
          <Text className="font-body-semibold text-primary">Sync now</Text>
        </Pressable>
      </>}
      {!preview && <Pressable accessibilityRole="button" className="py-3" onPress={() => {
        void sync.save().then(() => Alert.alert('Synthetic scan saved')).catch(showError)
      }}>
        <Text className="font-body-semibold text-primary">Save synthetic scan</Text>
      </Pressable>}
    </View>
  )
}
