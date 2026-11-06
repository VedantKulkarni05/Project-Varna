/**
 * Smart Notification Messages Engine
 *
 * Strictly constrained to the 6 user-approved messages:
 * 1. "Hey {name}! 👀 Your skin-check reminder is here. Ready for a fresh snapshot?"
 * 2. "Detective {name}! 🕵️ Time to revisit your {site} scan and compare the results."
 * 3. "Ready, set, scan! 📸 Your {site} follow-up is due today."
 * 4. "Your skin thanks you, {name}! ✨ Time for your scheduled follow-up."
 * 5. "Project Varna: Your scheduled reminder is ready."
 * 6. "Hey {name}! 💙 Your scheduled Project Varna check-in is here."
 */

export const NOTIFICATION_MESSAGES = [
  'Hey {name}! 👀 Your skin-check reminder is here. Ready for a fresh snapshot?',
  'Detective {name}! 🕵️ Time to revisit your {site} scan and compare the results.',
  'Ready, set, scan! 📸 Your {site} follow-up is due today.',
  'Your skin thanks you, {name}! ✨ Time for your scheduled follow-up.',
  'Project Varna: Your scheduled reminder is ready.',
  'Hey {name}! 💙 Your scheduled Project Varna check-in is here.',
] as const

/**
 * Messages safe for lockscreens in Privacy Mode (does not reveal lesion site or screening terms).
 */
export const PRIVACY_SAFE_MESSAGES = [
  'Project Varna: Your scheduled reminder is ready.',
  'Hey {name}! 💙 Your scheduled Project Varna check-in is here.',
] as const

export interface NotificationCopyOptions {
  fullName?: string | null
  bodySite?: string | null
  privacyMode?: boolean
  seedIndex?: number
}

/**
 * Extracts the user's first name, or defaults to "there" for guests / blank names.
 */
export function getFirstName(fullName?: string | null): string {
  if (!fullName || !fullName.trim()) return 'there'
  const first = fullName.trim().split(/\s+/)[0]
  return first || 'there'
}

/**
 * Normalizes anatomical body site or falls back to "mole".
 */
export function getNormalizedBodySite(bodySite?: string | null): string {
  if (!bodySite || !bodySite.trim()) return 'mole'
  return bodySite.trim()
}

/**
 * Generates an interpolated notification message from the approved pool.
 */
export function getNotificationMessage(options?: NotificationCopyOptions): {
  title: string
  body: string
} {
  const isPrivacy = options?.privacyMode ?? false
  const pool = isPrivacy ? PRIVACY_SAFE_MESSAGES : NOTIFICATION_MESSAGES

  const idx = options?.seedIndex != null && options.seedIndex >= 0
    ? options.seedIndex % pool.length
    : Math.floor(Math.random() * pool.length)

  const template = pool[idx]

  const name = getFirstName(options?.fullName)
  const site = getNormalizedBodySite(options?.bodySite)

  const body = template
    .replace('{name}', name)
    .replace('{site}', site)

  return {
    title: 'Project Varna',
    body,
  }
}

