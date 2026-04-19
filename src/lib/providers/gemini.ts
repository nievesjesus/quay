import type { ChatMessage, ModelInfo } from "@/types";
import type { ChatRequest, ChatResponse, Provider } from "./types";
import { newId } from "./types";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

function toGeminiContents(messages: ChatMessage[]) {
  const out: Array<Record<string, unknown>> = [];
  for (const m of messages) {
    if (m.role === "system") continue;
    if (m.role === "tool" && m.toolResult) {
      out.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: m.toolResult.name,
              response: { result: m.toolResult.content },
            },
          },
        ],
      });
      if (m.toolResult.image) {
        const { mediaType, data } = splitDataUrl(m.toolResult.image);
        out.push({
          role: "user",
          parts: [
            { text: "Screenshot attached from the previous tool call:" },
            { inlineData: { mimeType: mediaType, data } },
          ],
        });
      }
    } else if (m.role === "assistant" && m.toolCalls?.length) {
      const parts: Array<Record<string, unknown>> = [];
      if (m.content) parts.push({ text: m.content });
      for (const tc of m.toolCalls) {
        parts.push({ functionCall: { name: tc.name, args: tc.arguments } });
      }
      out.push({ role: "model", parts });
    } else {
      out.push({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      });
    }
  }
  return out;
}

export const gemini: Provider = {
  id: "gemini",
  async listModels(apiKey) {
    const res = await fetch(`${BASE}/models?key=${encodeURIComponent(apiKey)}`);
    if (!res.ok) throw new Error(`Gemini listModels ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as {
      models: Array<{
        name: string;
        displayName?: string;
        inputTokenLimit?: number;
        supportedGenerationMethods?: string[];
      }>;
    };
    return data.models
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map<ModelInfo>((m) => {
        const id = m.name.replace(/^models\//, "");
        return {
          id,
          name: m.displayName ?? m.name,
          contextWindow: m.inputTokenLimit,
          supportsVision: geminiModelHasVision(id),
        };
      });
  },
  async chat(apiKey, req: ChatRequest): Promise<ChatResponse> {
    const body: Record<string, unknown> = {
      contents: toGeminiContents(req.messages),
      generationConfig: {
        maxOutputTokens: req.maxTokens ?? 4096,
        temperature: req.temperature ?? 0.3,
      },
    };
    if (req.system) body.systemInstruction = { parts: [{ text: req.system }] };
    const toolGroups: Array<Record<string, unknown>> = [];
    if (req.tools?.length) {
      toolGroups.push({
        functionDeclarations: req.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      });
    }
    if (req.nativeWebSearch === "gemini") {
      toolGroups.push({ google_search: {} });
    }
    if (toolGroups.length) body.tools = toolGroups;
    const url = `${BASE}/models/${encodeURIComponent(req.model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: req.signal,
    });
    if (!res.ok) throw new Error(`Gemini chat ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const cand = data.candidates?.[0];
    const parts = cand?.content?.parts ?? [];
    const textParts: string[] = [];
    const toolCalls: NonNullable<ChatMessage["toolCalls"]> = [];
    for (const p of parts) {
      if (p.text) textParts.push(p.text);
      if (p.functionCall) {
        toolCalls.push({
          id: newId(),
          name: p.functionCall.name,
          arguments: (p.functionCall.args ?? {}) as Record<string, unknown>,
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
    const finish = cand?.finishReason as string | undefined;
    return {
      message: msg,
      usage: {
        inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
      },
      stopReason: toolCalls.length
        ? "tool_use"
        : finish === "STOP"
        ? "end"
        : finish === "MAX_TOKENS"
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

function geminiModelHasVision(id: string): boolean {
  const s = id.toLowerCase();
  if (/embedding|aqa|text-bison|imagen/.test(s)) return false;
  if (/gemini-1\.0/.test(s)) return false;
  if (/gemini-(1\.5|2\.|2-|3\.|3-|pro|flash|ultra)/.test(s)) return true;
  return false;
}
