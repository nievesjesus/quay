import type { ChatMessage, ModelInfo, ProviderId } from "@/types";
import { providers } from "@/lib/providers";
import { newId } from "@/lib/providers/types";
import { recordUsage } from "@/lib/usage/tracker";

export function approxTokens(text: string): number {
  // rough heuristic: ~4 chars per token, with a floor.
  return Math.ceil((text || "").length / 4);
}

export function totalTokens(messages: ChatMessage[]): number {
  return messages.reduce((acc, m) => {
    let n = approxTokens(m.content || "");
    if (m.toolCalls?.length) {
      for (const tc of m.toolCalls) n += approxTokens(JSON.stringify(tc.arguments));
    }
    if (m.toolResult) n += approxTokens(m.toolResult.content);
    return acc + n + 4;
  }, 0);
}

export function shouldCompact(
  messages: ChatMessage[],
  model: ModelInfo | undefined,
  threshold: number,
): boolean {
  if (!model?.contextWindow) return false;
  const used = totalTokens(messages);
  return used / model.contextWindow > threshold;
}

export async function compactMessages(
  messages: ChatMessage[],
  providerId: ProviderId,
  apiKey: string,
  model: string,
  sessionId: string | null = null,
  modelInfo?: ModelInfo,
  keepLast: number = 6,
): Promise<ChatMessage[]> {
  if (messages.length <= keepLast + 2) return messages;
  const provider = providers[providerId];
  const toSummarize = messages.slice(0, -keepLast);
  const keep = messages.slice(-keepLast);
  const transcript = toSummarize
    .map((m) => {
      if (m.role === "tool" && m.toolResult) {
        return `tool(${m.toolResult.name}) -> ${truncate(m.toolResult.content, 400)}`;
      }
      if (m.toolCalls?.length) {
        const calls = m.toolCalls
          .map((tc) => `${tc.name}(${truncate(JSON.stringify(tc.arguments), 120)})`)
          .join(", ");
        return `${m.role}: ${m.content || ""} [calls: ${calls}]`;
      }
      return `${m.role}: ${truncate(m.content, 800)}`;
    })
    .join("\n");

  const res = await provider.chat(apiKey, {
    model,
    system:
      "You compress a running agent transcript into a concise bullet-point summary. Preserve: user's goals, verified facts, open questions, visited URLs, and any state the agent must remember to continue. Omit small talk. Output only the summary.",
    messages: [
      {
        id: newId(),
        role: "user",
        content: `Summarize this transcript in <= 400 tokens:\n\n${transcript}`,
        createdAt: Date.now(),
      },
    ],
    maxTokens: 600,
    temperature: 0.1,
  });

  await recordUsage(
    providerId,
    modelInfo,
    res.usage.inputTokens,
    res.usage.outputTokens,
    sessionId,
  );

  const summary: ChatMessage = {
    id: newId(),
    role: "system",
    content: `Conversation summary (compacted):\n${res.message.content}`,
    createdAt: Date.now(),
    compacted: true,
  };

  return [summary, ...keep];
}

function truncate(s: string, n: number): string {
  if (!s) return "";
  return s.length <= n ? s : s.slice(0, n) + "…";
}
