// Implements the date rules in docs/metric-definitions.md. "Today" is the
// calendar day of `today` in the local time zone; weeks start on Monday.

export type DateRange = { startDate: string; endDate: string };

export function getLastWeek(today = new Date()): DateRange {
  const monday = daysSinceMonday(today);
  return {
    startDate: dayInMonthOf(today, today.getDate() - monday - 7),
    endDate: dayInMonthOf(today, today.getDate() - monday - 1),
  };
}

export function getThisWeek(today = new Date()): DateRange {
  return {
    startDate: dayInMonthOf(today, today.getDate() - daysSinceMonday(today)),
    endDate: dayInMonthOf(today, today.getDate()),
  };
}

export function getLastMonth(today = new Date()): DateRange {
  return {
    startDate: toIsoDate(
      new Date(today.getFullYear(), today.getMonth() - 1, 1),
    ),
    endDate: dayInMonthOf(today, 0),
  };
}

export function getThisMonth(today = new Date()): DateRange {
  return {
    startDate: dayInMonthOf(today, 1),
    endDate: dayInMonthOf(today, today.getDate()),
  };
}

function daysSinceMonday(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** Days outside the month roll into its neighbours, so day 0 is the last day of the previous month. */
function dayInMonthOf(date: Date, day: number): string {
  return toIsoDate(new Date(date.getFullYear(), date.getMonth(), day));
}

function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
