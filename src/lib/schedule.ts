type MonthlySchedule = { dayOfMonth: number; hourUtc: number };

export const MONTHLY_CHARGES_SCHEDULE: MonthlySchedule = { dayOfMonth: 1, hourUtc: 3 };
export const PAYMENT_REMINDERS_SCHEDULE: MonthlySchedule = { dayOfMonth: 10, hourUtc: 7 };

export function toCronExpression({ dayOfMonth, hourUtc }: MonthlySchedule) {
  return `0 ${hourUtc} ${dayOfMonth} * *`;
}

export function nextMonthlyRun({ dayOfMonth, hourUtc }: MonthlySchedule, now = new Date()) {
  const thisMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), dayOfMonth, hourUtc),
  );
  if (thisMonth > now) {
    return thisMonth;
  }
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, dayOfMonth, hourUtc));
}
