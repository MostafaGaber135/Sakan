import { describe, expect, it } from 'vitest';
import { invitationEmail, passwordResetEmail, paymentReminderEmail } from '@/lib/emails';

describe('invitationEmail', () => {
  it('names the workspace, the inviter, the role and the link', () => {
    const email = invitationEmail({
      workspaceName: 'Nile Tower',
      inviterName: 'Mostafa',
      role: 'TREASURER',
      link: 'https://sakan.app/invitations/abc',
    });

    expect(email.subject).toBe('You are invited to Nile Tower on Sakan');
    expect(email.text).toContain('Mostafa invited you to join Nile Tower on Sakan as the treasurer.');
    expect(email.text).toContain('https://sakan.app/invitations/abc');
  });

  it('keeps the subject on one line even if the workspace name has new lines', () => {
    const email = invitationEmail({
      workspaceName: 'Nile Tower\r\nBcc: attacker@evil.com',
      inviterName: 'Mostafa',
      role: 'RESIDENT',
      link: 'https://sakan.app/invitations/abc',
    });

    expect(email.subject).not.toMatch(/[\r\n]/);
  });
});

describe('passwordResetEmail', () => {
  it('includes the link and says how long it lasts', () => {
    const email = passwordResetEmail({ name: 'Mostafa', link: 'https://sakan.app/reset?token=x' });

    expect(email.text).toContain('https://sakan.app/reset?token=x');
    expect(email.text).toContain('1 hour');
  });
});

describe('paymentReminderEmail', () => {
  it('puts the amount and the unit in the subject', () => {
    const email = paymentReminderEmail({
      name: 'Mostafa',
      workspaceName: 'Nile Tower',
      unitLabel: 'Block A · Unit 101',
      amount: '350.00 EGP',
      link: 'https://sakan.app/statement',
    });

    expect(email.subject).toBe('Nile Tower: 350.00 EGP due for Block A · Unit 101');
  });
});