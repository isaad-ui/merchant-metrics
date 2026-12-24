
# Merchant Metrics – Definitions

## 1. Metrics

### Total Sales
Sum of `line_total` for orders within the selected date range. It can be limited to one `sales_channel`, or compared across all of them.

### Best Sellers
Group products by `product_id` and calculate total quantity sold.

### Total Orders
Count unique `order_id` values.

### Returns
Count line items where `returned` is true.

Also break the count down by `product_id`, most returned first. Each product shows its title, category, number of returned line items, and the count for each `return_reason`.

Also list each returned line item, oldest `return_date` first, with its product, variant, `return_reason` and `refund_amount`.

### Repeat Customers
Count unique customers marked `is_repeat_customer = true`.

### Repeat Customer Rate
Repeat customers divided by all unique customers who ordered in the same date range, times 100. If there are no orders, the rate is 0.

### Average Order Value
Total sales divided by the number of unique orders.

### Net Sales
Total sales minus total recorded refunds.

## 2. Date Rules

All date ranges use inclusive start and end dates.

The order history is a fixed export ending on 27 October 2025, so "today" means 2025-10-27, not the real current date. Update this date when the export is replaced.

- Last week: Previous Monday to Sunday (2025-10-20 to 2025-10-26).
- This week: Current Monday to today (2025-10-27 to 2025-10-27).
- Last N days, and "since" a date: End yesterday (2025-10-26), the last full day. Last 30 days is 2025-09-27 to 2025-10-26.
- Last month: First to last day of the previous calendar month (2025-09-01 to 2025-09-30).
- This month: First day of the current month to today (2025-10-01 to 2025-10-27).

## 3. Date Fields

- Sales metrics: `order_date`
- Returns: `return_date`
- Customer metrics: `order_date`

## 4. Function Requirements

Each metric function must accept:

- `startDate`
- `endDate`

Each function must calculate its result using the dataset and the appropriate date field.
