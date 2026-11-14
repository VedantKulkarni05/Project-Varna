# Notification Engine Architecture & Driver Conventions

This document describes the notification system architecture, driver abstraction, and test runner isolation in `src/notifications/`.

---

## 1. System Architecture

The notification engine is structured into three distinct layers:

```
src/notifications/
├── notificationDriver.ts    # Native bridge, lazy loader, trigger contracts & driver injection
├── notificationMessages.ts  # Clinical notification message pool, interpolation & privacy safety
└── notificationService.ts   # High-level scheduling, alarm calculation, cancellation & SQLite persistence
```

```mermaid
flowchart TD
    UI["App Screens (Reminders / Scan Detail)"] --> Service["notificationService.ts"]
    Service --> Messages["notificationMessages.ts (Privacy / Formatting)"]
    Service --> Repo["src/storage/repositories/reminderRepository.ts"]
    Service --> Driver["notificationDriver.ts"]
    Driver -->|Production (Mobile)| Native["expo-notifications (Android / iOS)"]
    Driver -->|Headless Node Tests| Mock["MockNotificationDriver (In-Memory)"]
```

---

## 2. Test-Environment Driver Compatibility ([F03])

### Headless Testing Constraints
`expo-notifications` requires native Android notification channels and iOS APNs capabilities. When tests run under Node.js (`node --test`), importing `expo-notifications` at module root fails because native bridges do not exist in headless environments.

### The Driver Abstraction
`src/notifications/notificationDriver.ts` decouples the notification scheduling API from the underlying platform:

1. **Lazy Require**: `require('expo-notifications')` is executed lazily when `getNotificationDriver()` is called, protected by a try/catch block.
2. **Fallback Driver**: If the native package cannot be loaded, a fallback no-op driver is provided.
3. **Pluggable Testing Interface**: Test suites (`__tests__/notifications/notificationService.test.js`) inject a full mock driver using:
   ```typescript
   import { setNotificationDriver, resetNotificationDriver } from '../src/notifications/notificationDriver'

   beforeEach(() => {
     setNotificationDriver(new MockNotificationDriver())
   })

   afterEach(() => {
     resetNotificationDriver()
   })
   ```

> [!NOTE]
> The `eslint-disable-next-line @typescript-eslint/no-require-imports` comment in `notificationDriver.ts` is required for Node test compatibility. Keep this pattern for any new native driver bridges.

---

## 3. Expo SDK 54 Notification Trigger Contract

Under Expo SDK 54, `expo-notifications` requires a strict trigger contract:
- **Date Triggers**: Must include `type: 'date'`, a valid `Date` object, and a valid Android `channelId: 'default'`.
- **Type Safety**: `NotificationDateTrigger` and `SchedulableNotificationTrigger` are defined in `notificationDriver.ts`, eliminating the need for `as any` casts.

---

## 4. Privacy & Clinical Safety

`notificationMessages.ts` enforces clinical privacy rules:
- **Standard Mode**: Displays the lesion body site (e.g. *"Time to revisit your Left Forearm scan"*).
- **Privacy Mode (`privacyMode = true`)**: Restricts notifications strictly to non-identifying generic reminders from `PRIVACY_SAFE_MESSAGES`. Never discloses anatomical site or clinical terms on the lock screen.

