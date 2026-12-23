// Prints the metrics and the rows behind them:
//   npm run metrics                            all data
//   npm run metrics 2025-10-01 2025-10-31      a custom range
//   npm run metrics last-month                 also last-week, this-week, this-month
import * as ranges from "../lib/date-ranges.ts";
import * as metrics from "../lib/metrics.ts";
import { getLineItems } from "../lib/orders.ts";

const presets: Record<string, () => ranges.DateRange> = {
  "last-week": ranges.getLastWeek,
  "this-week": ranges.getThisWeek,
  "last-month": ranges.getLastMonth,
  "this-month": ranges.getThisMonth,
};

const [first, second] = process.argv.slice(2);
const items = getLineItems();
const dates = items
  .flatMap((item) => [item.orderDate, item.returnDate])
  .filter(Boolean)
  .sort();

const { startDate, endDate } = first
  ? (presets[first]?.() ?? { startDate: first, endDate: second ?? first })
  : { startDate: dates[0], endDate: dates[dates.length - 1] };

const money = (amount: number) => amount.toFixed(2);

const returns = metrics.getReturns(startDate, endDate);

const summary = {
  "Total sales": money(metrics.getTotalSales(startDate, endDate)),
  "Total orders": metrics.getTotalOrders(startDate, endDate),
  Returns: returns.total,
  "Repeat customers": metrics.getRepeatCustomers(startDate, endDate),
  "Repeat customer rate": `${metrics.getRepeatCustomerRate(startDate, endDate).toFixed(1)}%`,
  "Average order value": money(metrics.getAverageOrderValue(startDate, endDate)),
  "Net sales": money(metrics.getNetSales(startDate, endDate)),
};

console.log(`\nMetrics from ${startDate} to ${endDate}\n`);
for (const [name, value] of Object.entries(summary)) {
  console.log(`  ${name.padEnd(22)}${String(value).padStart(10)}`);
}

console.log("\nBest sellers");
console.table(metrics.getBestSellers(startDate, endDate));

console.log("Returns by product");
console.table(
  returns.products.map(({ reasons, ...product }) => ({
    ...product,
    reasons: Object.entries(reasons)
      .map(([reason, count]) => `${reason} (${count})`)
      .join(", "),
  })),
);

console.log("Items ordered or returned in this range");
const inRange = (date: string) => date >= startDate && date <= endDate;
console.table(
  items
    .filter((item) => inRange(item.orderDate) || inRange(item.returnDate))
    .map((item) => ({
      order: item.orderId,
      ordered: item.orderDate,
      customer: item.customerId,
      repeat: item.isRepeatCustomer,
      product: item.productTitle,
      qty: item.quantity,
      total: money(item.lineTotalCents / 100),
      returned: item.returnDate,
      refund: money(item.refundCents / 100),
    })),
);
