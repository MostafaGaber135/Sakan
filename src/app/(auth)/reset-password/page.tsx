import { redirect } from 'next/navigation';

/** Resets now use a code on the forgot-password page; an old emailed link lands there. */
export default function ResetPasswordPage() {
  redirect('/forgot-password');
}
