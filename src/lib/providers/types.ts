import type { ChatMessage, ModelInfo, ToolSchema } from "@/types";

export interface ChatRequest {
  messages: ChatMessage[];
  tools?: ToolSchema[];
  system?: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  nativeWebSearch?: "anthropic" | "gemini";
  nativeWebSearchMaxUses?: number;
}

export interface ChatResponse {
  message: ChatMessage;
  usage: { inputTokens: number; outputTokens: number };
  stopReason: "end" | "tool_use" | "length" | "other";
}

export interface Provider {
  id: string;
  listModels(apiKey: string): Promise<ModelInfo[]>;
  chat(apiKey: string, req: ChatRequest): Promise<ChatResponse>;
}

export function newId(): string {
  return crypto.randomUUID();
}
