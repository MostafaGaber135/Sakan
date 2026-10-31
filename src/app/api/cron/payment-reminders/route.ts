import { isAuthorizedCron } from '@/server/cron';
import { runPaymentReminders } from '@/server/jobs/payment-reminders';
import { pruneRateLimits } from '@/server/rate-limit';

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const summary = await runPaymentReminders();
  const prunedRateLimits = await pruneRateLimits();
  return Response.json({ ...summary, prunedRateLimits });
}
