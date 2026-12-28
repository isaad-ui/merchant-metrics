import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  InvalidToolInputError,
  isStepCount,
  RetryError,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from "ai";
import { chatInstructions } from "@/lib/chat-instructions";
import { DATE_PROBLEM } from "@/lib/date-ranges";
import {
  createMetricTools,
  type ChatMessage,
  type ChatMetadata,
} from "@/lib/metric-tools";

const EFFORTS = ["none", "minimal", "low", "medium", "high", "xhigh"] as const;

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const modelId = process.env.OPENROUTER_MODEL;
  if (!apiKey || !modelId) {
    return Response.json(
      { error: "Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local." },
      { status: 500 },
    );
  }

  const body = await request.json().catch(() => null);
  const validated = await safeValidateUIMessages({ messages: body?.messages });
  if (!validated.success) {
    return Response.json(
      { error: "Send { messages } as AI SDK UI messages." },
      { status: 400 },
    );
  }

  // Optional. Without it, each model reasons as much as it does by default.
  const effort = EFFORTS.find(
    (name) => name === process.env.OPENROUTER_REASONING_EFFORT?.trim(),
  );
  const steps: NonNullable<ChatMetadata["steps"]> = [];

  const result = streamText({
    model: createOpenRouter({ apiKey }).chat(modelId, {
      parallelToolCalls: false,
      ...(effort && { reasoning: { effort } }),
      // Free models are often busy, so OpenRouter tries these next.
      models: process.env.OPENROUTER_FALLBACK_MODELS?.split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    }),
    instructions: chatInstructions,
    messages: await convertToModelMessages(validated.data, {
      // A stopped answer can leave a tool call without a result.
      ignoreIncompleteToolCalls: true,
    }),
    tools: createMetricTools(),
    // Step 1 may call one tool. Step 2 can only write the answer.
    stopWhen: isStepCount(2),
    prepareStep: ({ stepNumber }) =>
      stepNumber === 0 ? {} : { toolChoice: "none" },
    abortSignal: request.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream<ReturnType<typeof createMetricTools>, ChatMessage>({
      stream: result.stream,
      sendReasoning: false,
      onError: describeError,
      // Shown on the page only when its address has ?timing=1.
      messageMetadata: ({ part }) => {
        if (part.type !== "finish-step") return;
        steps.push({
          model: part.response.modelId,
          reasoningTokens: part.usage.outputTokenDetails.reasoningTokens,
        });
        return { steps: [...steps] };
      },
    }),
  });
}

function describeError(error: unknown): string {
  console.error(error);
  if (InvalidToolInputError.isInstance(error)) {
    // The page looks for DATE_PROBLEM to decide whether to blame the dates.
    return error.message.includes(DATE_PROBLEM)
      ? `${DATE_PROBLEM} they are not real or not in the order history.`
      : "The tool could not use this request.";
  }
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  const status = APICallError.isInstance(cause) ? cause.statusCode : undefined;
  if (status === 401) return "OpenRouter rejected the API key.";
  if (status === 404) return "OpenRouter could not find or use this model.";
  if (status === 429) return "The free models are busy. Try again in a minute.";
  return "Something went wrong while answering. Please try again.";
}
