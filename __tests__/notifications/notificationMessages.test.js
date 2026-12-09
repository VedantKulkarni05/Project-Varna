'use strict';

require('ts-node/register/transpile-only');

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  NOTIFICATION_MESSAGES,
  PRIVACY_SAFE_MESSAGES,
  getFirstName,
  getNormalizedBodySite,
  getNotificationMessage,
} = require('../../src/notifications/notificationMessages.ts');

describe('Notification Messages Engine', () => {
  test('strictly defines the 6 approved messages in the pool', () => {
    assert.equal(NOTIFICATION_MESSAGES.length, 6);
    assert.ok(NOTIFICATION_MESSAGES.includes('Hey {name}! 👀 Your skin-check reminder is here. Ready for a fresh snapshot?'));
    assert.ok(NOTIFICATION_MESSAGES.includes('Detective {name}! 🕵️ Time to revisit your {site} scan and compare the results.'));
    assert.ok(NOTIFICATION_MESSAGES.includes('Ready, set, scan! 📸 Your {site} follow-up is due today.'));
    assert.ok(NOTIFICATION_MESSAGES.includes('Your skin thanks you, {name}! ✨ Time for your scheduled follow-up.'));
    assert.ok(NOTIFICATION_MESSAGES.includes('Project Varna: Your scheduled reminder is ready.'));
    assert.ok(NOTIFICATION_MESSAGES.includes('Hey {name}! 💙 Your scheduled Project Varna check-in is here.'));

    assert.equal(PRIVACY_SAFE_MESSAGES.length, 2);
    assert.equal(getNormalizedBodySite('Forearm'), 'Forearm');
    assert.equal(getNormalizedBodySite(null), 'mole');
  });

  test('extracts first name correctly or defaults to "there"', () => {
    assert.equal(getFirstName('Vedant Kulkarni'), 'Vedant');
    assert.equal(getFirstName('Aditi'), 'Aditi');
    assert.equal(getFirstName(null), 'there');
    assert.equal(getFirstName(''), 'there');
    assert.equal(getFirstName('   '), 'there');
  });

  test('interpolates {name} and {site} accurately in standard mode', () => {
    const msg = getNotificationMessage({
      fullName: 'Vedant Kulkarni',
      bodySite: 'Left Forearm',
      privacyMode: false,
      seedIndex: 1, // Detective message
    });

    assert.equal(msg.title, 'Project Varna');
    assert.equal(msg.body, 'Detective Vedant! 🕵️ Time to revisit your Left Forearm scan and compare the results.');
  });

  test('falls back cleanly to "there" and "mole" when user or site are omitted', () => {
    const msg = getNotificationMessage({
      fullName: null,
      bodySite: null,
      privacyMode: false,
      seedIndex: 2, // Ready set scan
    });

    assert.equal(msg.body, 'Ready, set, scan! 📸 Your mole follow-up is due today.');
  });

  test('restricts strictly to privacy-safe messages in privacy mode', () => {
    for (let i = 0; i < 10; i++) {
      const msg = getNotificationMessage({
        fullName: 'Vedant Kulkarni',
        bodySite: 'Chest',
        privacyMode: true,
        seedIndex: i,
      });

      // Privacy mode hides the name as well as the body site.
      assert.doesNotMatch(msg.body, /Chest|Vedant/);
      assert.ok(
        msg.body === 'Project Varna: Your scheduled reminder is ready.' ||
        msg.body === 'Your scheduled Project Varna check-in is ready.'
      );
    }
  });
});
