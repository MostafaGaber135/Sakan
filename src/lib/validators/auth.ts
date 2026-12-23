import { z } from 'zod';
import { DEMO_EMAIL_RESERVED, isDemoEmail } from '@/lib/demo';
import {
  MAX_PASSWORD_LENGTH,
  missingPasswordRules,
  MIN_PASSWORD_LENGTH,
  OTP_LENGTH,
} from '@/lib/auth-policy';
import { normalizeOtpCode } from '@/lib/otp-code';

const MAX_NAME_LENGTH = 80;
const PASSWORDS_DIFFER = "Passwords don't match.";

export const newPasswordField = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
  .max(MAX_PASSWORD_LENGTH, `Use at most ${MAX_PASSWORD_LENGTH} characters.`)
  .superRefine((password, context) => {
    const missing = missingPasswordRules(password).filter((rule) => rule.id !== 'length');
    if (missing.length > 0) {
      context.addIssue({
        code: 'custom',
        message: `Password needs: ${missing.map((rule) => rule.label.toLowerCase()).join(', ')}.`,
      });
    }
  });

const emailField = z
  .string()
  .trim()
  .min(1, 'Enter your email.')
  .pipe(z.email('Enter a valid email.'));

export const signUpSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(MAX_NAME_LENGTH, `Name must be at most ${MAX_NAME_LENGTH} characters.`),
    email: emailField.refine((email) => !isDemoEmail(email), DEMO_EMAIL_RESERVED),
    password: newPasswordField,
    confirmPassword: z.string().min(1, 'Repeat your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: PASSWORDS_DIFFER,
    path: ['confirmPassword'],
  });

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your password.'),
});

export const requestPasswordResetSchema = z.object({
  email: emailField,
});

export const otpCodeField = z
  .string()
  .transform(normalizeOtpCode)
  .pipe(z.string().length(OTP_LENGTH, `Enter the ${OTP_LENGTH}-digit code from the email.`));

export const verifyEmailCodeSchema = z.object({
  email: emailField,
  code: otpCodeField,
});

export const resetPasswordSchema = z
  .object({
    email: emailField,
    code: otpCodeField,
    password: newPasswordField,
    confirmPassword: z.string().min(1, 'Repeat your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: PASSWORDS_DIFFER,
    path: ['confirmPassword'],
  });
