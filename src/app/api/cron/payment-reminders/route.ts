import { isAuthorizedCron } from '@/server/cron';
import { unauthorizedResponse } from '@/server/http';
import { runPaymentReminders } from '@/server/jobs/payment-reminders';
import { pruneRateLimits } from '@/server/rate-limit';

// Reminders go out one at a time so each can carry the logo, which takes a while.
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return unauthorizedResponse();
  }

  const summary = await runPaymentReminders();
  const prunedRateLimits = await pruneRateLimits();
  return Response.json({ ...summary, prunedRateLimits });
}
