/**
 * Result Display Helpers
 *
 * Single source of truth for every visual constant tied to ML output:
 * class abbreviations, malignant/benign grouping, risk colour palette,
 * and Ionicons names.  Import from here — never redefine these in a screen.
 *
 * Keeping this in src/ml/ (not app/) means it is reusable by the History
 * detail screen, dashboard risk badges, and any future notification layer
 * without touching UI files.
 */

import type { LesionClass, RiskLevel } from './types'

// ─── Class metadata ───────────────────────────────────────────────────────────

/** Short label shown on probability bars and scan-history rows. */
export const CLASS_ABBREVIATION: Record<LesionClass, string> = {
  'Melanoma':               'MEL',
  'Basal Cell Carcinoma':   'BCC',
  'Squamous Cell Carcinoma':'SCC',
  'Actinic Keratosis':      'AK',
  'Melanocytic Nevi':       'NV',
  'Benign Keratosis':       'BKL',
  'Dermatofibroma':         'DF',
  'Vascular Lesion':        'VASC',
}

/** True for the four malignant classes (indices 0–3 from model training). */
export const IS_MALIGNANT: Record<LesionClass, boolean> = {
  'Melanoma':               true,
  'Basal Cell Carcinoma':   true,
  'Squamous Cell Carcinoma':true,
  'Actinic Keratosis':      true,
  'Melanocytic Nevi':       false,
  'Benign Keratosis':       false,
  'Dermatofibroma':         false,
  'Vascular Lesion':        false,
}

/**
 * Canonical display order for the probability breakdown list.
 * Malignant classes first (highest clinical relevance), then benign.
 */
export const CLASS_DISPLAY_ORDER: LesionClass[] = [
  'Melanoma',
  'Basal Cell Carcinoma',
  'Squamous Cell Carcinoma',
  'Actinic Keratosis',
  'Melanocytic Nevi',
  'Benign Keratosis',
  'Dermatofibroma',
  'Vascular Lesion',
]

// ─── Risk colour palette ──────────────────────────────────────────────────────

export interface RiskPalette {
  /** Primary background — used for the hero section tint. */
  heroBg: string
  /** Accent colour for icon, badge, and progress fill. */
  accent: string
  /** Muted border/divider colour. */
  border: string
  /** Human-readable label shown in the badge. */
  label: string
}

export const RISK_PALETTE: Record<RiskLevel, RiskPalette> = {
  high: {
    heroBg:  'rgba(220, 38, 38, 0.10)',   // red-600 / 10%
    accent:  '#DC2626',
    border:  'rgba(220, 38, 38, 0.25)',
    label:   'High Risk',
  },
  uncertain: {
    heroBg:  'rgba(217, 119, 6, 0.10)',   // amber-600 / 10%
    accent:  '#D97706',
    border:  'rgba(217, 119, 6, 0.25)',
    label:   'Uncertain',
  },
  low: {
    heroBg:  'rgba(22, 163, 74, 0.10)',   // green-600 / 10%
    accent:  '#16A34A',
    border:  'rgba(22, 163, 74, 0.25)',
    label:   'Low Risk',
  },
}

// ─── Risk icons (Ionicons names) ──────────────────────────────────────────────

export type IoniconName =
  | 'warning'
  | 'alert-circle'
  | 'checkmark-circle'

export const RISK_ICON: Record<RiskLevel, IoniconName> = {
  high:      'warning',
  uncertain: 'alert-circle',
  low:       'checkmark-circle',
}

// ─── Class bar colours ────────────────────────────────────────────────────────

/** Bar fill colour on the probability breakdown for each class. */
export const CLASS_BAR_COLOR: Record<LesionClass, string> = {
  'Melanoma':               '#DC2626',   // red — highest malignancy risk
  'Basal Cell Carcinoma':   '#EA580C',   // orange-red
  'Squamous Cell Carcinoma':'#D97706',   // amber
  'Actinic Keratosis':      '#CA8A04',   // yellow-600
  'Melanocytic Nevi':       '#16A34A',   // green
  'Benign Keratosis':       '#0D9488',   // teal
  'Dermatofibroma':         '#0284C7',   // sky
  'Vascular Lesion':        '#7C3AED',   // violet
}

// ─── Formatting helpers ───────────────────────────────────────────────────────

/** Formats a 0–1 probability as "34.1%" */
export function fmt(p: number): string {
  return `${(p * 100).toFixed(1)}%`
}

/** Formats a 0–1 probability as a 0–100 clamped number (for bar width). */
export function toBarWidth(p: number): number {
  return Math.min(100, Math.max(0, p * 100))
}
