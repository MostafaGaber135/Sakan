import { redirect } from 'next/navigation';

/** Old reset links land on the forgot-password page, which now uses a code. */
export default function ResetPasswordPage() {
  redirect('/forgot-password');
}
