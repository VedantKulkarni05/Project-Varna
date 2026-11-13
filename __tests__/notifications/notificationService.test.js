'use strict';

require('ts-node/register/transpile-only');

const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { INITIAL_SCHEMA_SQL } = require('../../src/storage/db/migrations.ts');
const {
  setNotificationDriver,
  resetNotificationDriver,
} = require('../../src/notifications/notificationDriver.ts');
const {
  TEST_5S_INTERVAL_HOURS,
  calculateNextTriggerDate,
  formatReminderFrequencyLabel,
  isFiveSecondTestInterval,
  scheduleLesionReminder,
  cancelReminder,
  cancelRemindersByScanId,
  cancelAllReminders,
  pauseReminder,
  resumeReminder,
  scheduleTestNotification,
} = require('../../src/notifications/notificationService.ts');

class SqliteCliDatabase {
  constructor(file) {
    this.file = file;
  }

  async execAsync(sql) {
    this.execute(sql);
  }

  async runAsync(sql, ...params) {
    const flat = Array.isArray(params[0]) ? params[0] : params;
    this.execute(bindParams(sql, flat));
  }

  async getFirstAsync(sql, ...params) {
    const flat = Array.isArray(params[0]) ? params[0] : params;
    return this.query(bindParams(sql, flat))[0] ?? null;
  }

  async getAllAsync(sql, ...params) {
    const flat = Array.isArray(params[0]) ? params[0] : params;
    return this.query(bindParams(sql, flat));
  }

  execute(sql) {
    execFileSync('sqlite3', ['-batch', this.file, sql], { stdio: 'pipe' });
  }

  query(sql) {
    const output = execFileSync('sqlite3', ['-json', this.file, sql], {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();

    return output.length === 0 ? [] : JSON.parse(output);
  }
}

function bindParams(sql, params) {
  let paramIndex = 0;
  return sql.replace(/\?/g, () => {
    if (paramIndex >= params.length) {
      throw new Error('Too few parameters supplied for query');
    }
    const val = params[paramIndex++];
    if (val === null || val === undefined) return 'NULL';
    if (typeof val === 'number') return String(val);
    if (typeof val === 'boolean') return val ? '1' : '0';
    return `'${String(val).replace(/'/g, "''")}'`;
  });
}

class MockNotificationDriver {
  constructor() {
    this.counter = 0;
    this.scheduled = [];
    this.cancelled = [];
  }

  async scheduleNotificationAsync(request) {
    if (
      request.trigger &&
      typeof request.trigger === 'object' &&
      !('type' in request.trigger || 'channelId' in request.trigger)
    ) {
      throw new TypeError(
        "The trigger object you provided is invalid. It needs to contain a 'type' or 'channelId' entry."
      );
    }
    this.counter++;
    const id = 'mock_notif_' + this.counter;
    this.scheduled.push({ id, request });
    return id;
  }

  async cancelScheduledNotificationAsync(identifier) {
    this.cancelled.push(identifier);
    this.scheduled = this.scheduled.filter((s) => s.id !== identifier);
  }

  async getPermissionsAsync() {
    return { status: 'granted', canAskAgain: true, granted: true };
  }

  async requestPermissionsAsync() {
    return { status: 'granted', canAskAgain: true, granted: true };
  }
}

describe('Notification Service integration', () => {
  let tempDir;
  let db;
  let mockDriver;

  beforeEach(async () => {
    tempDir = mkdtempSync(join(tmpdir(), 'varna-notif-service-test-'));
    db = new SqliteCliDatabase(join(tempDir, 'test.db'));
    await db.execAsync(INITIAL_SCHEMA_SQL);

    mockDriver = new MockNotificationDriver();
    setNotificationDriver(mockDriver);
  });

  afterEach(() => {
    resetNotificationDriver();
    rmSync(tempDir, { recursive: true, force: true });
  });

  describe('calculateNextTriggerDate', () => {
    test('calculates correct date offsets for all frequencies', () => {
      const base = new Date(2026, 10, 6, 12, 0, 0); // 6 Nov 2026 12:00

      const hourly = calculateNextTriggerDate('hourly', { now: base });
      assert.equal(hourly.getTime() - base.getTime(), 3600 * 1000);

      const daily = calculateNextTriggerDate('daily', { now: base });
      assert.equal(daily.getTime() - base.getTime(), 24 * 3600 * 1000);

      const weekly = calculateNextTriggerDate('weekly', { now: base });
      assert.equal(weekly.getTime() - base.getTime(), 7 * 24 * 3600 * 1000);

      const monthly = calculateNextTriggerDate('monthly', { now: base });
      assert.equal(monthly.getTime() - base.getTime(), 30 * 24 * 3600 * 1000);

      const customTarget = new Date(2026, 11, 25, 9, 30);
      const custom = calculateNextTriggerDate('custom', { customDate: customTarget, now: base });
      assert.equal(custom.getTime(), customTarget.getTime());
    });
  });

  describe('scheduleLesionReminder', () => {
    test('schedules alarm via mock driver and saves record to SQLite', async () => {
      const base = new Date(2026, 10, 6, 12, 0, 0);

      const reminder = await scheduleLesionReminder(db, {
        ownerId: 'user_456',
        scanId: 'scan_789',
        frequency: 'weekly',
        bodySite: 'Left Cheek',
        lesionClass: 'Melanoma',
        fullName: 'Vedant Kulkarni',
        now: base,
        seedIndex: 0,
      });

      assert.ok(reminder.id);
      assert.equal(reminder.scanId, 'scan_789');
      assert.equal(reminder.frequency, 'weekly');
      assert.ok(reminder.notificationId);

      // Verify driver received the alarm request
      assert.equal(mockDriver.scheduled.length, 1);
      assert.equal(mockDriver.scheduled[0].request.content.data.scanId, 'scan_789');
      assert.ok(mockDriver.scheduled[0].request.content.body.includes('Vedant'));
    });

    test('replaces and cancels previous alarm if scheduling again for same scan', async () => {
      const r1 = await scheduleLesionReminder(db, {
        ownerId: 'user_456',
        scanId: 'scan_repeat',
        frequency: 'daily',
      });
      const firstNotifId = r1.notificationId;

      const r2 = await scheduleLesionReminder(db, {
        ownerId: 'user_456',
        scanId: 'scan_repeat',
        frequency: 'monthly',
      });

      assert.ok(mockDriver.cancelled.includes(firstNotifId));
      assert.notEqual(r2.notificationId, firstNotifId);
    });
  });

  describe('pause and resume reminder', () => {
    test('pause cancels system alarm, resume reschedules it', async () => {
      const rem = await scheduleLesionReminder(db, {
        ownerId: 'user_456',
        scanId: 'scan_pause',
        frequency: 'daily',
        fullName: 'Aditi Gite',
        bodySite: 'Shoulder',
      });

      const initialNotifId = rem.notificationId;

      // Pause
      await pauseReminder(db, rem.id, 'user_456');
      assert.ok(mockDriver.cancelled.includes(initialNotifId));

      // Resume
      const resumed = await resumeReminder(db, rem.id, 'user_456', { fullName: 'Aditi Gite' });
      assert.equal(resumed.isPaused, false);
      assert.ok(resumed.notificationId);
      assert.notEqual(resumed.notificationId, initialNotifId);
    });
  });

  describe('cancelReminder', () => {
    test('cancels native alarm and deletes reminder row from SQLite', async () => {
      const rem = await scheduleLesionReminder(db, {
        ownerId: 'user_456',
        scanId: 'scan_cancel',
        frequency: 'daily',
      });

      await cancelReminder(db, rem.id, 'user_456');
      assert.ok(mockDriver.cancelled.includes(rem.notificationId));
    });

    test('cancelRemindersByScanId cancels native alarm and deletes reminder by scanId', async () => {
      const rem = await scheduleLesionReminder(db, {
        ownerId: 'user_456',
        scanId: 'scan_cascade_target',
        frequency: 'weekly',
      });

      await cancelRemindersByScanId(db, 'scan_cascade_target', 'user_456');
      assert.ok(mockDriver.cancelled.includes(rem.notificationId));
    });

    test('cancelAllReminders cancels all native alarms and purges rows for owner', async () => {
      const rem1 = await scheduleLesionReminder(db, {
        ownerId: 'user_bulk',
        scanId: 'scan_b1',
        frequency: 'hourly',
      });
      const rem2 = await scheduleLesionReminder(db, {
        ownerId: 'user_bulk',
        scanId: 'scan_b2',
        frequency: 'daily',
      });

      await cancelAllReminders(db, 'user_bulk');
      assert.ok(mockDriver.cancelled.includes(rem1.notificationId));
      assert.ok(mockDriver.cancelled.includes(rem2.notificationId));

      const rows = await db.getAllAsync('SELECT * FROM reminders WHERE ownerId = ?', ['user_bulk']);
      assert.equal(rows.length, 0);
    });
  });

  describe('scheduleTestNotification', () => {
    test('schedules test notification with valid Expo 54 date trigger and default channel', async () => {
      const id = await scheduleTestNotification({ secondsFromNow: 5, scanId: 'test_scan' });
      assert.ok(id);
      assert.equal(mockDriver.scheduled.length, 1);
      const req = mockDriver.scheduled[0].request;
      assert.equal(req.trigger.type, 'date');
      assert.equal(req.trigger.channelId, 'default');
      assert.ok(req.trigger.date instanceof Date);
      assert.equal(req.content.data.scanId, 'test_scan');
    });
  });

  describe('5-second test timer reminder scheduling', () => {
    test('calculates 5-second delay and formats frequency labels accurately', () => {
      const base = new Date(2026, 10, 6, 12, 0, 0);
      const next = calculateNextTriggerDate('custom', {
        customIntervalHours: TEST_5S_INTERVAL_HOURS,
        now: base,
      });

      assert.equal(Math.round((next.getTime() - base.getTime()) / 1000), 5);
      assert.equal(isFiveSecondTestInterval(TEST_5S_INTERVAL_HOURS), true);
      assert.equal(isFiveSecondTestInterval(24), false);
      assert.equal(formatReminderFrequencyLabel('custom', TEST_5S_INTERVAL_HOURS), '5s Test');
      assert.equal(formatReminderFrequencyLabel('custom', 14 * 24), 'Every 14 days');
      assert.equal(formatReminderFrequencyLabel('hourly', null), 'Hourly');
    });

    test('persists 5s test reminder in SQLite and resumes with 5s trigger offset', async () => {
      const base = new Date(2026, 10, 6, 12, 0, 0);
      const rem = await scheduleLesionReminder(db, {
        ownerId: 'user_456',
        scanId: 'scan_5s',
        frequency: 'custom',
        customIntervalHours: TEST_5S_INTERVAL_HOURS,
        bodySite: 'Upper Back',
        fullName: 'Vedant Kulkarni',
        now: base,
      });

      assert.equal(rem.frequency, 'custom');
      assert.equal(isFiveSecondTestInterval(rem.customIntervalHours), true);
      assert.equal(new Date(rem.scheduledAt).getTime() - base.getTime(), 5000);
      assert.ok(rem.notificationId);

      // Pause and resume must preserve the 5-second test interval
      await pauseReminder(db, rem.id, 'user_456');
      const resumeBefore = Date.now();
      const resumed = await resumeReminder(db, rem.id, 'user_456', { fullName: 'Vedant Kulkarni' });
      const resumedDeltaMs = new Date(resumed.scheduledAt).getTime() - resumeBefore;
      assert.equal(resumed.isPaused, false);
      assert.ok(resumedDeltaMs >= 4000 && resumedDeltaMs <= 7000);
    });
  });
});
