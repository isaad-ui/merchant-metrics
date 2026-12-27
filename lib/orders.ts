import { readFileSync } from "node:fs";
import path from "node:path";

export const SALES_CHANNELS = [
  "Online Store",
  "Point of Sale",
  "Shop app",
  "Instagram",
] as const;

export type SalesChannel = (typeof SALES_CHANNELS)[number];

export const PRODUCT_CATEGORIES = [
  "Outerwear",
  "Tops",
  "Bottoms",
  "Knitwear",
  "Accessories",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type LineItem = {
  orderId: string;
  orderDate: string;
  customerId: string;
  isRepeatCustomer: boolean;
  productId: string;
  productTitle: string;
  productCategory: string;
  /** Size and colour, such as "M / Black". */
  variant: string;
  quantity: number;
  /** Money is held in integer cents so sums stay exact. */
  lineTotalCents: number;
  salesChannel: string;
  returned: boolean;
  /** Return date and reason are empty when the item was not returned. */
  returnDate: string;
  returnReason: string;
  refundCents: number;
};

let cache: LineItem[] | undefined;

export function getLineItems(): LineItem[] {
  cache ??= parseLineItems(
    readFileSync(
      path.join(
        process.cwd(),
        "data",
        "Store Order History, May to October 2025.csv",
      ),
      "utf8",
    ),
  );
  return cache;
}

/** The products of one category that appear in the order history. */
export function getProductTitles(category: ProductCategory): string[] {
  const titles = getLineItems()
    .filter((item) => item.productCategory === category)
    .map((item) => item.productTitle);
  return [...new Set(titles)].sort();
}

function parseLineItems(csv: string): LineItem[] {
  const [headerLine, ...lines] = csv.trim().split(/\r?\n/);
  const header = headerLine.split(",");

  return lines.map((line, index) => {
    const cells = line.split(",");
    const where = `Order history row ${index + 2}`;
    // The export has no quoted fields; fail rather than misread one that does.
    if (cells.length !== header.length || line.includes('"')) {
      throw new Error(`${where}: expected ${header.length} unquoted columns`);
    }

    const text = (column: string) => {
      const position = header.indexOf(column);
      if (position === -1) throw new Error(`Missing column: ${column}`);
      return cells[position];
    };
    const number = (column: string) => {
      const value = Number(text(column));
      if (!Number.isFinite(value)) {
        throw new Error(`${where}: ${column} is not a number`);
      }
      return value;
    };
    const cents = (column: string) => Math.round(number(column) * 100);

    return {
      orderId: text("order_id"),
      orderDate: text("order_date"),
      customerId: text("customer_id"),
      isRepeatCustomer: text("is_repeat_customer") === "true",
      productId: text("product_id"),
      productTitle: text("product_title"),
      productCategory: text("product_category"),
      variant: text("variant"),
      quantity: number("quantity"),
      lineTotalCents: cents("line_total"),
      salesChannel: text("sales_channel"),
      returned: text("returned") === "true",
      returnDate: text("return_date"),
      returnReason: text("return_reason"),
      refundCents: cents("refund_amount"),
    };
  });
}
