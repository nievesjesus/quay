import type { ChatMessage, ModelInfo } from "@/types";
import type { ChatRequest, ChatResponse, Provider } from "./types";
import { newId } from "./types";

export const OLLAMA_DEFAULT_BASE = "http://localhost:11434";

function baseOf(apiKey: string): string {
  const trimmed = (apiKey || "").trim().replace(/\/+$/, "");
  return trimmed || OLLAMA_DEFAULT_BASE;
}

function toOllamaMessages(messages: ChatMessage[], system?: string) {
  const out: Array<Record<string, unknown>> = [];
  if (system) out.push({ role: "system", content: system });
  for (const m of messages) {
    if (m.role === "tool" && m.toolResult) {
      out.push({
        role: "tool",
        content: m.toolResult.content,
        tool_name: m.toolResult.name,
      });
      if (m.toolResult.image) {
        const { data } = splitDataUrl(m.toolResult.image);
        out.push({
          role: "user",
          content: "Screenshot attached from the previous tool call:",
          images: [data],
        });
      }
    } else if (m.role === "assistant" && m.toolCalls?.length) {
      out.push({
        role: "assistant",
        content: m.content || "",
        tool_calls: m.toolCalls.map((tc) => ({
          function: { name: tc.name, arguments: tc.arguments },
        })),
      });
    } else {
      out.push({ role: m.role, content: m.content });
    }
  }
  return out;
}

export const ollama: Provider = {
  id: "ollama",
  async listModels(apiKey) {
    const base = baseOf(apiKey);
    const res = await fetch(`${base}/api/tags`);
    if (!res.ok) {
      throw new Error(
        `Ollama listModels ${res.status}: ${await res.text()}. Is Ollama running at ${base}?`,
      );
    }
    const data = (await res.json()) as {
      models: Array<{
        name: string;
        model?: string;
        details?: { parameter_size?: string; quantization_level?: string };
      }>;
    };
    return (data.models ?? []).map<ModelInfo>((m) => ({
      id: m.name,
      name: m.details?.parameter_size ? `${m.name} (${m.details.parameter_size})` : m.name,
      supportsVision: ollamaModelHasVision(m.name),
    }));
  },
  async chat(apiKey, req: ChatRequest): Promise<ChatResponse> {
    const base = baseOf(apiKey);
    const body: Record<string, unknown> = {
      model: req.model,
      messages: toOllamaMessages(req.messages, req.system),
      stream: false,
      options: {
        temperature: req.temperature ?? 0.3,
        num_predict: req.maxTokens ?? 4096,
      },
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
    }
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: req.signal,
    });
    if (!res.ok) throw new Error(`Ollama chat ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const raw = data.message ?? {};
    const toolCalls: NonNullable<ChatMessage["toolCalls"]> = (raw.tool_calls ?? []).map(
      (tc: any) => ({
        id: newId(),
        name: tc.function?.name,
        arguments: (tc.function?.arguments ?? {}) as Record<string, unknown>,
      }),
    );
    const msg: ChatMessage = {
      id: newId(),
      role: "assistant",
      content: raw.content ?? "",
      toolCalls: toolCalls.length ? toolCalls : undefined,
      createdAt: Date.now(),
    };
    const done = data.done_reason as string | undefined;
    return {
      message: msg,
      usage: {
        inputTokens: data.prompt_eval_count ?? 0,
        outputTokens: data.eval_count ?? 0,
      },
      stopReason: toolCalls.length
        ? "tool_use"
        : done === "length"
        ? "length"
        : done === "stop" || data.done
        ? "end"
        : "other",
    };
  },
};

function splitDataUrl(dataUrl: string): { mediaType: string; data: string } {
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!m) return { mediaType: "image/jpeg", data: dataUrl };
  return { mediaType: m[1], data: m[2] };
}

function ollamaModelHasVision(name: string): boolean {
  const s = name.toLowerCase();
  return /llava|bakllava|llama3\.2-vision|llama-3\.2-vision|minicpm-v|moondream|qwen2\.5-vl|qwen2-vl|granite.*vision|pixtral|gemma3/.test(
    s,
  );
}
