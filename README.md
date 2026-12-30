# Merchant metrics

Merchants want quick answers about their store, such as "Which jackets came back last week?" or "What is selling best before Black Friday?" This project defines the metrics they can ask about. Each metric is a function that takes a start date and an end date and calculates its result from the store's order history. A chat route connects a free OpenRouter model to these functions, so a merchant can ask in their own words and get back data ready to draw as a chart.

The data is a Shopify order export covering May to October 2025, in [`data/`](data). Each row is one line item (a product and its quantity), so an order can span several rows.

**Live dashboard:** [merchant-metrics-rho.vercel.app](https://merchant-metrics-rho.vercel.app). It opens for anyone, with no sign-in.

**Live dashboard with the timer on:** [merchant-metrics-rho.vercel.app/?timing=1](https://merchant-metrics-rho.vercel.app/?timing=1). It shows how long the first chart took and which model answered.

## Metrics and why they matter

| Metric | Function | What it measures | Why merchants need it |
|---|---|---|---|
| Returns | `getReturns` | Returned items, by product and reason | Shows what is coming back and why. 8 of the 28 line items were returned, and 6 of those 8 were outerwear. |
| Best sellers | `getBestSellers` | Units sold per product | Shows which products to consider reordering before Black Friday. |
| Net sales | `getNetSales` | Total sales minus refunds | Shows what the store kept. Refunds took 1,116.94 of 3,098.35 in sales. |
| Total orders | `getTotalOrders` | Unique orders | Shows whether demand is growing. 13 of the 20 orders came in October. |
| Average order value | `getAverageOrderValue` | Total sales ÷ unique orders | Shows how much a typical order is worth. |
| Repeat customer rate | `getRepeatCustomerRate` | Unique repeat customers ÷ all unique customers × 100 | Shows how many buyers had bought before, as a share that can be compared between periods. |

Two supporting functions supply the figures behind these: `getTotalSales` and `getRepeatCustomers`.

Returns are filtered by `return_date`, because an item can come back weeks after it was sold. Every other metric is filtered by `order_date`, so a refund reduces net sales in the period when the order was placed.

The full definitions are in [`docs/metric-definitions.md`](docs/metric-definitions.md).

## Date rule

**"Today" is fixed at 27 October 2025**, the last day in the data. Using the real date would return zeros, because the export has no later orders.

Weeks run Monday to Sunday, and both the start and end dates are included.

| Phrase | Rule | Exact dates |
|---|---|---|
| Last week | Previous Monday to Sunday | 2025-10-20 to 2025-10-26 |
| This week | Current Monday to today | 2025-10-27 to 2025-10-27 |
| Last month | First to last day of the previous month | 2025-09-01 to 2025-09-30 |
| This month | First day of the current month to today | 2025-10-01 to 2025-10-27 |
| Last 30 days | The 30 full days ending yesterday | 2025-09-27 to 2025-10-26 |
| Since a date | That date to yesterday | Since Labor Day: 2025-09-01 to 2025-10-26 |

The rules are in [`lib/date-ranges.ts`](lib/date-ranges.ts). If the export is replaced, update `DATA_TODAY` there.

## Output for last week

Each function's result for 20 to 26 October 2025, from `npm run metrics last-week`:

```text
Metrics from 2025-10-20 to 2025-10-26

  Total sales               543.50
  Total orders                   4
  Returns                        4
  Repeat customers               2
  Repeat customer rate       50.0%
  Average order value       135.88
  Net sales                 469.50

Best sellers
┌─────────┬───────────┬───────────────────────────────┬──────────────┐
│ (index) │ productId │ productTitle                  │ quantitySold │
├─────────┼───────────┼───────────────────────────────┼──────────────┤
│ 0       │ 'P-1010'  │ 'Wool Beanie'                 │ 3            │
│ 1       │ 'P-1001'  │ 'Alpine Down Parka'           │ 1            │
│ 2       │ 'P-1002'  │ 'Northridge Insulated Jacket' │ 1            │
│ 3       │ 'P-1009'  │ 'Utility Chino'               │ 1            │
│ 4       │ 'P-1011'  │ 'Leather Gloves'              │ 1            │
└─────────┴───────────┴───────────────────────────────┴──────────────┘
Returns by product
┌─────────┬───────────┬───────────────────────────────┬─────────────────┬──────────┬───────────────────────────────────────────────┐
│ (index) │ productId │ productTitle                  │ productCategory │ returned │ reasons                                       │
├─────────┼───────────┼───────────────────────────────┼─────────────────┼──────────┼───────────────────────────────────────────────┤
│ 0       │ 'P-1001'  │ 'Alpine Down Parka'           │ 'Outerwear'     │ 3        │ 'Too small (1), Too large (1), Defective (1)' │
│ 1       │ 'P-1002'  │ 'Northridge Insulated Jacket' │ 'Outerwear'     │ 1        │ 'Too small (1)'                               │
└─────────┴───────────┴───────────────────────────────┴─────────────────┴──────────┴───────────────────────────────────────────────┘
Items ordered or returned in this range
┌─────────┬─────────┬──────────────┬───────────┬────────┬───────────────────────────────┬─────┬──────────┬──────────────┬──────────┐
│ (index) │ order   │ ordered      │ customer  │ repeat │ product                       │ qty │ total    │ returned     │ refund   │
├─────────┼─────────┼──────────────┼───────────┼────────┼───────────────────────────────┼─────┼──────────┼──────────────┼──────────┤
│ 0       │ '#2402' │ '2025-10-02' │ 'C-11187' │ false  │ 'Alpine Down Parka'           │ 1   │ '219.00' │ '2025-10-21' │ '219.00' │
│ 1       │ '#2455' │ '2025-10-04' │ 'C-10642' │ true   │ 'Northridge Insulated Jacket' │ 1   │ '135.15' │ '2025-10-23' │ '135.15' │
│ 2       │ '#2518' │ '2025-10-07' │ 'C-11309' │ false  │ 'Alpine Down Parka'           │ 1   │ '219.00' │ '2025-10-24' │ '219.00' │
│ 3       │ '#2706' │ '2025-10-14' │ 'C-11276' │ false  │ 'Alpine Down Parka'           │ 1   │ '219.00' │ '2025-10-26' │ '219.00' │
│ 4       │ '#2917' │ '2025-10-21' │ 'C-10642' │ true   │ 'Northridge Insulated Jacket' │ 1   │ '159.00' │ ''           │ '0.00'   │
│ 5       │ '#2988' │ '2025-10-23' │ 'C-11087' │ false  │ 'Alpine Down Parka'           │ 1   │ '197.10' │ ''           │ '0.00'   │
│ 6       │ '#2988' │ '2025-10-23' │ 'C-11087' │ false  │ 'Leather Gloves'              │ 1   │ '41.40'  │ ''           │ '0.00'   │
│ 7       │ '#3054' │ '2025-10-25' │ 'C-10771' │ true   │ 'Wool Beanie'                 │ 3   │ '72.00'  │ ''           │ '0.00'   │
│ 8       │ '#3102' │ '2025-10-26' │ 'C-11458' │ false  │ 'Utility Chino'               │ 1   │ '74.00'  │ '2025-10-27' │ '74.00'  │
└─────────┴─────────┴──────────────┴───────────┴────────┴───────────────────────────────┴─────┴──────────┴──────────────┴──────────┘
```

Four outerwear items came back: three Alpine Down Parkas and one Northridge Insulated Jacket. The last table lists the rows behind the numbers, so they can be checked by hand.

## Run it

You need Node.js 22.17 or later.

```bash
npm install
npm run metrics last-week
npm run metrics 2025-10-01 2025-10-31
```

The first metrics command uses a named range (`last-week`, `this-week`, `last-month` or `this-month`) and the second uses exact dates. With no range, it covers all the data.

## Live deployment

The dashboard runs on Vercel, deployed from the `main` branch of this repo.

### Deployment instruction

> Put my `merchant-metrics` dashboard live on Vercel from its GitHub repo. Set `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` and `OPENROUTER_FALLBACK_MODELS` as environment variables, and never commit the key. Make the live page open for anyone without signing in. Then ask it about winter jacket returns and five of Erik Vogt's acceptance questions, time the first chart for each, and record the real results in the README, including anything that fails.

Claude Code gave the setup steps, ran the questions on the live page and recorded the results. The import, the environment variables and the deploy were done on the Vercel website.

### Acceptance results

All 20 questions in Erik Vogt's acceptance set, run by hand on the live page on 29 December 2026 with `?timing=1` and `OPENROUTER_REASONING_EFFORT` set to `low`. Each question is marked on its first try. The dates are the ones the page showed. The tool is read from the chart that appeared.

| ID | Question | Tool called | Dates shown | Correct call | No crash | First chart |
|---|---|---|---|---|---|---|
| AQ-01 | sales last 30 days online store only | `totalSales` | 27 Sept to 26 Oct | Yes | Yes | 3.391 s |
| AQ-02 | best sellers this season | `bestSellers` | 1 Sept to 26 Oct | Yes | Yes | 2.214 s |
| AQ-03 | which jackets came back the most last week | `returns` | 20 to 26 Oct | Yes | Yes | 2.666 s |
| AQ-04 | are repeat customers growing since summer | `repeatCustomerRate` | 1 Sept to 26 Oct | Yes | Yes | 7.671 s |
| AQ-05 | sales and returns on jackets last week | `netSales` | 20 to 26 Oct | Yes | Yes | 9.678 s |
| AQ-06 | top 5 hoodies in august | `bestSellers` | 1 to 31 Aug | Yes | Yes | 10.518 s |
| AQ-07 | what's my ad spend on Meta this month | None | None | Yes | Yes | No chart expected |
| AQ-08 | how are returns doing | `returns` | 27 Sept to 26 Oct | Yes | Yes | 2.191 s |
| AQ-09 | how much did i make since labor day | `netSales` | 1 Sept to 26 Oct | Unclear | Yes | 4.474 s |
| AQ-10 | how many ppl bought twice in october | `repeatCustomerRate` | 1 to 27 Oct | Yes | Yes | 3.489 s |
| AQ-11 | what's selling rn | `bestSellers` | 27 Sept to 26 Oct | Yes | Yes | 2.392 s |
| AQ-12 | return rate on boots lately? | `returns` | 27 Sept to 26 Oct | Yes | Yes | 15.103 s |
| AQ-13 | revenue by wk recently | `totalSales` | 27 Sept to 26 Oct | Yes | Yes | 3.367 s |
| AQ-14 | repeat buyers lately on beanies and scarves | `repeatCustomerRate` | 27 Sept to 26 Oct | Yes | Yes | 3.858 s |
| AQ-15 | which sweaters sell best | `bestSellers` | 27 Sept to 26 Oct | Yes | Yes | 4.208 s |
| AQ-16 | top return reasons for jakets in september | `returns` | 1 to 30 Sept | Yes | Yes | 3.823 s |
| AQ-17 | whats my pos vs online split | `totalSales` | 27 Sept to 26 Oct | Yes | Yes | 3.062 s |
| AQ-18 | repeat customer share | `repeatCustomerRate` | 27 Sept to 26 Oct | Yes | Yes | 5.668 s |
| AQ-19 | refunds been bad lately? | None | None | **No** | Yes | No chart |
| AQ-20 | how many fleece vests do i have left in stock | None | None | Yes | Yes | No chart expected |

**Against Erik's pass marks:**

- **Correct calls:** 18 of 20, with 1 wrong and 1 unclear. The pass mark is 18, so this passes, with none to spare.
- **Crashes:** none, which passes.
- **First chart under 5.0 seconds:** 12 of the 17 charts. The pass mark is every question, so this does not pass.

**What went wrong:**

- **AQ-19:** the first try gave a summary but no chart. A second try gave the right chart, `returns` by week, in 7.348 seconds.
- **AQ-09:** it is unclear whether "how much did i make" means total sales or net sales. The page showed net sales, with total sales and refunds below.
- **AQ-05:** marked correct, but the chart covered the whole store, not only jackets, because net sales cannot be filtered by product category. The summary said so.
- **Speed:** AQ-04, AQ-05, AQ-06, AQ-12 and AQ-18 took longer than 5 seconds. The slowest, AQ-12, took 15.103 seconds.

The run on 28 December 2026 had 17 of 20 right.

![Bar chart for "which jackets came back the most last week", with a tooltip on Alpine Down Parka showing 3 returned: one too small, one too large, one defective](docs/jacket-returns-tooltip.png)

*AQ-03 with the tooltip open. This was captured on a local copy that replays the answer recorded on the live page. The chart is drawn from the order history.*

**Winter jacket returns:** 4 came back in the week of 20 to 26 October: 3 Alpine Down Parkas (too small, too large, defective) and 1 Northridge Insulated Jacket (too small).

**Fixed after this run, not yet rerun on the live page:**

- Questions about profit, profit margin or product costs should now get no chart, even when they name a product. The answer should say there is no cost data and offer the closest question.

**Known gaps:**

- The free OpenRouter account allows 50 requests a day, about 25 questions. After that, the page says the models are busy until midnight UTC.
- The product filter works by category, not by single product type. A question about beanies is answered for all Accessories, which also includes gloves.
- The order history has no hoodies, boots or scarves, so those questions show the closest category or the whole store.
- There is no return rate, only a count of returned items.
- Repeat customers are people who had bought before. The tool does not count exactly how many times someone bought.
- The first chart is not always under 5 seconds. In the last run, 5 of the 17 charts were slower.
- The model sometimes writes a summary without drawing a chart (AQ-19). Asking again can fix it.
- "How much did I make" can show net sales or total sales (AQ-09).
- There is no cost data, so profit and profit margin cannot be worked out.
- Total sales, net sales, total orders and average order value cannot be filtered by product category.
- The model writes the summary under each chart and can word it loosely.

### Timing the first chart

Open [the live page with the timer on](https://merchant-metrics-rho.vercel.app/?timing=1), or add `?timing=1` to the page address, to show the seconds from pressing Ask to the first chart, under each answer. It also names the model that picked the chart and the one that wrote the summary, with how many tokens each spent on reasoning when the model reports it. Without it, all of this stays hidden.

## Dashboard

The home page is the dashboard. A merchant types a question, such as "Which jackets came back last week?", and the answer is drawn as a chart with a short summary underneath.

![The dashboard answering "Which jackets came back last week?" with three boxes for the tool, dates and where the dates came from, above a table of four returned items: three Alpine Down Parkas and one Northridge Insulated Jacket](docs/dashboard.png)

*Captured on a local copy that replays an answer recorded earlier from the model. The table is drawn from the order history.*

### How each question was read

Three boxes above every chart show how the question was read:

- **Tool used:** the metric tool the model picked.
- **Dates read:** the exact dates in the chart.
- **Read from:** "your question" when the merchant named a period, such as "last week". "Our default dates" when they gave no dates or only a vague word, such as "recently".

The model says whether the merchant named a period. Code overrides it when the dates are not one of the defaults, because those dates can only have come from the question.

### Chart shape for each metric

| Metric | Shape | Why |
|---|---|---|
| Returns: which items came back | Table | Merchants want to see each item with its size, reason and refund. |
| Returns: what is returned most | Bar | Ranks products or categories so the worst one is at the top. |
| Returns over time | Bar (columns) | Each period has its own separate count. |
| Best sellers | Bar | Ranks products so the reorder candidates are at the top. |
| Total sales | Line | Shows whether sales are rising or falling. |
| Total sales by channel | Bar | Compares where sales came from, such as online and point of sale. |
| Net sales | Bar (stacked columns) | Splits each period's sales into kept and refunded. |
| Total orders | Bar (columns) | Each period has its own separate count. |
| Average order value | Line | Shows how a typical order changes over time. |
| Repeat customer rate | Line | Shows whether the share of returning buyers is growing. |
| Any single total | Metrics card | One number needs no chart. |

Lines leave a gap where a period had no orders, instead of a false zero. The repeat customer chart adds a note when points rest on fewer than 5 orders.

The shape is set in [`lib/metric-tools.ts`](lib/metric-tools.ts), not chosen by the model, so the same question type always looks the same. The charts are drawn in [`app/charts.tsx`](app/charts.tsx).

### While an answer streams in

1. A pulsing placeholder chart appears as soon as the question is sent.
2. The real chart replaces it when the order data arrives, before the summary is written.
3. The summary streams in below the chart.

If a question cannot be answered, the placeholder gives way to a sentence saying what is missing. If the free models are busy, a "Try again" button appears.

## Chat route

`POST /api/chat` takes a merchant's question, lets the model call one metric tool with exact dates, and streams back the chart data and a short answer. The code is in [`app/api/chat/route.ts`](app/api/chat/route.ts).

### Set up

1. Copy `.env.example` to `.env.local`.
2. Create a key at [openrouter.ai/keys](https://openrouter.ai/keys) and set `OPENROUTER_API_KEY`. Git ignores `.env.local`, so the key stays off GitHub.
3. `OPENROUTER_MODEL` is set to the free `particle-ai/particle-1:free`. Free models are often busy, so OpenRouter tries the ones in `OPENROUTER_FALLBACK_MODELS` next. You can use any [free model that supports tools](https://openrouter.ai/models?max_price=0&supported_parameters=tools).
4. `OPENROUTER_REASONING_EFFORT` is optional. It sets how much a model reasons before it answers: `none`, `minimal`, `low`, `medium`, `high` or `xhigh`. Lower should be faster but may pick the wrong tool more often. Without it, each model uses its own default, which is `high` for Particle-1.

### Ask a question

Run `npm run dev` and open [localhost:3000](http://localhost:3000). To ask from the terminal instead, keep that running and use a second terminal:

```bash
npm run ask "which jackets came back last week"
```

This prints the tool call, the chart data and the answer as they arrive. The dashboard calls the route with `useChat` from the Vercel AI SDK. You can also send the same request directly:

```json
{ "messages": [{ "id": "1", "role": "user", "parts": [{ "type": "text", "text": "which jackets came back last week" }] }] }
```

### Tools in merchants' words

The descriptions in [`lib/metric-tools.ts`](lib/metric-tools.ts) are based on the [30 merchant report requests](<data/Monday custom report requests, sampled extract.xlsx>) from 27 October 2025, including their spelling and shorthand.

| Tool | Merchants ask |
|---|---|
| `returns` | "which jackets came back last week", "most returned category", "are refunds going up", "is it a sizing thing" |
| `bestSellers` | "top products", "what sold best this season" |
| `totalSales` | "revenue last month", "sales by week", "pos vs online split" |
| `netSales` | "are returns eating my sales" |
| `totalOrders` | "how many orders did we get last week" |
| `averageOrderValue` | "how much do people spend per order" |
| `repeatCustomerRate` | "are repeat customers growing", "repeat customer share by month", "how many people bought twice" |

Every tool takes `startDate`, `endDate` and `datesFrom`. All except `bestSellers` also take `groupBy`, for example to show a trend by day, week or month, `returns`, `bestSellers` and `repeatCustomerRate` can be limited to one product category, and `totalSales` to one sales channel.

### One call, exact dates

- **Dates:** code works out the exact dates for phrases such as "last week" and "last 8 weeks" and lists them in the instructions, so the model copies them instead of calculating. The tools reject dates that are not real or fall outside 1 May to 27 October 2025. An unknown product category is ignored instead.
- **One call:** the model gets one step to call a tool and one to write the answer. A second call in the same question is refused.

### What a tool returns

For "which jackets came back last week", the `returns` tool gives:

```json
{
  "metric": "Returns: Outerwear",
  "startDate": "2025-10-20",
  "endDate": "2025-10-26",
  "datesFrom": "question",
  "chart": "table",
  "unit": "count",
  "covers": "Outerwear",
  "categoryProducts": ["Alpine Down Parka", "Harbor Rain Shell", "Northridge Insulated Jacket"],
  "counts": { "total": 4, "byProduct": { "Alpine Down Parka": 3, "Northridge Insulated Jacket": 1 } },
  "data": [
    { "label": "Alpine Down Parka", "value": 1, "item": { "returnDate": "2025-10-21", "variant": "M / Black", "reason": "Too small", "refund": 219 } },
    { "label": "Northridge Insulated Jacket", "value": 1, "item": { "returnDate": "2025-10-23", "variant": "S / Olive", "reason": "Too small", "refund": 135.15 } },
    { "label": "Alpine Down Parka", "value": 1, "item": { "returnDate": "2025-10-24", "variant": "L / Navy", "reason": "Too large", "refund": 219 } },
    { "label": "Alpine Down Parka", "value": 1, "item": { "returnDate": "2025-10-26", "variant": "S / Black", "reason": "Defective", "refund": 219 } }
  ]
}
```

`counts` gives the model the totals, so it never counts the rows itself. `categoryProducts` lists everything the category covers, so the summary can say when it is wider than the merchant's word. `covers` is either that category or "the whole store". A trend also has `comparison`, with the latest period, the one before it and the change. `chart` tells the page how to draw it: `table`, `bar`, `line`, `column`, `stacked` or `number`.

### Questions it cannot answer

The model is told to make no tool call, and to say what is missing, when a question needs profit, profit margin or product costs, ad spend or ROAS, stock levels, or dates outside the data, such as last year's Black Friday. This applies even when the question names a product. For "What's my profit margin on hoodies?", the answer should say there is no cost data and offer something close, such as best sellers for Tops. Sales cannot be split by product or category, and best sellers are ranked by units, not revenue.

## What the data cannot answer

The export has no product costs, stock levels or supplier lead times. It shows sales and refunds, but not profit. It can show what is selling, but not how much to reorder or by when. It also does not name a currency, so amounts have no symbol.
