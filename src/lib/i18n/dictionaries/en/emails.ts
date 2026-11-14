const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const emails = {
  chrome: {
    brand: 'Sakan',
    footer:
      'You received this email because of your account on Sakan, the app your building uses for fees, expenses and announcements.',
    copyLink: 'If the button does not work, copy this link into your browser:',
  },
  greet: (name: string) => `Hi ${name},`,
  aMember: 'a member',
  invitation: {
    subject: (workspace: string) => `You are invited to ${workspace} on Sakan`,
    heading: (workspace: string) => `Join ${workspace} on Sakan`,
    body: (inviter: string, workspace: string, role: string) =>
      `${inviter} invited you to join ${workspace} on Sakan as ${role}.`,
    action: 'Accept the invitation',
    footnote: (days: number) =>
      `This link expires in ${plural(days, 'day', 'days')}. If you did not expect this email, you can ignore it.`,
  },
  passwordReset: {
    subject: 'Reset your Sakan password',
    heading: 'Reset your password',
    body: 'Someone asked to reset the password of your Sakan account. If it was you, use the button below.',
    action: 'Reset password',
    footnote: (hours: number) =>
      `The link expires in ${plural(hours, 'hour', 'hours')}. If you did not ask for this, ignore this email and your password stays the same.`,
  },
  verification: {
    subject: 'Confirm your email for Sakan',
    heading: 'Confirm your email',
    body: 'Welcome to Sakan. Confirm your email address to finish setting up your account.',
    action: 'Confirm email',
  },
  paymentReminder: {
    subject: (workspace: string, amount: string, unit: string) =>
      `${workspace}: ${amount} due for ${unit}`,
    body: (unit: string, workspace: string, amount: string) =>
      `${unit} in ${workspace} owes ${amount}.`,
    action: 'See the statement',
    unitLabel: (building: string, number: string) => `${building} · Unit ${number}`,
  },
  changeEmail: {
    subject: 'Confirm the new email for your Sakan account',
    heading: 'Confirm your new email',
    body: (email: string) => `Someone asked to change the email of your Sakan account to ${email}.`,
    action: 'Confirm the change',
    footnote: 'If you did not ask for this, ignore this email and change your password.',
  },
  announcement: {
    subject: (workspace: string, title: string) => `${workspace}: ${title}`,
    intro: (author: string, workspace: string) =>
      `${author} posted an announcement in ${workspace}:`,
    action: 'See all announcements',
  },
  passwordChanged: {
    subject: 'Your Sakan password was changed',
    heading: 'Your password was changed',
    body: 'The password of your Sakan account was just changed, and you were signed out on your other devices.',
    action: 'Sign in to Sakan',
    footnote:
      "If you didn't do this, reset your password right away from the sign-in page and contact your building's admin.",
  },
};
