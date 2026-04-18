import type { ChatMessage, ModelInfo } from "@/types";
import type { ChatRequest, ChatResponse, Provider } from "./types";
import { newId } from "./types";

const BASE = "https://openrouter.ai/api/v1";

function toOaiMessages(messages: ChatMessage[], system?: string) {
  const out: Array<Record<string, unknown>> = [];
  if (system) out.push({ role: "system", content: system });
  for (const m of messages) {
    if (m.role === "tool" && m.toolResult) {
      out.push({
        role: "tool",
        tool_call_id: m.toolResult.toolCallId,
        content: m.toolResult.content,
      });
      if (m.toolResult.image) {
        out.push({
          role: "user",
          content: [
            {
              type: "text",
              text: "Screenshot attached from the previous tool call:",
            },
            { type: "image_url", image_url: { url: m.toolResult.image } },
          ],
        });
      }
    } else if (m.role === "assistant" && m.toolCalls?.length) {
      out.push({
        role: "assistant",
        content: m.content || null,
        tool_calls: m.toolCalls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
        })),
      });
    } else {
      out.push({ role: m.role, content: m.content });
    }
  }
  return out;
}

export const openrouter: Provider = {
  id: "openrouter",
  async listModels(apiKey) {
    const res = await fetch(`${BASE}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) throw new Error(`OpenRouter listModels ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as {
      data: Array<{
        id: string;
        name?: string;
        context_length?: number;
        pricing?: { prompt?: string; completion?: string };
        architecture?: { input_modalities?: string[]; modality?: string };
      }>;
    };
    return data.data.map<ModelInfo>((m) => ({
      id: m.id,
      name: m.name ?? m.id,
      contextWindow: m.context_length,
      inputCostPer1M: m.pricing?.prompt ? parseFloat(m.pricing.prompt) * 1_000_000 : undefined,
      outputCostPer1M: m.pricing?.completion
        ? parseFloat(m.pricing.completion) * 1_000_000
        : undefined,
      supportsVision:
        m.architecture?.input_modalities?.includes("image") ??
        /image|vision|->text/.test(m.architecture?.modality ?? ""),
    }));
  },
  async chat(apiKey, req: ChatRequest): Promise<ChatResponse> {
    const body: Record<string, unknown> = {
      model: req.model,
      messages: toOaiMessages(req.messages, req.system),
      max_tokens: req.maxTokens ?? 4096,
      temperature: req.temperature ?? 0.3,
    };
    if (req.tools?.length) {
      body.tools = req.tools.map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
      body.tool_choice = "auto";
    }
    const res = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://local-extension/quay",
        "X-Title": "Quay",
      },
      body: JSON.stringify(body),
      signal: req.signal,
    });
    if (!res.ok) throw new Error(`OpenRouter chat ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const choice = data.choices?.[0];
    const raw = choice?.message;
    const toolCalls = (raw?.tool_calls ?? []).map((tc: any) => ({
      id: tc.id,
      name: tc.function.name,
      arguments: safeJson(tc.function.arguments),
    }));
    const msg: ChatMessage = {
      id: newId(),
      role: "assistant",
      content: raw?.content ?? "",
      toolCalls: toolCalls.length ? toolCalls : undefined,
      createdAt: Date.now(),
    };
    const finish = choice?.finish_reason as string;
    return {
      message: msg,
      usage: {
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      },
      stopReason:
        finish === "tool_calls"
          ? "tool_use"
          : finish === "stop"
          ? "end"
          : finish === "length"
          ? "length"
          : "other",
    };
  },
};

function safeJson(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
