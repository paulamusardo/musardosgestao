/** Month-only adjustments use noon on the first day, safely within that month in Brazil. */
export function completionMonthTimestamp(month: string): string | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  return `${month}-01T15:00:00.000Z`;
}