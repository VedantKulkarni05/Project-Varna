import RiskBadge from '@/components/ui/RiskBadge'
import { CLASS_BAR_COLOR, CLASS_DISPLAY_ORDER, fmt, IS_MALIGNANT } from '@/src/ml/resultHelpers'
import type { LesionClass } from '@/src/ml/types'
import {
  deleteScan,
  deleteScanPhotos,
  getScanById,
  resolveAbsoluteUri,
  updateScanNotes,
} from '@/src/storage'
import type { ScanRecord } from '@/src/storage/types'
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export default function ScanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const db = useSQLiteContext()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [scan, setScan] = useState<ScanRecord | null>(null)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingNotes, setSavingNotes] = useState(false)

  const loadScan = useCallback(async () => {
    if (!id) return
    try {
      const record = await getScanById(db, id)
      setScan(record)
      setNotes(record?.symptomNotes ?? '')
    } catch (error) {
      console.warn('[ScanDetail] Failed to load scan:', error)
    } finally {
      setLoading(false)
    }
  }, [db, id])

  useEffect(() => {
    void loadScan()
  }, [loadScan])

  const probabilities = useMemo(() => {
    if (!scan) return null
    try {
      const values = JSON.parse(scan.allProbabilities) as number[]
      return CLASS_DISPLAY_ORDER.map((label, index) => ({
        label,
        value: values[index] ?? 0,
      }))
    } catch {
      return null
    }
  }, [scan])

  const saveNotes = async () => {
    if (!scan) return
    try {
      setSavingNotes(true)
      await updateScanNotes(db, scan.id, notes)
      await loadScan()
    } catch (error) {
      console.warn('[ScanDetail] Failed to save notes:', error)
      Alert.alert('Unable to save notes', 'Please try again.')
    } finally {
      setSavingNotes(false)
    }
  }

  const confirmDelete = () => {
    if (!scan) return
    Alert.alert('Delete scan?', 'This removes the result and its saved photos from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteScan(db, scan.id, '', deleteScanPhotos)
            router.back()
          } catch (error) {
            console.warn('[ScanDetail] Failed to delete scan:', error)
            Alert.alert('Unable to delete scan', 'Please try again.')
          }
        },
      },
    ])
  }

  if (loading) {
    return <ActivityIndicator style={styles.centered} color="#49CBEB" />
  }

  if (!scan) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notFound}>Scan not found</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go back</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color="#191C1D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scan Detail</Text>
        <TouchableOpacity onPress={confirmDelete} accessibilityLabel="Delete scan">
          <Ionicons name="trash-outline" size={22} color="#C62828" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Image source={{ uri: resolveAbsoluteUri(scan.imagePath) }} style={styles.photo} contentFit="cover" />
        <View style={styles.resultHeader}>
          <View>
            <Text style={styles.date}>{new Date(scan.createdAt).toLocaleString()}</Text>
            <Text style={styles.className}>{scan.topClass}</Text>
          </View>
          <RiskBadge level={scan.riskLevel} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>RESULT</Text>
          <Metric label="Malignant probability" value={fmt(scan.malignantProbability)} />
          <Metric label="Classification" value={IS_MALIGNANT[scan.topClass as LesionClass] ? 'Malignant class' : 'Benign class'} />
          <Metric label="Model version" value={scan.modelVersion.slice(0, 18)} />
        </View>

        {probabilities && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>CLASS PROBABILITIES</Text>
            {probabilities.map(({ label, value }) => (
              <View key={label} style={styles.probabilityRow}>
                <View style={styles.probabilityText}>
                  <Text style={styles.probabilityLabel}>{label}</Text>
                  <Text style={styles.probabilityValue}>{fmt(value)}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${Math.min(value * 100, 100)}%`, backgroundColor: CLASS_BAR_COLOR[label] }]} />
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>NOTES</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Add symptoms or observations..."
            placeholderTextColor="#8A989D"
            multiline
            style={styles.notes}
          />
          <TouchableOpacity style={styles.saveNotes} onPress={saveNotes} disabled={savingNotes}>
            {savingNotes ? <ActivityIndicator color="#191C1D" /> : <Text style={styles.saveNotesText}>Save notes</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  notFound: { color: '#191C1D', fontSize: 18, marginBottom: 16 },
  backButton: { backgroundColor: '#49CBEB', borderRadius: 22, paddingHorizontal: 20, paddingVertical: 11 },
  backButtonText: { color: '#191C1D', fontWeight: '600' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 14 },
  headerTitle: { color: '#191C1D', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 18 },
  content: { padding: 20 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: 18, backgroundColor: '#EEF2F3' },
  resultHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 18 },
  date: { color: '#728085', fontSize: 12, marginBottom: 5 },
  className: { color: '#191C1D', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 20 },
  card: { backgroundColor: '#F7F9FA', borderColor: '#E4EAEC', borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16 },
  sectionLabel: { color: '#728085', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11, letterSpacing: 0.8, marginBottom: 10 },
  metric: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  metricLabel: { color: '#526166', fontSize: 14 },
  metricValue: { color: '#191C1D', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  probabilityRow: { marginTop: 10 },
  probabilityText: { flexDirection: 'row', justifyContent: 'space-between' },
  probabilityLabel: { color: '#3D494D', fontSize: 13 },
  probabilityValue: { color: '#526166', fontSize: 13 },
  track: { height: 7, backgroundColor: '#E3EAEC', borderRadius: 4, marginTop: 6, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  notes: { minHeight: 90, color: '#191C1D', fontSize: 14, textAlignVertical: 'top', backgroundColor: '#FFFFFF', borderRadius: 10, borderColor: '#DCE5E8', borderWidth: 1, padding: 12 },
  saveNotes: { alignItems: 'center', backgroundColor: '#49CBEB', borderRadius: 20, marginTop: 12, paddingVertical: 11 },
  saveNotesText: { color: '#191C1D', fontFamily: 'PlusJakartaSans_600SemiBold' },
})
