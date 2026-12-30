"use client";

import { useChat } from "@ai-sdk/react";
import { getToolName, isToolUIPart } from "ai";
import { useEffect, useState } from "react";
import { DATE_PROBLEM } from "@/lib/date-ranges";
import type {
  ChartResult,
  ChatMessage,
  ChatMetadata,
} from "@/lib/metric-tools";
import { Chart, ChartSkeleton, rangeLabel } from "./charts";

const EXAMPLES = [
  "Which jackets came back last week?",
  "What sold best this season?",
  "Sales by week, last 8 weeks",
  "Are returns eating my sales? Show it by month",
  "Repeat customer share by month",
];

type Turn = { id: string; question: string; answer: ChatMessage[] };

export function Dashboard() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, regenerate, stop, status, error } =
    useChat<ChatMessage>();
  const [askedAt, setAskedAt] = useState<number>();
  const busy = status === "submitted" || status === "streaming";

  function ask(question: string) {
    if (busy || !question.trim()) return;
    setAskedAt(startTime());
    sendMessage({ text: question.trim() });
    setInput("");
  }

  const turns = groupTurns(messages);

  return (
    <>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          ask(input);
        }}
      >
        <input
          aria-label="Your question"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Which jackets came back last week?"
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-4 py-3 placeholder:text-muted"
        />
        {busy ? (
          <button
            type="button"
            onClick={stop}
            className="w-20 rounded-lg border border-line bg-surface font-medium"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            className="w-20 rounded-lg bg-foreground font-medium text-background"
          >
            Ask
          </button>
        )}
      </form>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            disabled={busy}
            onClick={() => ask(example)}
            className="rounded-full border border-line px-3 py-1.5 text-left hover:bg-surface disabled:opacity-50"
          >
            {example}
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-4">
        {turns
          .map((turn, index) => {
            const latest = index === turns.length - 1;
            return (
              <Answer
                key={turn.id}
                turn={turn}
                loading={latest && busy}
                error={latest ? error : undefined}
                askedAt={askedAt}
                onRetry={() => {
                  setAskedAt(startTime());
                  regenerate();
                }}
              />
            );
          })
          .reverse()}
      </div>
    </>
  );
}

function Answer({
  turn,
  loading,
  error,
  askedAt,
  onRetry,
}: {
  turn: Turn;
  loading: boolean;
  error?: Error;
  askedAt?: number;
  onRetry: () => void;
}) {
  const parts = turn.answer.flatMap((message) => message.parts);
  const text = parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();
  const tools = parts.filter(isToolUIPart);
  const done = tools.find((part) => part.state === "output-available");
  const chart = done?.output as ChartResult | undefined;
  const problem = tools.find((part) => part.state === "output-error");
  const steps = turn.answer.flatMap((message) => message.metadata?.steps ?? []);

  return (
    <article
      aria-busy={loading}
      className="rounded-xl bg-surface p-4 sm:p-6"
    >
      <h2 className="text-lg font-semibold">{turn.question}</h2>
      {chart ? (
        <>
          {done && <HowItWasRead tool={getToolName(done)} result={chart} />}
          <Chart result={chart} />
        </>
      ) : (
        loading &&
        !text && (
          <ChartSkeleton
            label={tools.length ? "Drawing your chart…" : "Reading your orders…"}
          />
        )
      )}
      <div aria-live="polite">
        {text ? (
          <p className="mt-4 whitespace-pre-line">{text}</p>
        ) : (
          chart &&
          loading && <p className="mt-4 text-muted">Writing the summary…</p>
        )}
        {!loading && !error && !text && !chart && (
          <p className="mt-3 text-muted">
            {!problem
              ? "No answer came back. Try asking again."
              : problem.errorText?.includes(DATE_PROBLEM)
                ? "The orders could not be read for those dates. Try asking for dates between 1 May and 27 October 2025."
                : "That question could not be turned into a chart. Try asking it another way."}
          </p>
        )}
      </div>
      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3">
          <p>{errorText(error)}</p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium"
          >
            Try again
          </button>
        </div>
      )}
      {chart && <ChartTime askedAt={askedAt} steps={steps} />}
    </article>
  );
}

/** Which tool and dates the chart rests on, so the merchant can check them. */
function HowItWasRead({ tool, result }: { tool: string; result: ChartResult }) {
  const facts = [
    ["Tool used", tool],
    ["Dates read", rangeLabel(`${result.startDate} to ${result.endDate}`)],
    [
      "Read from",
      result.datesFrom === "question" ? "your question" : "our default dates",
    ],
  ];
  return (
    <dl className="mt-3 mb-5 grid gap-2 sm:grid-cols-3">
      {facts.map(([name, value]) => (
        <div key={name} className="rounded-lg border border-line px-3 py-2">
          <dt className="text-xs text-muted">{name}</dt>
          <dd className="font-semibold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Only set when the page address has ?timing=1, so visitors see no timer. */
function startTime(): number | undefined {
  const timing = new URLSearchParams(window.location.search).get("timing");
  return timing === "1" ? performance.now() : undefined;
}

/** Added to the page together with the chart, so it stops as the chart appears. */
function ChartTime({
  askedAt,
  steps,
}: {
  askedAt?: number;
  steps: NonNullable<ChatMetadata["steps"]>;
}) {
  // Keeps its own question's start when a later question is asked.
  const [start] = useState(askedAt);
  const [seconds, setSeconds] = useState<number>();

  useEffect(() => {
    if (start === undefined) return;
    const elapsed = (performance.now() - start) / 1000;
    const frame = requestAnimationFrame(() => setSeconds(elapsed));
    return () => cancelAnimationFrame(frame);
  }, [start]);

  return seconds === undefined ? null : (
    <div className="mt-4 text-sm text-muted tabular-nums">
      <p>First chart: {seconds.toFixed(3)} seconds</p>
      {steps.map(({ model, reasoningTokens }, index) => (
        <p key={index}>
          {index === 0 ? "Picked the chart" : "Wrote the summary"}: {model}
          {reasoningTokens !== undefined &&
            `, ${reasoningTokens.toLocaleString("en-US")} reasoning tokens`}
        </p>
      ))}
    </div>
  );
}

/** Each question with the reply that followed it. */
function groupTurns(messages: ChatMessage[]): Turn[] {
  const turns: Turn[] = [];
  for (const message of messages) {
    if (message.role === "user") {
      const question = message.parts
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("");
      turns.push({ id: message.id, question, answer: [] });
    } else {
      turns.at(-1)?.answer.push(message);
    }
  }
  return turns;
}

/** The route sends plain text mid-stream, or JSON when it refuses a request. */
function errorText({ message }: Error): string {
  try {
    return JSON.parse(message).error ?? message;
  } catch {
    return message === "Failed to fetch"
      ? "Could not reach the server. Check your connection."
      : message;
  }
}
