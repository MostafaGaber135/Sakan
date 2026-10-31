import { isAuthorizedCron } from '@/server/cron';
import { runPaymentReminders } from '@/server/jobs/payment-reminders';

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const summary = await runPaymentReminders();
  return Response.json(summary);
}
