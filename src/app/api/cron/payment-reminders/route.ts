import { isAuthorizedCron } from '@/server/cron';
import { unauthorizedResponse } from '@/server/http';
import { runPaymentReminders } from '@/server/jobs/payment-reminders';
import { pruneRateLimits } from '@/server/rate-limit';

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return unauthorizedResponse();
  }

  const summary = await runPaymentReminders();
  const prunedRateLimits = await pruneRateLimits();
  return Response.json({ ...summary, prunedRateLimits });
}
