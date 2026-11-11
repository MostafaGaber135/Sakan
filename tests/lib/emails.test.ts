import { describe, expect, it } from 'vitest';
import {
  announcementEmail,
  changeEmailConfirmationEmail,
  invitationEmail,
  passwordChangedEmail,
  passwordResetEmail,
  paymentReminderEmail,
  emailLanguage,
} from '@/lib/emails';

describe('invitationEmail', () => {
  it('names the workspace, the inviter, the role and the link', () => {
    const email = invitationEmail({
      workspaceName: 'Nile Tower',
      inviterName: 'Mostafa',
      role: 'TREASURER',
      link: 'https://sakan.app/invitations/abc',
    });

    expect(email.subject).toBe('You are invited to Nile Tower on Sakan');
    expect(email.text).toContain(
      'Mostafa invited you to join Nile Tower on Sakan as the treasurer.',
    );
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
describe('changeEmailConfirmationEmail', () => {
  it('names the new email and keeps it on one line', () => {
    const email = changeEmailConfirmationEmail({
      name: 'Mostafa',
      newEmail: 'new@test.com\r\nBcc: attacker@evil.com',
      link: 'https://sakan.app/verify',
    });

    expect(email.text).toContain('change the email of your Sakan account to new@test.com Bcc');
    expect(email.text).toContain('https://sakan.app/verify');
  });
});

describe('announcementEmail', () => {
  it('keeps the message as written and keeps header text on one line', () => {
    const email = announcementEmail({
      name: 'Laila',
      workspaceName: 'Nile Tower',
      authorName: 'Mostafa Gaber',
      title: 'Water cut\non Tuesday',
      body: 'Fill your tanks.\nThe pump will be off.',
      link: 'https://sakan.app/announcements',
    });

    expect(email.subject).toBe('Nile Tower: Water cut on Tuesday');
    expect(email.text).toContain('Fill your tanks.\nThe pump will be off.');
    expect(email.text).toContain('Mostafa Gaber posted an announcement in Nile Tower:');
  });
});

describe('email html', () => {
  it('escapes user text and links the action button', () => {
    const email = announcementEmail({
      name: 'Laila',
      workspaceName: 'Nile Tower',
      authorName: 'Mostafa',
      title: 'Hello',
      body: '<script>alert(1)</script>',
      link: 'https://sakan.app/announcements',
    });

    expect(email.html).not.toContain('<script>alert(1)</script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('href="https://sakan.app/announcements"');
  });

  it('tells the owner when the password changes', () => {
    const email = passwordChangedEmail({ name: 'Laila', link: 'https://sakan.app/sign-in' });

    expect(email.subject).toBe('Your Sakan password was changed');
    expect(email.text).toContain('https://sakan.app/sign-in');
  });
});

describe('email logo', () => {
  it('shows the Sakan logo as an image from the app url', () => {
    const email = passwordResetEmail({ name: 'Laila', link: 'https://sakan.app/reset' });

    expect(email.html).toMatch(
      /<img src="https?:\/\/[^"]+\/icon\/192" width="32" height="32" alt="Sakan"/,
    );
  });
});

describe('emails in Arabic', () => {
  const arabic = emailLanguage('ar');

  it('writes the invitation in Arabic, right to left', () => {
    const email = invitationEmail(
      {
        workspaceName: 'برج النيل',
        inviterName: 'مصطفى',
        role: 'TREASURER',
        link: 'https://sakan.app/invitations/abc',
      },
      arabic,
    );

    expect(email.subject).toBe('دعوة للانضمام إلى برج النيل على سكن');
    expect(email.text).toContain('دعاك مصطفى للانضمام إلى برج النيل على سكن');
    expect(email.html).toContain('<html lang="ar" dir="rtl">');
    expect(email.html).toContain('إذا لم يعمل الزر');
    expect(email.html).not.toContain('You received this email');
  });

  it('counts hours with the Arabic plural', () => {
    const email = passwordResetEmail({ name: 'مصطفى', link: 'https://sakan.app/reset' }, arabic);

    expect(email.text).toContain('مرحبًا مصطفى،');
    expect(email.text).toContain('ينتهي الرابط بعد ساعة واحدة.');
  });

  it('keeps English emails left to right', () => {
    const email = passwordResetEmail({ name: 'Mostafa', link: 'https://sakan.app/reset' });

    expect(email.html).toContain('<html lang="en" dir="ltr">');
  });
});
