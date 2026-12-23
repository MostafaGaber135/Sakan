import 'server-only';
import { after } from 'next/server';
import { prisma } from '@/server/db';
import { importGooglePhoto } from '@/server/auth/google-photo';
import { isDemoEmail } from '@/lib/demo';

export const GOOGLE_PROVIDER_ID = 'google';

/** Both keys, or Google sign-in stays off and its button is hidden. */
export function googleCredentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function googleSignInEnabled() {
  return googleCredentials() !== null;
}

/** The ID token claims we read. It comes straight from Google's token endpoint. */
export type GoogleProfile = {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

function fallbackName(email: string) {
  return email.split('@')[0];
}

/** The pending codes and reset links a person could still use to get into this account. */
function pendingCodeFilter(userId: string, email: string) {
  return {
    OR: [
      {
        identifier: {
          in: ['email-verification', 'sign-in', 'forget-password'].map(
            (type) => `${type}-otp-${email}`,
          ),
        },
      },
      { identifier: { startsWith: `change-email-otp-${email}-` } },
      { identifier: { startsWith: 'reset-password:' }, value: userId },
    ],
  };
}

/**
 * Someone may have signed up with this email and a password without owning the mailbox. Google has
 * now proven who owns it, so in one transaction everything that unproven sign-up left behind is
 * removed: its password, sessions and pending codes. The name becomes Google's, the email is marked
 * verified and Google is linked. Better Auth then finds the linked account and signs the owner in.
 */
export async function secureUnverifiedAccount(profile: GoogleProfile) {
  const email = profile.email?.toLowerCase();
  if (!email || profile.email_verified !== true) {
    return false;
  }
  return prisma.$transaction(async (transaction) => {
    const user = await transaction.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });
    if (!user || user.emailVerified) {
      return false;
    }
    await transaction.account.deleteMany({ where: { userId: user.id } });
    await transaction.session.deleteMany({ where: { userId: user.id } });
    await transaction.verification.deleteMany({ where: pendingCodeFilter(user.id, email) });
    await transaction.user.update({
      where: { id: user.id },
      data: { name: profile.name?.trim() || fallbackName(email), emailVerified: true },
    });
    await transaction.account.create({
      data: { userId: user.id, providerId: GOOGLE_PROVIDER_ID, accountId: profile.sub },
    });
    return true;
  });
}

/**
 * The photo is fetched once, after the response, when this Google account is new to us. Whether the
 * person still has no photo is checked again then, so an uploaded one is never replaced.
 */
async function photoWanted(email: string, googleId: string) {
  const linked = await prisma.account.findFirst({
    where: { providerId: GOOGLE_PROVIDER_ID, accountId: googleId },
    select: { id: true },
  });
  if (linked) {
    return false;
  }
  const user = await prisma.user.findUnique({
    where: { email },
    select: { avatarPathname: true },
  });
  return !user?.avatarPathname;
}

/**
 * Runs after Google proves who signed in, before Better Auth looks for the account. The returned
 * fields replace Google's: the photo address is never stored, only the copy we make of it.
 */
export async function mapGoogleProfile(profile: GoogleProfile) {
  const email = profile.email?.toLowerCase() ?? '';
  // A demo email is refused in validateUserInfo; it must not touch the demo account first.
  if (profile.email_verified === true && email && !isDemoEmail(email)) {
    const photo = profile.picture;
    if (photo && (await photoWanted(email, profile.sub))) {
      after(() => importGooglePhoto(email, profile.sub, photo));
    }
    await secureUnverifiedAccount(profile);
  }
  return {
    name: profile.name?.trim() || fallbackName(email),
    // Overrides Google's picture, so its address is not saved.
    image: undefined,
  };
}

const TOKEN_FIELDS = [
  'accessToken',
  'refreshToken',
  'idToken',
  'accessTokenExpiresAt',
  'refreshTokenExpiresAt',
] as const;

/**
 * Sign-in needs nothing from Google afterwards, so no token is kept. Only the fields being written
 * are blanked, so an update that touches other columns stays as it was.
 */
export function withoutOAuthTokens<T extends object>(account: T): T {
  const cleaned = { ...account } as Record<string, unknown>;
  for (const field of TOKEN_FIELDS) {
    if (field in cleaned) {
      cleaned[field] = null;
    }
  }
  return cleaned as T;
}
