// Implements docs/metric-definitions.md. Dates are "YYYY-MM-DD" strings and
// both ends of a range are inclusive. Money is returned in currency units.
import { getLineItems, type LineItem, type SalesChannel } from "./orders.ts";

export type BestSeller = {
  productId: string;
  productTitle: string;
  quantitySold: number;
};

export type ReturnedProduct = {
  productId: string;
  productTitle: string;
  productCategory: string;
  returned: number;
  /** Number of returned line items for each recorded reason. */
  reasons: Record<string, number>;
};

export type Returns = {
  total: number;
  products: ReturnedProduct[];
  /** Each returned line item, oldest return first. */
  items: LineItem[];
};

/** All sales in the range, or only those made through one sales channel. */
export function getTotalSales(
  startDate: string,
  endDate: string,
  channel?: SalesChannel,
): number {
  const items = itemsOrdered(startDate, endDate).filter(
    (item) => !channel || item.salesChannel === channel,
  );
  return salesCents(items) / 100;
}

/** Every product sold in the range, highest quantity first. */
export function getBestSellers(
  startDate: string,
  endDate: string,
): BestSeller[] {
  const products = new Map<string, BestSeller>();
  for (const item of itemsOrdered(startDate, endDate)) {
    const product = products.get(item.productId);
    if (product) {
      product.quantitySold += item.quantity;
    } else {
      products.set(item.productId, {
        productId: item.productId,
        productTitle: item.productTitle,
        quantitySold: item.quantity,
      });
    }
  }
  return [...products.values()].sort(
    (a, b) =>
      b.quantitySold - a.quantitySold || a.productId.localeCompare(b.productId),
  );
}

export function getTotalOrders(startDate: string, endDate: string): number {
  return countOrders(itemsOrdered(startDate, endDate));
}

/**
 * Returned line items, dated by when they were returned, not ordered: the
 * total, each product with its reasons (most returned first), and every item.
 */
export function getReturns(startDate: string, endDate: string): Returns {
  assertRange(startDate, endDate);
  const items = getLineItems().filter(
    (item) => item.returned && isWithin(item.returnDate, startDate, endDate),
  );

  const products = new Map<string, ReturnedProduct>();
  for (const item of items) {
    const product = products.get(item.productId) ?? {
      productId: item.productId,
      productTitle: item.productTitle,
      productCategory: item.productCategory,
      returned: 0,
      reasons: {},
    };
    product.returned += 1;
    product.reasons[item.returnReason] =
      (product.reasons[item.returnReason] ?? 0) + 1;
    products.set(item.productId, product);
  }

  return {
    total: items.length,
    products: [...products.values()].sort(
      (a, b) =>
        b.returned - a.returned || a.productId.localeCompare(b.productId),
    ),
    items: items.sort((a, b) => a.returnDate.localeCompare(b.returnDate)),
  };
}

export function getRepeatCustomers(startDate: string, endDate: string): number {
  return new Set(
    itemsOrdered(startDate, endDate)
      .filter((item) => item.isRepeatCustomer)
      .map((item) => item.customerId),
  ).size;
}

/**
 * Repeat customers as a percentage (0 to 100) of all unique customers who
 * ordered in the range. Unrounded. Returns 0 when the range has no orders.
 */
export function getRepeatCustomerRate(
  startDate: string,
  endDate: string,
): number {
  const customers = new Set(
    itemsOrdered(startDate, endDate).map((item) => item.customerId),
  ).size;
  return customers === 0
    ? 0
    : (getRepeatCustomers(startDate, endDate) / customers) * 100;
}

/** Unrounded. Returns 0 when the range has no orders. */
export function getAverageOrderValue(
  startDate: string,
  endDate: string,
): number {
  const items = itemsOrdered(startDate, endDate);
  const orders = countOrders(items);
  return orders === 0 ? 0 : salesCents(items) / orders / 100;
}

/**
 * Net sales is a sales metric, so refunds are matched by `order_date` too:
 * a refund counts against the period of the original order.
 */
export function getNetSales(startDate: string, endDate: string): number {
  const items = itemsOrdered(startDate, endDate);
  const refunds = items.reduce((sum, item) => sum + item.refundCents, 0);
  return (salesCents(items) - refunds) / 100;
}

function itemsOrdered(startDate: string, endDate: string): LineItem[] {
  assertRange(startDate, endDate);
  return getLineItems().filter((item) =>
    isWithin(item.orderDate, startDate, endDate),
  );
}

function salesCents(items: LineItem[]): number {
  return items.reduce((sum, item) => sum + item.lineTotalCents, 0);
}

function countOrders(items: LineItem[]): number {
  return new Set(items.map((item) => item.orderId)).size;
}

// ISO dates sort chronologically as plain strings.
function isWithin(date: string, startDate: string, endDate: string): boolean {
  return date >= startDate && date <= endDate;
}

function assertRange(startDate: string, endDate: string): void {
  for (const date of [startDate, endDate]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new RangeError(`Expected a YYYY-MM-DD date, got "${date}"`);
    }
  }
  if (startDate > endDate) {
    throw new RangeError(`startDate ${startDate} is after endDate ${endDate}`);
  }
}
