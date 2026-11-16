export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
/** One-time codes for confirming an email, resetting a password and changing the email. */
export const OTP_LENGTH = 6;
export const OTP_TTL_MINUTES = 10;
export const OTP_ALLOWED_ATTEMPTS = 5;

export type PasswordRule = {
  id: string;
  label: string;
  required: boolean;
  test: (password: string) => boolean;
};

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: 'length',
    label: `At least ${MIN_PASSWORD_LENGTH} characters`,
    required: true,
    test: (password) => password.length >= MIN_PASSWORD_LENGTH,
  },
  {
    id: 'case',
    label: 'Uppercase and lowercase letters',
    required: true,
    test: (password) => /[a-z]/.test(password) && /[A-Z]/.test(password),
  },
  {
    id: 'digit',
    label: 'At least one number',
    required: true,
    test: (password) => /\d/.test(password),
  },
  {
    id: 'symbol',
    label: 'A symbol like ! @ # $ (recommended)',
    required: false,
    test: (password) => /[^A-Za-z0-9]/.test(password),
  },
];

export function missingPasswordRules(password: string) {
  return PASSWORD_RULES.filter((rule) => rule.required && !rule.test(password));
}
