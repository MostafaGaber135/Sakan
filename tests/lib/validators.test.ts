import { describe, expect, it } from 'vitest';
import { addResidentSchema } from '@/lib/validators/resident';
import { paymentSchema } from '@/lib/validators/ledger';
import { changePasswordSchema, deleteAccountSchema } from '@/lib/validators/profile';
import { signUpSchema } from '@/lib/validators/auth';
import { missingPasswordRules } from '@/lib/auth-policy';

const baseForm = { unitId: 'unit-1', userId: 'user-1', type: 'OWNER' };

describe('addResidentSchema', () => {
  it('treats a missing checkbox as not representative', () => {
    const result = addResidentSchema.parse(baseForm);

    expect(result.isRepresentative).toBe(false);
  });

  it('treats a checked checkbox as representative', () => {
    const result = addResidentSchema.parse({ ...baseForm, isRepresentative: 'on' });

    expect(result.isRepresentative).toBe(true);
  });
});

describe('paymentSchema', () => {
  it('turns the typed amount into piasters', () => {
    const result = paymentSchema.parse({ unitId: 'unit-1', amount: '350.5' });

    expect(result.amount).toBe(35050);
    expect(result.description).toBe('');
  });

  it.each(['0', '-10', 'abc', '1.234'])('refuses an amount of "%s"', (amount) => {
    const result = paymentSchema.safeParse({ unitId: 'unit-1', amount });

    expect(result.success).toBe(false);
  });
});
describe('changePasswordSchema', () => {
  it('refuses new passwords that do not match', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old-password',
      newPassword: 'New-password-1',
      confirmPassword: 'New-password-2',
    });

    expect(result.success).toBe(false);
  });

  it('accepts matching new passwords', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old-password',
      newPassword: 'New-password-1',
      confirmPassword: 'New-password-1',
    });

    expect(result.success).toBe(true);
  });
});

describe('deleteAccountSchema', () => {
  it('needs the word DELETE to confirm', () => {
    expect(deleteAccountSchema.safeParse({ password: 'secret', confirm: 'delete' }).success).toBe(
      false,
    );
    expect(deleteAccountSchema.safeParse({ password: 'secret', confirm: 'DELETE' }).success).toBe(
      true,
    );
  });
});

describe('signUpSchema', () => {
  const valid = {
    name: 'Laila Hassan',
    email: 'laila@test.com',
    password: 'Nile-Tower-7',
    confirmPassword: 'Nile-Tower-7',
  };

  it('accepts a complete sign-up', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it('refuses a password without uppercase letters or numbers', () => {
    const result = signUpSchema.safeParse({
      ...valid,
      password: 'niletower',
      confirmPassword: 'niletower',
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(
      'Password needs: uppercase and lowercase letters, at least one number.',
    );
  });

  it('refuses passwords that do not match', () => {
    const result = signUpSchema.safeParse({ ...valid, confirmPassword: 'Nile-Tower-8' });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(['confirmPassword']);
  });

  it('refuses an empty name and an invalid email', () => {
    const result = signUpSchema.safeParse({ ...valid, name: ' ', email: 'not-an-email' });

    expect(result.error?.issues.map((issue) => issue.path[0]).sort()).toEqual(['email', 'name']);
  });
});

describe('missingPasswordRules', () => {
  it('lists only the required rules a password misses', () => {
    expect(missingPasswordRules('short').map((rule) => rule.id)).toEqual([
      'length',
      'case',
      'digit',
    ]);
    expect(missingPasswordRules('Long-enough-1')).toEqual([]);
  });
});
