import type { ProviderId } from "@/types";
import type { Provider } from "./types";
import { openai } from "./openai";
import { anthropic } from "./anthropic";
import { gemini } from "./gemini";
import { openrouter } from "./openrouter";
import { ollama, OLLAMA_DEFAULT_BASE } from "./ollama";

export const providers: Record<ProviderId, Provider> = {
  openai,
  anthropic,
  gemini,
  openrouter,
  ollama,
};

export const providerLabels: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Google Gemini",
  openrouter: "OpenRouter",
  ollama: "Ollama (local)",
};

export const LOCAL_PROVIDERS: ProviderId[] = ["ollama"];
export { OLLAMA_DEFAULT_BASE };

export type { Provider, ChatRequest, ChatResponse } from "./types";
