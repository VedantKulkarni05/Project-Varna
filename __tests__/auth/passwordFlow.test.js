'use strict';

require('ts-node/register/transpile-only');

const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  finalizePasswordAttempt, needsSignInEmailCode, pendingSignInMessage, requireClerkSuccess,
  beginPasswordReset, verifyPasswordResetCode, completePasswordReset,
} = require('../../src/auth/passwordFlow.ts');

test('completed password attempts finalize their Clerk session', async () => {
  let finalized = 0;
  await finalizePasswordAttempt({
    status: 'complete',
    async finalize({ navigate }) {
      finalized++;
      navigate({ session: { currentTask: null } });
      return { error: null };
    },
  });
  assert.equal(finalized, 1);
});

test('does not finalize an unverified authentication attempt', async () => {
  await assert.rejects(finalizePasswordAttempt({
    status: 'missing_requirements',
    async finalize() { assert.fail('Unverified attempt was finalized'); },
  }), /Finish the required verification/);
});

test('leaves a pending session with Clerk so the auth layout can recover it', async () => {
  const session = { status: 'pending', currentTask: { key: 'choose-organization' } };
  await finalizePasswordAttempt({
    status: 'complete',
    async finalize({ navigate }) {
      navigate({ session });
      return { error: null };
    },
  });
  assert.equal(session.status, 'pending');
  assert.match(pendingSignInMessage(session.currentTask.key), /organization/);
  assert.match(pendingSignInMessage('setup-mfa'), /multi-factor/);
  assert.match(pendingSignInMessage('reset-password'), /password reset/);
  assert.match(pendingSignInMessage('unrecognized'), /another setup step/);
});

test('surfaces Clerk errors returned by OTP verification or session finalization', async () => {
  const error = new Error('Clerk could not activate the session');
  assert.throws(() => requireClerkSuccess({ error }), error);
  await assert.rejects(finalizePasswordAttempt({
    status: 'complete',
    async finalize() { return { error }; },
  }), error);
});

test('a supported email factor can continue sign-in on an unrecognised device', () => {
  const supportedSecondFactors = [{ strategy: 'email_code' }];
  assert.equal(needsSignInEmailCode({ status: 'needs_client_trust', supportedSecondFactors }), true);
  assert.equal(needsSignInEmailCode({ status: 'needs_second_factor', supportedSecondFactors }), true);
  assert.equal(needsSignInEmailCode({ status: 'complete', supportedSecondFactors }), false);
  assert.equal(needsSignInEmailCode({ status: 'needs_second_factor', supportedSecondFactors: [{ strategy: 'totp' }] }), false);
});

test('password recovery verifies email before changing the password and revokes other sessions', async () => {
  const calls = [];
  const attempt = {
    status: 'needs_first_factor',
    async create(data) { calls.push(['create', data]); return { error: null }; },
    async finalize() { calls.push(['finalize']); return { error: null }; },
    resetPasswordEmailCode: {
      async sendCode() { calls.push(['send']); return { error: null }; },
      async verifyCode({ code }) {
        calls.push(['verify', code]);
        if (code === '111111') return { error: new Error('Incorrect code') };
        if (code === '222222') return { error: new Error('Expired code') };
        attempt.status = 'needs_new_password';
        return { error: null };
      },
      async submitPassword(params) {
        calls.push(['reset', params]);
        attempt.status = 'complete';
        return { error: null };
      },
    },
  };
  await beginPasswordReset(attempt, 'test@example.com');
  await assert.rejects(verifyPasswordResetCode(attempt, '111111'), /Incorrect code/);
  await assert.rejects(verifyPasswordResetCode(attempt, '222222'), /Expired code/);
  await assert.rejects(completePasswordReset(attempt, 'TestOnly-password'), /Finish the required verification/);
  await verifyPasswordResetCode(attempt, '424242');
  await completePasswordReset(attempt, 'TestOnly-password');
  assert.deepEqual(calls, [
    ['create', { identifier: 'test@example.com' }], ['send'],
    ['verify', '111111'], ['verify', '222222'], ['verify', '424242'],
    ['reset', { password: 'TestOnly-password', signOutOfOtherSessions: true }], ['finalize'],
  ]);
});

test('password recovery retries finalization without changing the password twice', async () => {
  let resetCount = 0;
  let finalizeCount = 0;
  const attempt = {
    status: 'needs_new_password',
    resetPasswordEmailCode: {
      async submitPassword() {
        resetCount++;
        attempt.status = 'complete';
        return { error: null };
      },
    },
    async finalize() {
      finalizeCount++;
      return { error: finalizeCount === 1 ? new Error('Network unavailable') : null };
    },
  };
  await assert.rejects(completePasswordReset(attempt, 'TestOnly-password'), /Network unavailable/);
  await completePasswordReset(attempt, 'TestOnly-password');
  assert.equal(resetCount, 1);
  assert.equal(finalizeCount, 2);
});
