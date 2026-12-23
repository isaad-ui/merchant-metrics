
# Merchant Metrics – Definitions

## 1. Metrics

### Total Sales
Sum of `line_total` for orders within the selected date range.

### Best Sellers
Group products by `product_id` and calculate total quantity sold.

### Total Orders
Count unique `order_id` values.

### Returns
Count line items where `returned` is true.

### Repeat Customers
Count unique customers marked `is_repeat_customer = true`.

### Average Order Value
Total sales divided by the number of unique orders.

### Net Sales
Total sales minus total recorded refunds.

## 2. Date Rules

All date ranges use inclusive start and end dates.

- Last week: Previous Monday to Sunday.
- This week: Current Monday to today.
- Last month: First to last day of the previous calendar month.
- This month: First day of the current month to today.

## 3. Date Fields

- Sales metrics: `order_date`
- Returns: `return_date`
- Customer metrics: `order_date`

## 4. Function Requirements

Each metric function must accept:

- `startDate`
- `endDate`

Each function must calculate its result using the dataset and the appropriate date field.
