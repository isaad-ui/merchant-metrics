// Asks the running chat route a question and prints what it streams back:
//   npm run dev                                       in one terminal
//   npm run ask "which jackets came back last week"   in another
import { DefaultChatTransport } from "ai";

const question = process.argv.slice(2).join(" ");
if (!question) {
  console.error('Usage: npm run ask "your question"');
  process.exit(1);
}

const transport = new DefaultChatTransport({
  api: `${process.env.CHAT_URL ?? "http://localhost:3000"}/api/chat`,
});

try {
  const stream = await transport.sendMessages({
    chatId: "terminal",
    trigger: "submit-message",
    messageId: undefined,
    abortSignal: undefined,
    messages: [
      { id: "1", role: "user", parts: [{ type: "text", text: question }] },
    ],
  });
  const reader = stream.getReader();
  while (true) {
    const { done, value: chunk } = await reader.read();
    if (done) break;
    if (chunk.type === "tool-input-available") {
      console.log(`\nTool call: ${chunk.toolName}`, chunk.input);
    } else if (chunk.type === "tool-output-available") {
      console.log("\nChart data:", JSON.stringify(chunk.output, null, 2), "\n");
    } else if (chunk.type === "text-delta") {
      process.stdout.write(chunk.delta);
    } else if (
      chunk.type === "error" ||
      chunk.type === "tool-input-error" ||
      chunk.type === "tool-output-error"
    ) {
      console.error(`\nError: ${chunk.errorText}`);
      process.exitCode = 1;
    }
  }
  console.log();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error("Is `npm run dev` running in another terminal?");
  process.exitCode = 1;
}
