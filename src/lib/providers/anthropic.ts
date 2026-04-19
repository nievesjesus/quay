import type { ChatMessage, ModelInfo } from "@/types";
import type { ChatRequest, ChatResponse, Provider } from "./types";
import { newId } from "./types";

const BASE = "https://api.anthropic.com/v1";
const VERSION = "2023-06-01";

function toAnthropicMessages(messages: ChatMessage[]) {
  const out: Array<Record<string, unknown>> = [];
  for (const m of messages) {
    if (m.role === "system") continue;
    if (m.role === "tool" && m.toolResult) {
      const tr = m.toolResult;
      const innerContent: Array<Record<string, unknown>> = [
        { type: "text", text: tr.content },
      ];
      if (tr.image) {
        const { mediaType, data } = splitDataUrl(tr.image);
        innerContent.push({
          type: "image",
          source: { type: "base64", media_type: mediaType, data },
        });
      }
      out.push({
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: tr.toolCallId,
            content: innerContent,
            is_error: tr.isError ?? false,
          },
        ],
      });
    } else if (m.role === "assistant" && m.toolCalls?.length) {
      const parts: Array<Record<string, unknown>> = [];
      if (m.content) parts.push({ type: "text", text: m.content });
      for (const tc of m.toolCalls) {
        parts.push({
          type: "tool_use",
          id: tc.id,
          name: tc.name,
          input: tc.arguments,
        });
      }
      out.push({ role: "assistant", content: parts });
    } else {
      out.push({ role: m.role, content: m.content });
    }
  }
  return out;
}

export const anthropic: Provider = {
  id: "anthropic",
  async listModels(apiKey) {
    const res = await fetch(`${BASE}/models`, {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": VERSION,
        "anthropic-dangerous-direct-browser-access": "true",
      },
    });
    if (!res.ok) throw new Error(`Anthropic listModels ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { data: Array<{ id: string; display_name?: string }> };
    return data.data.map<ModelInfo>((m) => ({
      id: m.id,
      name: m.display_name ?? m.id,
      supportsVision: anthropicModelHasVision(m.id),
    }));
  },
  async chat(apiKey, req: ChatRequest): Promise<ChatResponse> {
    const body: Record<string, unknown> = {
      model: req.model,
      max_tokens: req.maxTokens ?? 4096,
      temperature: req.temperature ?? 0.3,
      messages: toAnthropicMessages(req.messages),
    };
    if (req.system) body.system = req.system;
    const toolList: Array<Record<string, unknown>> = [];
    if (req.tools?.length) {
      for (const t of req.tools) {
        toolList.push({
          name: t.name,
          description: t.description,
          input_schema: t.parameters,
        });
      }
    }
    if (req.nativeWebSearch === "anthropic") {
      toolList.push({
        type: "web_search_20250305",
        name: "web_search",
        max_uses: req.nativeWebSearchMaxUses ?? 5,
      });
    }
    if (toolList.length) body.tools = toolList;
    const res = await fetch(`${BASE}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": VERSION,
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify(body),
      signal: req.signal,
    });
    if (!res.ok) throw new Error(`Anthropic chat ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const textParts: string[] = [];
    const toolCalls: NonNullable<ChatMessage["toolCalls"]> = [];
    for (const part of data.content ?? []) {
      if (part.type === "text") textParts.push(part.text);
      else if (part.type === "tool_use") {
        toolCalls.push({
          id: part.id,
          name: part.name,
          arguments: (part.input ?? {}) as Record<string, unknown>,
        });
      }
    }
    const msg: ChatMessage = {
      id: newId(),
      role: "assistant",
      content: textParts.join("\n"),
      toolCalls: toolCalls.length ? toolCalls : undefined,
      createdAt: Date.now(),
    };
    return {
      message: msg,
      usage: {
        inputTokens: data.usage?.input_tokens ?? 0,
        outputTokens: data.usage?.output_tokens ?? 0,
      },
      stopReason:
        data.stop_reason === "tool_use"
          ? "tool_use"
          : data.stop_reason === "end_turn"
          ? "end"
          : data.stop_reason === "max_tokens"
          ? "length"
          : "other",
    };
  },
};

function splitDataUrl(dataUrl: string): { mediaType: string; data: string } {
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!m) return { mediaType: "image/jpeg", data: dataUrl };
  return { mediaType: m[1], data: m[2] };
}

function anthropicModelHasVision(id: string): boolean {
  const s = id.toLowerCase();
  if (/claude-3(-|\.)(opus|sonnet|haiku|5-sonnet|5-haiku|7)/.test(s)) return true;
  if (/claude-(sonnet|opus|haiku)-[45]/.test(s)) return true;
  if (/claude-[45]/.test(s)) return true;
  return false;
}
