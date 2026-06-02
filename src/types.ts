export type ProviderId =
  | "openai"
  | "anthropic"
  | "gemini"
  | "openrouter"
  | "ollama";

export interface ProviderConfig {
  id: ProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface ModelInfo {
  id: string;
  name: string;
  contextWindow?: number;
  inputCostPer1M?: number;
  outputCostPer1M?: number;
  supportsVision?: boolean;
}

export type Role = "system" | "user" | "assistant" | "tool";

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  toolCallId: string;
  name: string;
  content: string;
  isError?: boolean;
  image?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  toolCalls?: ToolCall[];
  toolResult?: ToolResult;
  createdAt: number;
  tokens?: { input: number; output: number };
  compacted?: boolean;
}

export interface UsageRecord {
  provider: ProviderId;
  model: string;
  sessionId: string | null;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  at: number;
}

export interface MemoryEntry {
  key: string;
  value: string;
  updatedAt: number;
}

export interface RecipeStep {
  toolName: string;
  arguments: Record<string, unknown>;
  selector?: string;
  elementLabel?: string;
  at: number;
}

export type RecipeSchedule =
  | { type: "interval"; minutes: number }
  | { type: "daily"; hour: number; minute: number }
  | { type: "weekly"; weekday: number; hour: number; minute: number }; // weekday: 0=Sunday

export interface Recipe {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  steps: RecipeStep[];
  sessionId?: string;
  schedule?: RecipeSchedule;
  lastRunAt?: number;
  lastRunError?: string;
}

export type WebSearchMode = "off" | "auto" | "tavily";

export interface WebSearchConfig {
  mode: WebSearchMode;
  tavilyApiKey: string;
  ollamaApiKey: string;
  maxResults: number;
}

export interface Settings {
  providers: Partial<Record<ProviderId, ProviderConfig>>;
  activeProvider: ProviderId | null;
  autonomous: boolean;
  requireConfirmation: boolean;
  autoCompactThreshold: number;
  maxAutonomousSteps: number;
  toolWhitelist: string[];
  planFirst: boolean;
  visionMode: boolean;
  /** Show the animated on-screen cursor while Quay interacts with a page. */
  showCursor?: boolean;
  /** Cursor travel feel: "subtle" (fast) or "cinematic" (slow). */
  cursorSpeed?: "subtle" | "cinematic";
  webSearch: WebSearchConfig;
}

export interface ToolSchema {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface Session {
  id: string;
  groupId: number;
  rootTabId: number | null;
  windowId: number | null;
  title: string;
  createdAt: number;
  lastActiveAt: number;
}

export type BgRequest =
  | { type: "EXEC_TOOL"; call: ToolCall; sessionId: string }
  | { type: "SET_GLOW"; sessionId: string; on: boolean }
  | { type: "LIST_SESSIONS" }
  | { type: "GET_SESSION_FOR_TAB"; tabId: number }
  | { type: "CREATE_SESSION"; tabId: number; title?: string }
  | { type: "CREATE_FRESH_SESSION"; tabId: number; title?: string }
  | { type: "CLOSE_SESSION"; sessionId: string }
  | { type: "RENAME_SESSION"; sessionId: string; title: string }
  | { type: "RESOLVE_ACTIVE_SESSION" };

export type BgResponse =
  | { ok: true; result?: unknown }
  | { ok: false; error: string };
