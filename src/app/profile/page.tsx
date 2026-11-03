import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth/session';
import { getAvatarUrl, getProfile, listUserSessions } from '@/server/services/profile';
import {
  changeEmailAction,
  changePasswordAction,
  deleteAccountAction,
  removeAvatarAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  updateNameAction,
  uploadAvatarAction,
} from '@/server/actions/profile';
import { FormShell } from '@/components/form-shell';
import { Avatar } from '@/components/profile/avatar';
import { ProfileButton } from '@/components/profile/profile-button';
import { describeDevice } from '@/lib/devices';

const inputClass = 'block w-full rounded border px-3 py-2';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Cairo',
});

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) {
    redirect('/sign-in');
  }

  const [profile, sessions] = await Promise.all([
    getProfile(session.user.id),
    listUserSessions(session.user.id),
  ]);
  const photo = getAvatarUrl(profile);

  return (
    <main className="mx-auto max-w-2xl space-y-10 p-8">
      <div>
        <Link href="/" className="text-sm underline">
          Back to workspaces
        </Link>
        <h1 className="mt-2 text-2xl font-bold">Profile</h1>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Photo</h2>
        <div className="flex items-center gap-4">
          <Avatar name={profile.name} src={photo} size={80} />
          {photo && (
            <ProfileButton
              action={removeAvatarAction}
              label="Remove photo"
              pendingLabel="Removing..."
            />
          )}
        </div>
        <FormShell action={uploadAvatarAction} submitLabel="Upload photo">
          <input
            name="avatar"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="block w-full text-sm"
          />
          <p className="text-xs text-gray-500">JPEG, PNG or WebP, up to 4 MB.</p>
        </FormShell>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Name</h2>
        <FormShell action={updateNameAction} submitLabel="Save name" resetOnSuccess={false}>
          <input name="name" defaultValue={profile.name} className={inputClass} required />
        </FormShell>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Email</h2>
        <p className="text-sm">
          {profile.email}{' '}
          <span className="text-xs text-gray-500">
            {profile.emailVerified ? '(confirmed)' : '(not confirmed)'}
          </span>
        </p>
        <FormShell action={changeEmailAction} submitLabel="Change email">
          <input
            name="newEmail"
            type="email"
            placeholder="New email"
            className={inputClass}
            required
          />
        </FormShell>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Password</h2>
        <FormShell action={changePasswordAction} submitLabel="Change password">
          <input
            name="currentPassword"
            type="password"
            placeholder="Current password"
            autoComplete="current-password"
            className={inputClass}
            required
          />
          <input
            name="newPassword"
            type="password"
            placeholder="New password"
            autoComplete="new-password"
            className={inputClass}
            required
          />
          <input
            name="confirmPassword"
            type="password"
            placeholder="Repeat the new password"
            autoComplete="new-password"
            className={inputClass}
            required
          />
        </FormShell>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Devices</h2>
        <ul className="divide-y rounded border">
          {sessions.map((item) => {
            const isCurrent = item.id === session.session.id;
            return (
              <li key={item.id} className="flex items-center justify-between gap-4 p-3">
                <div>
                  <p className="text-sm font-medium">
                    {describeDevice(item.userAgent)}
                    {isCurrent && <span className="ml-2 text-xs text-green-700">This device</span>}
                  </p>
                  <p className="text-xs text-gray-500">
                    Last active {dateFormat.format(item.updatedAt)}
                    {item.ipAddress && ` · ${item.ipAddress}`}
                  </p>
                </div>
                {!isCurrent && (
                  <ProfileButton
                    action={revokeSessionAction.bind(null, item.id)}
                    label="Sign out"
                    pendingLabel="Signing out..."
                  />
                )}
              </li>
            );
          })}
        </ul>
        {sessions.length > 1 && (
          <ProfileButton
            action={revokeOtherSessionsAction}
            label="Sign out on every other device"
            pendingLabel="Signing out..."
          />
        )}
      </section>

      <section className="space-y-3 rounded border border-red-300 p-4">
        <h2 className="font-semibold text-red-700">Delete account</h2>
        <p className="text-sm text-gray-600">
          Your name, email and photo are removed and you leave every workspace. Payments, expenses
          and votes you recorded stay in the records as &quot;Deleted user&quot;. This cannot be
          undone.
        </p>
        <FormShell action={deleteAccountAction} submitLabel="Delete my account">
          <input
            name="password"
            type="password"
            placeholder="Your password"
            autoComplete="current-password"
            className={inputClass}
            required
          />
          <input name="confirm" placeholder="Type DELETE" className={inputClass} required />
        </FormShell>
      </section>
    </main>
  );
}
