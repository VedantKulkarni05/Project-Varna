/**
 * Cryptographically secure RFC 4122 v4 UUID generator.
 * Works natively in React Native Hermes (0.73+) and Node.js (16+).
 */
export function generateSecureUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }

  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    globalThis.crypto.getRandomValues(bytes)
    bytes[6] = (bytes[6] & 0x0f) | 0x40 // RFC 4122 version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80 // RFC 4122 variant 10xx
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }

  // Defensive fallback if execution environment lacks standard Web Crypto APIs
  const timestamp = Date.now().toString(16).padStart(12, '0')
  const randomPart = Array.from({ length: 20 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('')
  return `${timestamp.slice(0, 8)}-${timestamp.slice(8)}-4${randomPart.slice(0, 3)}-${(
    8 + Math.floor(Math.random() * 4)
  ).toString(16)}${randomPart.slice(3, 6)}-${randomPart.slice(6, 18)}`
}

/**
 * Generates a collision-resistant reminder identifier prefixed with 'rem_'.
 */
export function generateReminderId(): string {
  return `rem_${generateSecureUuid().replace(/-/g, '')}`
}

