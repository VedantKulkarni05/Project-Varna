import type { useSignIn, useSignUp } from '@clerk/expo'

type SignIn = ReturnType<typeof useSignIn>['signIn']
type SignUp = ReturnType<typeof useSignUp>['signUp']
type Attempt = Pick<SignIn, 'status' | 'finalize'> | Pick<SignUp, 'status' | 'finalize'>

export function requireClerkSuccess(result: { error: unknown }): void {
  if (result.error) throw result.error
}

export function needsSignInEmailCode(attempt: Pick<SignIn, 'status' | 'supportedSecondFactors'>): boolean {
  return (attempt.status === 'needs_client_trust' || attempt.status === 'needs_second_factor') &&
    Boolean(attempt.supportedSecondFactors?.some(({ strategy }) => strategy === 'email_code'))
}

export function pendingSignInMessage(task: string): string {
  switch (task) {
    case 'choose-organization':
      return 'The account settings require an organization. Try signing in again with the same account after personal sign-in is enabled.'
    case 'setup-mfa':
      return 'Your account requires multi-factor authentication setup before you can sign in.'
    case 'reset-password':
      return 'Your account requires a password reset before you can sign in.'
    default:
      return 'Your account requires another setup step before you can sign in.'
  }
}

type PasswordResetAttempt = Pick<SignIn, 'create' | 'resetPasswordEmailCode' | 'status' | 'finalize'>

export async function beginPasswordReset(attempt: PasswordResetAttempt, identifier: string): Promise<void> {
  requireClerkSuccess(await attempt.create({ identifier }))
  requireClerkSuccess(await attempt.resetPasswordEmailCode.sendCode())
}

export async function verifyPasswordResetCode(attempt: PasswordResetAttempt, code: string): Promise<void> {
  requireClerkSuccess(await attempt.resetPasswordEmailCode.verifyCode({ code }))
  if (attempt.status !== 'needs_new_password') {
    throw new Error('Verify your email before choosing a new password.')
  }
}

export async function completePasswordReset(attempt: PasswordResetAttempt, password: string): Promise<void> {
  if (attempt.status === 'needs_new_password') {
    requireClerkSuccess(await attempt.resetPasswordEmailCode.submitPassword({
      password,
      signOutOfOtherSessions: true,
    }))
  }
  await finalizePasswordAttempt(attempt)
}

export async function finalizePasswordAttempt(attempt: Attempt): Promise<void> {
  if (attempt.status !== 'complete') {
    throw new Error('Finish the required verification before continuing.')
  }

  const result = await attempt.finalize({
    // Expo Router's auth layout handles both pending and active Clerk sessions.
    navigate: () => {},
  })
  requireClerkSuccess(result)
}
