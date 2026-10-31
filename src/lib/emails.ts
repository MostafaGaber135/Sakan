type EmailContent = {
    subject: string;
    text: string;
  };
  
  const ROLE_LABELS: Record<string, string> = {
    ADMIN: 'an admin',
    TREASURER: 'the treasurer',
    STAFF: 'a staff member',
    RESIDENT: 'a resident',
  };
  
  function oneLine(value: string) {
    return value.replace(/[\r\n]+/g, ' ').trim();
  }
  
  export function invitationEmail(input: {
    workspaceName: string;
    inviterName: string;
    role: string;
    link: string;
  }): EmailContent {
    const workspace = oneLine(input.workspaceName);
    return {
      subject: `You are invited to ${workspace} on Sakan`,
      text: [
        `${oneLine(input.inviterName)} invited you to join ${workspace} on Sakan as ${ROLE_LABELS[input.role] ?? 'a member'}.`,
        '',
        `Accept the invitation: ${input.link}`,
        '',
        'This link expires in 7 days. If you did not expect this email, you can ignore it.',
      ].join('\n'),
    };
  }
  
  export function passwordResetEmail(input: { name: string; link: string }): EmailContent {
    return {
      subject: 'Reset your Sakan password',
      text: [
        `Hi ${oneLine(input.name)},`,
        '',
        `Someone asked to reset the password of your Sakan account. If it was you, open this link: ${input.link}`,
        '',
        'The link expires in 1 hour. If you did not ask for this, ignore this email and your password stays the same.',
      ].join('\n'),
    };
  }
  
  export function verifyEmailEmail(input: { name: string; link: string }): EmailContent {
    return {
      subject: 'Confirm your email for Sakan',
      text: [
        `Hi ${oneLine(input.name)},`,
        '',
        `Confirm your email address by opening this link: ${input.link}`,
      ].join('\n'),
    };
  }
  
  export function paymentReminderEmail(input: {
    name: string;
    workspaceName: string;
    unitLabel: string;
    amount: string;
    link: string;
  }): EmailContent {
    const workspace = oneLine(input.workspaceName);
    return {
      subject: `${workspace}: ${input.amount} due for ${oneLine(input.unitLabel)}`,
      text: [
        `Hi ${oneLine(input.name)},`,
        '',
        `${oneLine(input.unitLabel)} in ${workspace} owes ${input.amount}.`,
        '',
        `See the statement: ${input.link}`,
      ].join('\n'),
    };
  }
export function changeEmailConfirmationEmail(input: {
  name: string;
  newEmail: string;
  link: string;
}): EmailContent {
  return {
    subject: 'Confirm the new email for your Sakan account',
    text: [
      `Hi ${oneLine(input.name)},`,
      '',
      `Someone asked to change the email of your Sakan account to ${oneLine(input.newEmail)}.`,
      '',
      `If it was you, confirm the change: ${input.link}`,
      '',
      'If you did not ask for this, ignore this email and change your password.',
    ].join('\n'),
  };
}
