import type { ModelInfo, ProviderId } from "@/types";

interface Price {
  in: number;
  out: number;
}

// Approximate public list prices (USD per 1M tokens). Used as a fallback when
// the provider's list API does not return pricing. OpenRouter already returns
// pricing, so it is not included here.
const TABLE: Record<ProviderId, Array<[RegExp, Price]>> = {
  openai: [
    // GPT-5 family
    [/^gpt-5\.4-pro/i, { in: 30, out: 180 }],
    [/^gpt-5\.4-nano/i, { in: 0.2, out: 1.25 }],
    [/^gpt-5\.4-mini/i, { in: 0.75, out: 4.5 }],
    [/^gpt-5\.4/i, { in: 2.5, out: 15 }],
    [/^gpt-5\.3.*codex/i, { in: 1.75, out: 14 }],
    [/^gpt-5\.3/i, { in: 1.75, out: 14 }],
    [/^gpt-5/i, { in: 2.5, out: 15 }],
    // Realtime (text-token pricing)
    [/realtime-mini/i, { in: 0.6, out: 2.4 }],
    [/realtime/i, { in: 4, out: 16 }],
    // Deep-research variants
    [/^o4-mini.*deep-research/i, { in: 1, out: 4 }],
    [/^o3.*deep-research/i, { in: 5, out: 20 }],
    // o-series
    [/^o4-mini/i, { in: 4, out: 16 }],
    [/^o3-mini/i, { in: 1.1, out: 4.4 }],
    [/^o3/i, { in: 2, out: 8 }],
    [/^o1-mini/i, { in: 3, out: 12 }],
    [/^o1/i, { in: 15, out: 60 }],
    // Transcription (text-token pricing)
    [/gpt-4o-mini-transcribe/i, { in: 1.25, out: 5 }],
    [/gpt-4o-transcribe/i, { in: 2.5, out: 10 }],
    // GPT-4 family (legacy fallback)
    [/^gpt-4\.1-nano/i, { in: 0.1, out: 0.4 }],
    [/^gpt-4\.1-mini/i, { in: 0.4, out: 1.6 }],
    [/^gpt-4\.1/i, { in: 2, out: 8 }],
    [/^gpt-4o-mini/i, { in: 0.15, out: 0.6 }],
    [/^gpt-4o/i, { in: 2.5, out: 10 }],
    [/^gpt-4-turbo/i, { in: 10, out: 30 }],
    [/^gpt-4\b/i, { in: 30, out: 60 }],
    [/^gpt-3\.5/i, { in: 0.5, out: 1.5 }],
  ],
  anthropic: [
    // Opus family (most specific first)
    [/opus-4-7/i, { in: 5, out: 25 }],
    [/opus-4-6/i, { in: 5, out: 25 }],
    [/opus-4-5/i, { in: 5, out: 25 }],
    [/opus-4-1/i, { in: 15, out: 75 }],
    [/opus-4/i, { in: 15, out: 75 }],
    [/3.*opus|opus.*3/i, { in: 15, out: 75 }],
    // Sonnet family
    [/sonnet-4-6/i, { in: 3, out: 15 }],
    [/sonnet-4-5/i, { in: 3, out: 15 }],
    [/sonnet-4/i, { in: 3, out: 15 }],
    [/3-?7.*sonnet|sonnet.*3-?7/i, { in: 3, out: 15 }],
    [/3-?5.*sonnet|sonnet.*3-?5/i, { in: 3, out: 15 }],
    [/3.*sonnet|sonnet.*3/i, { in: 3, out: 15 }],
    // Haiku family
    [/haiku-4-5/i, { in: 1, out: 5 }],
    [/haiku-4/i, { in: 1, out: 5 }],
    [/3-?5.*haiku|haiku.*3-?5/i, { in: 0.8, out: 4 }],
    [/3.*haiku|haiku.*3/i, { in: 0.25, out: 1.25 }],
  ],
  gemini: [
    // Gemini 3 (preview)
    [/3.*pro/i, { in: 2, out: 12 }],
    [/3.*flash/i, { in: 0.5, out: 3 }],
    // Gemini 2.5 (base tier, ≤200K context)
    [/2\.5.*pro/i, { in: 1.25, out: 10 }],
    [/2\.5.*flash-lite/i, { in: 0.1, out: 0.4 }],
    [/2\.5.*flash/i, { in: 0.3, out: 2.5 }],
    // Gemini 2.0
    [/2\.0.*flash-lite/i, { in: 0.08, out: 0.3 }],
    [/2\.0.*flash/i, { in: 0.1, out: 0.4 }],
    // Gemini 1.5 (legacy fallback)
    [/1\.5.*pro/i, { in: 1.25, out: 5 }],
    [/1\.5.*flash-8b/i, { in: 0.0375, out: 0.15 }],
    [/1\.5.*flash/i, { in: 0.075, out: 0.3 }],
  ],
  openrouter: [],
  ollama: [],
};

export function fallbackPricing(
  provider: ProviderId,
  modelId: string,
): { inputCostPer1M: number; outputCostPer1M: number } | undefined {
  for (const [re, p] of TABLE[provider] ?? []) {
    if (re.test(modelId)) return { inputCostPer1M: p.in, outputCostPer1M: p.out };
  }
  return undefined;
}

export function enrichPricing(
  provider: ProviderId,
  list: ModelInfo[],
): ModelInfo[] {
  return list.map((m) => {
    if (typeof m.inputCostPer1M === "number" || typeof m.outputCostPer1M === "number") {
      return m;
    }
    const fb = fallbackPricing(provider, m.id);
    if (!fb) return m;
    return { ...m, ...fb };
  });
}
