const minutes = (count: number) => (count === 1 ? '1 minute' : `${count} minutes`);

export const auth = {
  email: 'Email',
  password: 'Password',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  backToSignIn: 'Back to sign in',
  code: 'Code from the email',
  resendCode: 'Send a new code',
  codeSent: 'Code sent',
  google: {
    continue: 'Continue with Google',
    or: 'or',
    cancelledTitle: 'Google sign-in was cancelled',
    cancelledBody: 'Nothing changed. Try again, or use your email.',
    unverifiedTitle: 'Google has not confirmed this email',
    unverifiedBody: 'Confirm it in your Google account, or sign in with your email and a code.',
    failedTitle: 'Google sign-in did not work',
    failedBody: 'Please try again in a moment, or use your email.',
  },
  signIn: {
    title: 'Sign in to Sakan',
    description: 'Use the email your building invited.',
    submit: 'Sign in',
    forgot: 'Forgot password?',
    newHere: 'New to Sakan?',
    createAccount: 'Create an account',
    pausedBody: 'For your security we paused sign-in for a while.',
    passwordChangedTitle: 'Password changed',
    passwordChangedBody: 'Sign in with your new password. Your other devices were signed out.',
    deletedTitle: 'Account deleted',
    deletedBody:
      'Your personal details are gone. Payments and expenses you recorded stay in the books as “Deleted user”.',
  },
  signUp: {
    title: 'Create your account',
    description: "You'll join a building with an invitation link, or create one.",
    fullName: 'Full name',
    confirmPassword: 'Confirm password',
    submit: 'Create account',
    haveAccount: 'Already have an account?',
    signIn: 'Sign in',
  },
  verify: {
    signedUpTitle: 'Check your inbox',
    signedUpLead: 'We sent a 6-digit code to',
    unverifiedTitle: 'Confirm your email first',
    unverifiedLead: 'Your account is not activated yet. We just sent a new code to',
    enterIt: (validFor: number) =>
      `Enter it below to activate your account. It works for ${minutes(validFor)}.`,
    submit: 'Activate account',
    cantFind: (email: string) =>
      `Can't find it? Check your spam folder, or make sure ${email} is spelled right.`,
  },
  forgot: {
    title: 'Reset your password',
    description: "Enter your email and we'll send you a code to set a new one.",
    submit: 'Send code',
    sentTitle: 'Check your inbox',
    sentBefore: 'If an account exists for',
    sentAfter: (validFor: number) =>
      `, a code is on its way. Enter it below with your new password. It works for ${minutes(validFor)}.`,
    resendIn: (countdown: string) => `Resend in ${countdown}`,
  },
  reset: {
    newPassword: 'New password',
    repeatPassword: 'Repeat new password',
    signOutEverywhere: "You'll be signed out on every other device.",
    submit: 'Set new password',
  },
  strength: {
    mustHave: 'Your password must have:',
    label: (strength: string) => `Strength: ${strength}`,
    levels: ['Too short', 'Weak', 'Fair', 'Good', 'Strong'],
    done: ' (done)',
    missing: ' (missing)',
    rules: {
      length: (min: number) => `At least ${min} characters`,
      case: 'Uppercase and lowercase letters',
      digit: 'At least one number',
      symbol: 'A symbol like ! @ # $ (recommended)',
    },
  },
  showcase: {
    eyebrow: 'Sakan · Building management',
    headline: 'Run your building like everyone can see the books.',
    features: [
      {
        title: 'Fees and expenses, in the open',
        body: 'Every unit sees what it owes and where the money went.',
      },
      {
        title: 'Maintenance that gets done',
        body: 'Report a problem, assign it, and follow it to the end.',
      },
      {
        title: 'One place for the building',
        body: 'Announcements, polls and reminders reach every resident.',
      },
    ],
  },
};
