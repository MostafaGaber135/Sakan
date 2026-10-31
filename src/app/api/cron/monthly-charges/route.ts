import { isAuthorizedCron } from '@/server/cron';
import { runMonthlyCharges } from '@/server/jobs/monthly-charges';

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const summary = await runMonthlyCharges();
  return Response.json(summary);
}
