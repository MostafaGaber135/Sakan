const hours = (count: number) => (count === 1 ? '1 hour' : `${count} hours`);

export const auth = {
  email: 'Email',
  password: 'Password',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  backToSignIn: 'Back to sign in',
  resendLink: 'Resend link',
  linkSent: 'Link sent',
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
    confirmFirstTitle: 'Confirm your email first',
    confirmFirstBody: (email: string) =>
      `Your account isn't activated yet. We just sent a new activation link to ${email} — open it, then you're in.`,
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
    signedUpLead: 'We sent an activation link to',
    unverifiedTitle: 'Confirm your email first',
    unverifiedLead: 'Your account is not activated yet. We just sent a new link to',
    openIt: (validFor: number) =>
      `Open it to activate your account — the link works for ${hours(validFor)}.`,
    cantFind: (email: string) =>
      `Can't find it? Check your spam folder, or make sure ${email} is spelled right.`,
  },
  forgot: {
    title: 'Reset your password',
    description: "Enter your email and we'll send you a link to set a new one.",
    submit: 'Send reset link',
    sentTitle: 'Check your inbox',
    sentBefore: 'If an account exists for',
    sentAfter: (validFor: number) =>
      `, a reset link is on its way. The link works for ${hours(validFor)}.`,
    resendIn: (countdown: string) => `Resend in ${countdown}`,
  },
  reset: {
    title: 'Choose a new password',
    newPassword: 'New password',
    repeatPassword: 'Repeat new password',
    signOutEverywhere: "You'll be signed out on every other device.",
    submit: 'Set new password',
    expiredTitle: 'This link has expired',
    expiredBody: (validFor: number) =>
      `Reset links work for ${hours(validFor)} and only once. Ask for a new one and use the latest email.`,
    sendNewLink: 'Send a new link',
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
