import type { ProviderId, WebSearchConfig } from "@/types";

export type WebSearchSource =
  | { kind: "none"; reason: string }
  | { kind: "tavily" }
  | { kind: "ollama" }
  | { kind: "native-anthropic" }
  | { kind: "native-gemini" };

export function resolveWebSearchSource(
  ws: WebSearchConfig,
  providerId: ProviderId | null,
): WebSearchSource {
  if (ws.mode === "off") return { kind: "none", reason: "Web search disabled" };
  if (ws.mode === "tavily") {
    if (!ws.tavilyApiKey.trim()) {
      return { kind: "none", reason: "Tavily API key not set" };
    }
    return { kind: "tavily" };
  }
  // auto
  if (providerId === "anthropic") return { kind: "native-anthropic" };
  if (providerId === "gemini") return { kind: "native-gemini" };
  if (providerId === "ollama" && ws.ollamaApiKey.trim()) {
    return { kind: "ollama" };
  }
  if (ws.tavilyApiKey.trim()) return { kind: "tavily" };
  return {
    kind: "none",
    reason:
      "Auto mode: no native search for this provider and no Tavily key configured",
  };
}

export interface SearchResult {
  title: string;
  url: string;
  content: string;
}

export interface SearchResponse {
  source: "tavily" | "ollama";
  query: string;
  answer?: string;
  results: SearchResult[];
}

export async function tavilySearch(
  query: string,
  maxResults: number,
  apiKey: string,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query,
      max_results: maxResults,
      search_depth: "basic",
      include_answer: true,
    }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Tavily ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    answer?: string;
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };
  return {
    source: "tavily",
    query,
    answer: data.answer,
    results: (data.results ?? []).map((r) => ({
      title: r.title ?? "",
      url: r.url ?? "",
      content: r.content ?? "",
    })),
  };
}

export async function ollamaSearch(
  query: string,
  maxResults: number,
  apiKey: string,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const res = await fetch("https://ollama.com/api/web_search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ query, max_results: maxResults }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`Ollama web_search ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };
  return {
    source: "ollama",
    query,
    results: (data.results ?? []).map((r) => ({
      title: r.title ?? "",
      url: r.url ?? "",
      content: r.content ?? "",
    })),
  };
}
