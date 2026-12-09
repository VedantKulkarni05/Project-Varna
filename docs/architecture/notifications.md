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

New follow-up reminders use Expo SDK 54 repeating interval triggers. Date triggers are reserved for existing one-time reminders and the five-second presentation test. The presentation test is available in reminder setup and the reminders list. It uses generic copy, carries no scan ID, and creates no database row.

## 4. Privacy and delivery

New follow-ups use generic copy by default. A user can opt in to detailed copy, and the Android follow-up channel requests private lock-screen visibility. The OS and the user's channel settings control visibility. When scheduling fails after cancelling an older alarm, the replacement remains paused. Pending cancellation jobs are tracked by the privacy cleanup service. Tapping a follow-up opens its scan only when it belongs to the active owner.
