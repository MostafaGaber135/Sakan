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
    subject: 'Your Sakan password reset code',
    heading: 'Reset your password',
    body: 'Someone asked to reset the password of your Sakan account. If it was you, enter this code on the reset page:',
    footnote: (minutes: number) =>
      `The code expires in ${plural(minutes, 'minute', 'minutes')}. If you did not ask for this, ignore this email and your password stays the same.`,
  },
  verification: {
    subject: 'Your Sakan confirmation code',
    heading: 'Confirm your email',
    body: 'Welcome to Sakan. Enter this code to confirm your email and finish setting up your account:',
    footnote: (minutes: number) =>
      `The code expires in ${plural(minutes, 'minute', 'minutes')}. If you did not sign up, ignore this email.`,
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
    subject: 'Your code to change your Sakan email',
    heading: 'Confirm your new email',
    body: 'Someone asked to make this address the email of a Sakan account. If it was you, enter this code on your account page:',
    footnote: (minutes: number) =>
      `The code expires in ${plural(minutes, 'minute', 'minutes')}. If you did not ask for this, ignore this email.`,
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
    footnote:
      "If you didn't do this, reset your password right away from the sign-in page and contact your building's admin.",
  },
};
