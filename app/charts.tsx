"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { ChartPoint, ChartResult } from "@/lib/metric-tools";

type Unit = ChartResult["unit"];

export function Chart({ result }: { result: ChartResult }) {
  const { metric, startDate, endDate, chart, unit, data } = result;
  return (
    <figure className="mt-3">
      <figcaption className="text-sm text-muted">
        {titleOf(metric)}, {rangeLabel(`${startDate} to ${endDate}`)}
      </figcaption>
      {data.length === 0 ? (
        <p className="mt-4">Nothing to chart in these dates.</p>
      ) : (
        <>
          {chart === "number" ? (
            <NumberFigure result={result} />
          ) : chart === "table" ? (
            <ReturnsTable data={data} />
          ) : chart === "bar" ? (
            <RankedBars result={result} />
          ) : (
            <TimeChart result={result} />
          )}
          {unit === "percent" && data.some(isThin) && (
            <p className="mt-3 text-sm text-muted">
              Some points rest on fewer than 5 orders, so one customer can move
              them a lot.
            </p>
          )}
          {chart !== "number" && chart !== "table" && (
            <DataTable result={result} />
          )}
        </>
      )}
    </figure>
  );
}

/** Titles for the whole store, and for a metric limited to one category. */
const TITLES: Record<string, [all: string, limited: (to: string) => string]> = {
  "Best sellers": [
    "Units sold per product",
    (category) => `${category} units sold per product`,
  ],
  Returns: ["Items returned", (category) => `${category} items returned`],
  "Repeat customer rate": [
    "Repeat customers as a share of all customers",
    (category) =>
      `Repeat customers as a share of customers who bought ${category}`,
  ],
};

/** "Returns: Outerwear" is the metric "Returns", limited to "Outerwear". */
function titleOf(metric: string): string {
  const [name, limit] = metric.split(": ");
  const titles = TITLES[name];
  if (!titles) return metric;
  return limit ? titles[1](limit) : titles[0];
}

export function ChartSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="mt-3">
      <p className="text-sm text-muted">{label}</p>
      <div
        aria-hidden
        className="mt-4 flex h-48 items-end gap-3 border-b border-line motion-safe:animate-pulse"
      >
        {[45, 70, 35, 85, 60, 50].map((height) => (
          <div
            key={height}
            className="flex-1 rounded-t bg-line"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function NumberFigure({ result: { data, unit } }: { result: ChartResult }) {
  const details = detailsOf(data[0]);
  return (
    <div className="mt-2">
      <p className="text-5xl font-semibold">{format(data[0].value, unit)}</p>
      {details.length > 0 && (
        <p className="mt-2 text-sm text-muted">
          {details.map(([name, value]) => `${name}: ${value}`).join(" · ")}
        </p>
      )}
    </div>
  );
}

function ReturnsTable({ data }: { data: ChartPoint[] }) {
  const cell = "py-2 pr-4 whitespace-nowrap";
  const number = "py-2 text-right whitespace-nowrap tabular-nums";
  const total = data.reduce((sum, { item }) => sum + (item?.refund ?? 0), 0);
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-muted">
          <tr>
            {["Returned", "Product", "Size / colour", "Reason"].map((name) => (
              <th key={name} scope="col" className={`${cell} font-normal`}>
                {name}
              </th>
            ))}
            <th scope="col" className={`${number} font-normal`}>
              Refund
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map(
            ({ label, item }, index) =>
              item && (
                <tr key={index} className="border-t border-line">
                  <td className={cell}>{shortDate(item.returnDate)}</td>
                  <td className={cell}>{label}</td>
                  <td className={cell}>{item.variant}</td>
                  <td className={cell}>{item.reason}</td>
                  <td className={number}>{format(item.refund, "money")}</td>
                </tr>
              ),
          )}
        </tbody>
        <tfoot className="font-semibold">
          <tr className="border-t border-line">
            <th scope="row" colSpan={4} className={cell}>
              {data.length} {data.length === 1 ? "item" : "items"}
            </th>
            <td className={number}>{format(total, "money")}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function RankedBars({ result }: { result: ChartResult }) {
  const { data, unit, metric } = result;
  const [active, setActive] = useState<number | null>(null);
  const most = Math.max(...data.map((point) => point.value ?? 0), 1);
  return (
    <ol className="mt-4 space-y-3">
      {data.map((point, index) => (
        <li
          key={point.label}
          tabIndex={0}
          className="group relative text-sm"
          onPointerEnter={() => setActive(index)}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive(index)}
          onBlur={() => setActive(null)}
        >
          <p>
            {point.label}
            {point.reasons && (
              <span className="text-muted"> · {reasonsText(point.reasons)}</span>
            )}
          </p>
          <div className="mt-1 flex items-center gap-2 pr-8">
            <div
              className="h-5 rounded-r bg-series-1 group-hover:opacity-80"
              style={{ width: `${((point.value ?? 0) / most) * 100}%` }}
            />
            <span className="font-medium tabular-nums">
              {format(point.value, unit)}
            </span>
          </div>
          {active === index && (
            <div
              role="status"
              className="pointer-events-none absolute top-full right-0 z-10 -mt-1 max-w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted shadow-md"
            >
              <p>{point.label}</p>
              <p>
                <span className="text-sm font-semibold text-foreground">
                  {format(point.value, unit)}
                </span>{" "}
                {metric.startsWith("Best sellers")
                  ? "units sold"
                  : metric === "Sales by channel"
                    ? "in sales"
                    : "returned"}
              </p>
              {detailsOf(point).map(([name, value]) => (
                <p key={name}>
                  {name}: {value}
                </p>
              ))}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Lines, columns and stacked columns share one plot, axis and tooltip. */
function TimeChart({ result }: { result: ChartResult }) {
  const { data, unit, chart } = result;
  const [active, setActive] = useState<number | null>(null);

  const heightOf = (point: ChartPoint) =>
    (chart === "stacked" ? point.totalSales : point.value) ?? 0;
  const ticks = axisTicks(Math.max(...data.map(heightOf)), unit);
  const top = ticks[ticks.length - 1];
  const percent = (value: number) => (value / top) * 100;
  const center = (index: number) => ((index + 0.5) / data.length) * 100;
  const labelEvery = Math.ceil(data.length / 6);
  const showValues = chart !== "line" && data.length <= 8;

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(
      ((event.clientX - box.left) / box.width) * data.length,
    );
    setActive(Math.min(Math.max(index, 0), data.length - 1));
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((index) =>
      index === null
        ? 0
        : Math.min(Math.max(index + step, 0), data.length - 1),
    );
  }

  return (
    <div className="mt-4 text-xs text-muted">
      {chart === "stacked" && (
        <div className="mb-3 flex gap-4">
          <Key color="bg-series-1" label="Kept (net sales)" />
          <Key color="bg-series-2" label="Refunded" />
        </div>
      )}
      <div className="flex">
        <div className="relative mr-2 h-56 w-10 shrink-0 tabular-nums">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 translate-y-1/2"
              style={{ bottom: `${percent(tick)}%` }}
            >
              {tick.toLocaleString("en-US")}
              {unit === "percent" && "%"}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div
            role="group"
            tabIndex={0}
            aria-label="Chart. Use the left and right arrow keys to read each value."
            className="relative h-56"
            onPointerMove={onPointerMove}
            onPointerDown={onPointerMove}
            onPointerLeave={() => setActive(null)}
            onKeyDown={onKeyDown}
            onFocus={() => setActive((index) => index ?? 0)}
            onBlur={() => setActive(null)}
          >
            {ticks.map((tick) => (
              <div
                key={tick}
                className="absolute inset-x-0 border-t border-line"
                style={{ bottom: `${percent(tick)}%` }}
              />
            ))}

            {chart === "line" ? (
              <Line
                points={data.map((point, index) =>
                  point.value === null
                    ? null
                    : { x: center(index), y: percent(point.value) },
                )}
                active={active}
              />
            ) : (
              <div className="absolute inset-0 flex">
                {data.map((point, index) => (
                  <div
                    key={point.label}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end px-px"
                    style={{
                      opacity: active === null || active === index ? 1 : 0.5,
                    }}
                  >
                    {showValues && heightOf(point) > 0 && (
                      <span className="mb-1 tabular-nums">
                        {Math.round(heightOf(point)).toLocaleString("en-US")}
                      </span>
                    )}
                    {chart === "stacked" ? (
                      <Stack point={point} percent={percent} />
                    ) : (
                      <div
                        className="w-full max-w-6 shrink-0 rounded-t bg-series-1"
                        style={{ height: `${percent(point.value ?? 0)}%` }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {active !== null && (
              <Tooltip
                point={data[active]}
                unit={unit}
                metric={result.metric}
                left={center(active)}
              />
            )}
          </div>

          <div className="relative mt-2 h-4">
            {data.map(
              (point, index) =>
                index % labelEvery === 0 && (
                  <span
                    key={point.label}
                    className="absolute -translate-x-1/2 whitespace-nowrap"
                    style={{ left: `${center(index)}%` }}
                  >
                    {tickLabel(point.label)}
                  </span>
                ),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stack({
  point,
  percent,
}: {
  point: ChartPoint;
  percent: (value: number) => number;
}) {
  const kept = point.value ?? 0;
  const refunds = point.refunds ?? 0;
  return (
    <>
      {refunds > 0 && (
        <div
          className={`min-h-1.5 w-full max-w-6 shrink-0 rounded-t bg-series-2 bg-clip-padding ${kept > 0 ? "border-b-2 border-transparent" : ""}`}
          style={{ height: `${percent(refunds)}%` }}
        />
      )}
      <div
        className={`w-full max-w-6 shrink-0 bg-series-1 ${refunds > 0 ? "" : "rounded-t"}`}
        style={{ height: `${percent(kept)}%` }}
      />
    </>
  );
}

function Line({
  points,
  active,
}: {
  points: ({ x: number; y: number } | null)[];
  active: number | null;
}) {
  // A period with nothing to measure breaks the line instead of reading as 0.
  const path = points
    .map((point, index) =>
      point
        ? `${points[index - 1] ? "L" : "M"}${point.x} ${100 - point.y}`
        : "",
    )
    .join("");
  const activePoint = active === null ? null : points[active];
  return (
    <>
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <path
          d={path}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="stroke-series-1"
        />
      </svg>
      {active !== null && (
        <div
          className="absolute inset-y-0 border-l border-muted"
          style={{ left: `${((active + 0.5) / points.length) * 100}%` }}
        />
      )}
      {(points.length <= 31 ? points : [activePoint]).map(
        (point, index) =>
          point && (
            <div
              key={index}
              className="absolute size-3 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-surface bg-series-1"
              style={{ left: `${point.x}%`, bottom: `${point.y}%` }}
            />
          ),
      )}
    </>
  );
}

function Tooltip({
  point,
  unit,
  metric,
  left,
}: {
  point: ChartPoint;
  unit: Unit;
  metric: string;
  left: number;
}) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-3 py-2 whitespace-nowrap shadow-sm"
      style={
        left < 50
          ? { left: `calc(${left}% + 12px)` }
          : { right: `calc(${100 - left}% + 12px)` }
      }
    >
      <p>{rangeLabel(point.label)}</p>
      <p>
        <span className="text-sm font-semibold text-foreground">
          {format(point.value, unit)}
        </span>{" "}
        {metric}
      </p>
      {detailsOf(point).map(([name, value]) => (
        <p key={name}>
          {name}: {value}
        </p>
      ))}
    </div>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm ${color}`} />
      {label}
    </span>
  );
}

function DataTable({ result: { metric, data, unit } }: { result: ChartResult }) {
  const columns = detailsOf(data[0]).map(([name]) => name);
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-muted">Show the numbers</summary>
      <div className="mt-2 max-h-80 overflow-auto">
        <table className="w-full text-left tabular-nums">
          <thead className="text-muted">
            <tr>
              <th className="py-1.5 pr-4 font-normal">
                {isDates(data[0].label) ? "Dates" : "Name"}
              </th>
              <th className="py-1.5 pr-4 font-normal">{metric}</th>
              {columns.map((name) => (
                <th key={name} className="py-1.5 pr-4 font-normal">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((point) => (
              <tr key={point.label} className="border-t border-line">
                <td className="py-1.5 pr-4">{rangeLabel(point.label)}</td>
                <td className="py-1.5 pr-4">{format(point.value, unit)}</td>
                {detailsOf(point).map(([name, value]) => (
                  <td key={name} className="py-1.5 pr-4">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function detailsOf(point: ChartPoint): [name: string, value: string][] {
  const details: [string, string][] = [];
  const add = (name: string, value: number | undefined, unit: Unit) => {
    if (value !== undefined) details.push([name, format(value, unit)]);
  };
  add("Total sales", point.totalSales, "money");
  add("Refunds", point.refunds, "money");
  add("Repeat customers", point.repeatCustomers, "count");
  // A repeat rate is a share of customers, so it shows those and not orders.
  add("Customers", point.customers, "count");
  if (point.customers === undefined) add("Orders", point.orders, "count");
  if (point.category) details.push(["Category", point.category]);
  if (point.reasons) details.push(["Reasons", reasonsText(point.reasons)]);
  return details;
}

function reasonsText(reasons: Record<string, number>): string {
  return Object.entries(reasons)
    .map(([reason, count]) => `${reason} (${count})`)
    .join(", ");
}

// The order history names no currency, so amounts carry no symbol.
function format(value: number | null, unit: Unit): string {
  if (value === null) return "No orders";
  if (unit === "percent") return `${Math.round(value)}%`;
  const digits = unit === "money" ? 2 : 0;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Three to five round numbers from 0 to just above the highest value. */
function axisTicks(highest: number, unit: Unit): number[] {
  if (unit === "percent") return [0, 25, 50, 75, 100];
  const rough = Math.max(highest, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? rough,
  );
  const count = Math.max(1, Math.ceil(highest / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

function isThin({ orders }: ChartPoint): boolean {
  return orders !== undefined && orders > 0 && orders < 5;
}

function isDates(label: string): boolean {
  return /^\d{4}-\d{2}-\d{2}/.test(label);
}

function shortDate(date: string, options?: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...options,
  });
}

/** "2025-10-20 to 2025-10-26" becomes "20 Oct to 26 Oct". */
export function rangeLabel(label: string): string {
  if (!isDates(label)) return label;
  const [start, end] = label.split(" to ");
  return !end || start === end
    ? shortDate(start)
    : `${shortDate(start)} to ${shortDate(end)}`;
}

/** Months read as "Oct"; days and weeks as their first day, "20 Oct". */
function tickLabel(label: string): string {
  const [start, end] = label.split(" to ");
  const days = end ? (Date.parse(end) - Date.parse(start)) / 86_400_000 : 0;
  return shortDate(start, days > 7 ? { day: undefined } : undefined);
}
