// Wraps each metric function as a tool. The descriptions use the words
// merchants use in their Monday report requests, so the model can match a
// question to a metric. Results are shaped so a chart can be drawn from them.
import { tool, type InferUITools, type UIDataTypes, type UIMessage } from "ai";
import { z } from "zod";
import {
  DATA_START,
  DATE_PROBLEM,
  getDefaultRange,
  getThisWeek,
  splitRange,
  type DateRange,
} from "./date-ranges.ts";
import * as metrics from "./metrics.ts";
import {
  getProductTitles,
  PRODUCT_CATEGORIES,
  SALES_CHANNELS,
  type ProductCategory,
} from "./orders.ts";

export type ChartResult = {
  metric: string;
  startDate: string;
  endDate: string;
  /** Whether the merchant named the dates, or the default was used. */
  datesFrom?: "question" | "default";
  /**
   * - number: one figure
   * - line: an amount or rate over time
   * - column: a count per day, week or month
   * - stacked: total sales per period, split into kept and refunded
   * - bar: named things ranked against each other
   * - table: one row per returned item
   */
  chart: "number" | "line" | "column" | "stacked" | "bar" | "table";
  unit: "money" | "count" | "percent";
  /** Totals for a table, so the model never has to count its rows. */
  counts?: { total: number; byProduct: Record<string, number> };
  /** What the result is about: "the whole store", or one category. */
  covers?: string;
  /**
   * Every product a category filter covers. The category can be wider than the
   * merchant's word, and this lets the summary say so.
   */
  categoryProducts?: string[];
  /**
   * The last two periods of a trend and the difference between them, so the
   * model never has to work out which period came before.
   */
  comparison?: {
    latest: { period: string; value: number | null };
    previous: { period: string; value: number | null };
    change: number | null;
  };
  /** One entry per bar, point or row. */
  data: ChartPoint[];
};

export type ChartPoint = {
  label: string;
  /** Null when there is nothing to measure, such as a rate with no orders. */
  value: number | null;
  totalSales?: number;
  refunds?: number;
  orders?: number;
  customers?: number;
  repeatCustomers?: number;
  category?: string;
  reasons?: Record<string, number>;
  /** Set on each row of a returns table, where `value` is always 1 item. */
  item?: {
    returnDate: string;
    variant: string;
    reason: string;
    refund: number;
  };
};

const DATA_END = getThisWeek().endDate;

const isoDate = (description: string) =>
  z
    .string(`${DATE_PROBLEM} a date is missing.`)
    .refine((date) => {
      const parsed = new Date(`${date}T00:00:00Z`);
      return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === date
      );
    }, `${DATE_PROBLEM} use a real date written as YYYY-MM-DD.`)
    .refine(
      (date) => date >= DATA_START && date <= DATA_END,
      `${DATE_PROBLEM} the order history only covers ${DATA_START} to ${DATA_END}.`,
    )
    .describe(`${description}, as YYYY-MM-DD. Included in the result.`);

const dates = {
  startDate: isoDate("First day"),
  endDate: isoDate("Last day"),
  datesFrom: z
    .enum(["question", "default"])
    .describe(
      "question when the merchant names a period, such as 'last week', 'in august', 'since labor day' or 'last 30 days'. default when they give no dates or only a vague word, such as 'recently', 'lately' or 'rn'.",
    )
    .catch("default"),
};

const interval = z
  .enum(["total", "day", "week", "month"])
  .describe(
    "Use day, week or month for a trend, such as 'by week', 'per day' or 'is it growing'. Otherwise use total.",
  );

const category = z
  .enum(PRODUCT_CATEGORIES)
  .optional()
  .describe(
    "Only when the merchant names a type of product, and only one of these five. Jackets, coats, parkas and puffers are Outerwear; jeans and chinos are Bottoms; tees, shirts, hoodies and sweatshirts are Tops; sweaters and cardigans are Knitwear; beanies, gloves and scarves are Accessories. Leave out when the type fits none of these, such as shoes or boots.",
  )
  // A type the store does not have means no filter, not a failed question.
  // `ctx` is missing when the schema is described to the model.
  .catch((ctx) => {
    const sent = String(ctx?.value).trim().toLowerCase();
    return PRODUCT_CATEGORIES.find((name) => name.toLowerCase() === sent);
  });

const inOrder = ({ startDate, endDate }: DateRange) => startDate <= endDate;
const orderMessage = `${DATE_PROBLEM} startDate must be on or before endDate.`;

const trendInput = z
  .object({ ...dates, groupBy: interval })
  .refine(inOrder, orderMessage);

/** The chart name and products for an optional category filter. */
const named = (name: string, filter?: ProductCategory) => ({
  metric: filter ? `${name}: ${filter}` : name,
  covers: filter ?? "the whole store",
  ...(filter && { categoryProducts: getProductTitles(filter) }),
});

const round = (value: number) => Math.round(value * 100) / 100;

/** One number for the whole range, or one point per day, week or month. */
function overTime(
  metric: string,
  unit: ChartResult["unit"],
  trendChart: "line" | "column" | "stacked",
  {
    startDate,
    endDate,
    groupBy,
  }: Omit<z.infer<typeof trendInput>, "datesFrom">,
  measure: (range: DateRange) => Omit<ChartPoint, "label">,
): ChartResult {
  const range = { startDate, endDate };
  const periods = groupBy === "total" ? [range] : splitRange(range, groupBy);
  const data = periods.map((period) => ({
    label:
      period.startDate === period.endDate
        ? period.startDate
        : `${period.startDate} to ${period.endDate}`,
    ...measure(period),
  }));
  return {
    metric,
    ...range,
    chart: groupBy === "total" ? "number" : trendChart,
    unit,
    ...(data.length > 1 && { comparison: compareLastTwo(data) }),
    data,
  };
}

function compareLastTwo(data: ChartPoint[]): ChartResult["comparison"] {
  const [previous, latest] = data
    .slice(-2)
    .map(({ label, value }) => ({ period: label, value }));
  return {
    latest,
    previous,
    change:
      latest.value === null || previous.value === null
        ? null
        : round(latest.value - previous.value),
  };
}

/**
 * Only the default ranges can come from the default, so any other dates must
 * have come from the question, whatever the model says.
 */
function whereDatesCameFrom({
  startDate,
  endDate,
  datesFrom,
}: DateRange & Pick<ChartResult, "datesFrom">): ChartResult["datesFrom"] {
  const defaults = [
    getDefaultRange(),
    { startDate: DATA_START, endDate: DATA_END },
  ];
  return defaults.some(
    (range) => range.startDate === startDate && range.endDate === endDate,
  )
    ? datesFrom
    : "question";
}

/**
 * Build a fresh set for each question: once one tool has run, any other call
 * is refused, even if a model ignores the request not to call in parallel.
 */
export function createMetricTools() {
  let used = false;
  const once =
    <Input extends DateRange & Pick<ChartResult, "datesFrom">>(
      run: (input: Input) => ChartResult,
    ) =>
    (input: Input): ChartResult => {
      if (used) throw new Error("Only one tool call is allowed per question.");
      used = true;
      return { ...run(input), datesFrom: whereDatesCameFrom(input) };
    };

  return {
    totalSales: tool({
      description:
        "How much the store sold, before refunds. For questions like 'revenue last month', 'sales by week', 'sales per day', 'total sales for each week', 'sales have been weird lately, what's going on', 'online store sales only' or 'pos vs online split'. Can show one sales channel or compare them all. It cannot split sales by product or category.",
      inputSchema: z
        .object({
          ...dates,
          groupBy: z
            .enum(["total", "day", "week", "month", "channel"])
            .describe(
              "channel to compare where sales came from, for 'pos vs online'. day, week or month for a trend, such as 'by week' or 'per day'. Otherwise use total.",
            ),
          channel: z
            .enum(SALES_CHANNELS)
            .optional()
            .describe(
              "Only when the merchant asks for one sales channel, such as 'online store only'. Leave out to compare channels. POS, in person and in store mean Point of Sale.",
            ),
        })
        .refine(inOrder, orderMessage),
      execute: once(({ startDate, endDate, groupBy, channel }): ChartResult => {
        if (groupBy === "channel") {
          return {
            metric: "Sales by channel",
            startDate,
            endDate,
            chart: "bar",
            unit: "money",
            data: SALES_CHANNELS.map((name) => ({
              label: name,
              value: metrics.getTotalSales(startDate, endDate, name),
            })).sort((a, b) => b.value - a.value),
          };
        }
        return overTime(
          channel ? `Total sales: ${channel}` : "Total sales",
          "money",
          "line",
          { startDate, endDate, groupBy },
          (range) => ({
            value: metrics.getTotalSales(
              range.startDate,
              range.endDate,
              channel,
            ),
          }),
        );
      }),
    }),

    netSales: tool({
      description:
        "How much the store kept after refunds, shown next to total sales and refunds. Only for what was kept after refunds, or for sales and refunds together, such as 'are returns eating my sales', 'sales and returns on one chart' or 'what did we make after refunds'. Not for whether refunds are high, bad or going up: use returns for that. A refund counts on the day the order was placed, not the day it was refunded. Covers the whole store: it cannot split sales by product or category.",
      inputSchema: trendInput,
      execute: once((input) =>
        overTime("Net sales", "money", "stacked", input, (range) => {
          const total = metrics.getTotalSales(range.startDate, range.endDate);
          const net = metrics.getNetSales(range.startDate, range.endDate);
          return { value: net, totalSales: total, refunds: round(total - net) };
        })),
    }),

    totalOrders: tool({
      description:
        "How many orders came in. For questions like 'how many orders did we get last week', 'are orders picking up' or 'orders per day'.",
      inputSchema: trendInput,
      execute: once((input) =>
        overTime("Total orders", "count", "column", input, (range) => ({
          value: metrics.getTotalOrders(range.startDate, range.endDate),
        }))),
    }),

    averageOrderValue: tool({
      description:
        "How much a typical order is worth. For questions like 'average order size', 'AOV', 'basket size' or 'how much do people spend per order'.",
      inputSchema: trendInput,
      execute: once((input) =>
        overTime("Average order value", "money", "line", input, (range) => {
          const orders = metrics.getTotalOrders(range.startDate, range.endDate);
          const value = metrics.getAverageOrderValue(
            range.startDate,
            range.endDate,
          );
          return { value: orders ? round(value) : null, orders };
        })),
    }),

    bestSellers: tool({
      description:
        "Which products sold the most, ranked by units sold. For questions like 'top products', 'best seller since summer', 'what sold best this season' or 'what should I reorder before Black Friday / BFCM'. Can be limited to one type of product. It ranks by units, not by revenue, and does not know stock levels.",
      inputSchema: z
        .object({ ...dates, category })
        .refine(inOrder, orderMessage),
      execute: once(({ startDate, endDate, category }): ChartResult => ({
        ...named("Best sellers", category),
        startDate,
        endDate,
        chart: "bar",
        unit: "count",
        data: metrics
          .getBestSellers(startDate, endDate, category)
          .map((product) => ({
            label: product.productTitle,
            value: product.quantitySold,
          })),
      })),
    }),

    returns: tool({
      description:
        "What customers sent back and why, counted on the day it came back. For questions like 'which jackets came back last week', 'jakets returnd last wk', 'which coats got returned most', 'most returned category', 'how are returns doing', 'are refunds high', 'are returns going up' or 'is it a sizing thing'. Gives the reasons, such as too small, too large or defective. It counts returned items: it does not give a return rate or an amount of money over time.",
      inputSchema: z
        .object({
          ...dates,
          groupBy: z
            .enum(["item", "product", "category", "day", "week", "month"])
            .describe(
              "product to rank what is returned most: always use it when the merchant says 'most', 'top', 'worst' or asks for a ranking, such as 'which coats got returned most', and for 'returns by product'. item to list each thing that came back, only when there is no ranking word, such as 'which jackets came back' or 'what was returned'. category to compare types of product. day, week or month for a trend. Use week for 'how are returns doing' and for whether returns or refunds are high, bad or going up, unless the merchant names another period.",
            )
            // "Return rate" can lead a model to send "total" or "rate" here.
            .catch("week"),
          category,
        })
        .refine(inOrder, orderMessage),
      execute: once(({ startDate, endDate, groupBy, category }): ChartResult => {
        const returned = (range: DateRange) =>
          metrics
            .getReturns(range.startDate, range.endDate)
            .products.filter(
              (product) => !category || product.productCategory === category,
            );
        const countReturned = (range: DateRange) =>
          returned(range).reduce((sum, item) => sum + item.returned, 0);

        const title = named("Returns", category);

        if (groupBy === "item") {
          const range = { startDate, endDate };
          return {
            ...title,
            startDate,
            endDate,
            chart: "table",
            unit: "count",
            counts: {
              total: countReturned(range),
              byProduct: Object.fromEntries(
                returned(range).map((product) => [
                  product.productTitle,
                  product.returned,
                ]),
              ),
            },
            data: metrics
              .getReturns(startDate, endDate)
              .items.filter(
                (item) => !category || item.productCategory === category,
              )
              .map((item) => ({
                label: item.productTitle,
                value: 1,
                item: {
                  returnDate: item.returnDate,
                  variant: item.variant,
                  reason: item.returnReason,
                  refund: item.refundCents / 100,
                },
              })),
          };
        }

        if (groupBy !== "product" && groupBy !== "category") {
          return {
            ...overTime(
              title.metric,
              "count",
              "column",
              { startDate, endDate, groupBy },
              (range) => ({
                value: countReturned(range),
              }),
            ),
            ...title,
          };
        }

        const products = returned({ startDate, endDate });
        const byCategory = new Map<string, number>();
        for (const { productCategory, returned: count } of products) {
          byCategory.set(
            productCategory,
            (byCategory.get(productCategory) ?? 0) + count,
          );
        }
        return {
          ...title,
          startDate,
          endDate,
          chart: "bar",
          unit: "count",
          data:
            groupBy === "product"
              ? products.map((product) => ({
                  label: product.productTitle,
                  value: product.returned,
                  category: product.productCategory,
                  reasons: product.reasons,
                }))
              : [...byCategory]
                  .map(([label, value]) => ({ label, value }))
                  .sort((a, b) => b.value - a.value),
        };
      }),
    }),

    repeatCustomerRate: tool({
      description:
        "What share of customers had bought from the store before, with how many there were. It is a share of customers, not of orders. For questions like 'are repeat customers growing', 'repeat customer share by month', 'what % are returning customers', 'do people who buy sweaters come back', 'are more people ordering a second time', 'how many people bought twice' or 'who bought more than once'. Can be limited to customers who bought one type of product. 'Returning customers' means people buying again, not product returns. It counts customers who had bought before, not exactly how many times: still use it for those questions and say so.",
      inputSchema: z
        .object({ ...dates, groupBy: interval, category })
        .refine(inOrder, orderMessage),
      execute: once(({ category, ...input }): ChartResult => {
        const title = named("Repeat customer rate", category);
        return {
          ...overTime(title.metric, "percent", "line", input, (range) => {
            const filter = [range.startDate, range.endDate, category] as const;
            const orders = metrics.getTotalOrders(...filter);
            const rate = metrics.getRepeatCustomerRate(...filter);
            return {
              value: orders ? round(rate) : null,
              repeatCustomers: metrics.getRepeatCustomers(...filter),
              customers: metrics.getCustomers(...filter),
              orders,
            };
          }),
          ...title,
        };
      }),
    }),
  };
}

/** One entry per model request: the first picks the tool, the second writes. */
export type ChatMetadata = {
  steps?: { model: string; reasoningTokens?: number }[];
};

export type ChatMessage = UIMessage<
  ChatMetadata,
  UIDataTypes,
  InferUITools<ReturnType<typeof createMetricTools>>
>;
