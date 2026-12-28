
# Merchant Metrics – Definitions

## 1. Metrics

### Total Sales
Sum of `line_total` for orders within the selected date range. It can be limited to one `sales_channel`, or compared across all of them.

### Best Sellers
Group products by `product_id` and calculate total quantity sold. It can be limited to one `product_category`.

### Total Orders
Count unique `order_id` values.

### Returns
Count line items where `returned` is true.

Also break the count down by `product_id`, most returned first. Each product shows its title, category, number of returned line items, and the count for each `return_reason`.

Also list each returned line item, oldest `return_date` first, with its product, variant, `return_reason` and `refund_amount`.

### Repeat Customers
Count unique customers marked `is_repeat_customer = true`.

### Repeat Customer Rate
Repeat customers divided by all unique customers who ordered in the same date range, times 100. If there are no orders, the rate is 0. It is a share of customers, not of orders.

It can be limited to one `product_category`. Then both numbers count only customers who bought something in that category in the date range.

A repeat customer had bought before. The data does not say exactly how many times, so "bought twice" is answered with this metric and the summary says so.

### Average Order Value
Total sales divided by the number of unique orders.

### Net Sales
Total sales minus total recorded refunds.

### Product Categories
Best sellers, returns and repeat customer rate can be limited to one of five categories: Outerwear, Tops, Bottoms, Knitwear or Accessories.

- A category can be wider than the merchant's word. Accessories includes gloves as well as beanies, so the summary must say what else is included.
- If the store has never sold the product, use the category it fits. If it fits none, show the whole store. The summary must say that the data has no such product and what the chart shows instead.

### Refund Questions
- Whether returns or refunds are high, bad or going up: count returned items by week, by `return_date`.
- What was kept after refunds, or sales and refunds together: net sales, by `order_date`.
- A return rate is not defined. Show the count of returned items and say it is a count.

## 2. Date Rules

All date ranges use inclusive start and end dates.

The order history is a fixed export ending on 27 October 2025, so "today" means 2025-10-27, not the real current date. Update this date when the export is replaced.

- Last week: Previous Monday to Sunday (2025-10-20 to 2025-10-26).
- This week: Current Monday to today (2025-10-27 to 2025-10-27).
- Last N days, and "since" a date: End yesterday (2025-10-26), the last full day. Last 30 days is 2025-09-27 to 2025-10-26.
- Lately, recently, right now, currently, or no dates given: Last 30 days.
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
