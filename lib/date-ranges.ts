// Implements the date rules in docs/metric-definitions.md. Weeks start on Monday.

/**
 * The order history is a fixed export ending on 27 October 2025, so that day
 * stands in for "today". Update it when the export is replaced.
 */
export const DATA_TODAY = new Date(2025, 9, 27);

/** First day the order history covers. */
export const DATA_START = "2025-05-01";

/**
 * Part of every message about refused dates, so the page can tell a problem
 * with the dates from any other problem.
 */
export const DATE_PROBLEM = "Problem with the dates:";

export type DateRange = { startDate: string; endDate: string };

export type Interval = "day" | "week" | "month";

export function getLastWeek(today = DATA_TODAY): DateRange {
  const monday = daysSinceMonday(today);
  return {
    startDate: dayInMonthOf(today, today.getDate() - monday - 7),
    endDate: dayInMonthOf(today, today.getDate() - monday - 1),
  };
}

export function getThisWeek(today = DATA_TODAY): DateRange {
  return {
    startDate: dayInMonthOf(today, today.getDate() - daysSinceMonday(today)),
    endDate: dayInMonthOf(today, today.getDate()),
  };
}

export function getLastMonth(today = DATA_TODAY): DateRange {
  return {
    startDate: toIsoDate(
      new Date(today.getFullYear(), today.getMonth() - 1, 1),
    ),
    endDate: dayInMonthOf(today, 0),
  };
}

export function getThisMonth(today = DATA_TODAY): DateRange {
  return {
    startDate: dayInMonthOf(today, 1),
    endDate: dayInMonthOf(today, today.getDate()),
  };
}

/** The last `days` full days, ending yesterday because today is not over. */
export function getLastDays(days: number, today = DATA_TODAY): DateRange {
  return {
    startDate: dayInMonthOf(today, today.getDate() - days),
    endDate: dayInMonthOf(today, today.getDate() - 1),
  };
}

/** Used when a question is vague about its dates, or gives none. */
export const getDefaultRange = () => getLastDays(30);

/** From a date up to yesterday, the last full day. */
export function getSince(startDate: string, today = DATA_TODAY): DateRange {
  return { startDate, endDate: dayInMonthOf(today, today.getDate() - 1) };
}

/** The last `weeks` full Monday to Sunday weeks, ending with last week. */
export function getLastWeeks(weeks: number, today = DATA_TODAY): DateRange {
  const monday = today.getDate() - daysSinceMonday(today);
  return {
    startDate: dayInMonthOf(today, monday - 7 * weeks),
    endDate: dayInMonthOf(today, monday - 1),
  };
}

/** Consecutive days, weeks or months covering the range, cut to its ends. */
export function splitRange(
  { startDate, endDate }: DateRange,
  interval: Interval,
): DateRange[] {
  const ranges: DateRange[] = [];
  let start = startDate;
  while (start <= endDate) {
    const [year, month, day] = start.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const last = {
      day: day,
      week: day + 6 - daysSinceMonday(date),
      month: new Date(year, month, 0).getDate(),
    }[interval];
    const end = dayInMonthOf(date, last);
    ranges.push({ startDate: start, endDate: end < endDate ? end : endDate });
    start = dayInMonthOf(date, last + 1);
  }
  return ranges;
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
