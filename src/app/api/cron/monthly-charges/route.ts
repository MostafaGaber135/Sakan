import { isAuthorizedCron } from '@/server/cron';
import { unauthorizedResponse } from '@/server/http';
import { runMonthlyCharges } from '@/server/jobs/monthly-charges';

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return unauthorizedResponse();
  }

  const summary = await runMonthlyCharges();
  return Response.json(summary);
}
