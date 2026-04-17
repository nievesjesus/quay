import type { ModelInfo, ProviderId, UsageRecord } from "@/types";

const KEY = "quay.usage";

export interface UsageSummary {
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  records: UsageRecord[];
}

export function computeCost(
  model: ModelInfo | undefined,
  inputTokens: number,
  outputTokens: number,
): number {
  if (!model) return 0;
  const i = (model.inputCostPer1M ?? 0) * (inputTokens / 1_000_000);
  const o = (model.outputCostPer1M ?? 0) * (outputTokens / 1_000_000);
  return i + o;
}

export async function recordUsage(
  provider: ProviderId,
  modelInfo: ModelInfo | undefined,
  inputTokens: number,
  outputTokens: number,
  sessionId: string | null,
): Promise<UsageRecord> {
  const rec: UsageRecord = {
    provider,
    model: modelInfo?.id ?? "unknown",
    sessionId,
    inputTokens,
    outputTokens,
    costUsd: computeCost(modelInfo, inputTokens, outputTokens),
    at: Date.now(),
  };
  const got = await chrome.storage.local.get(KEY);
  const list = ((got[KEY] as UsageRecord[] | undefined) ?? []).slice(-999);
  list.push(rec);
  await chrome.storage.local.set({ [KEY]: list });
  return rec;
}

export async function getUsage(): Promise<UsageSummary> {
  const got = await chrome.storage.local.get(KEY);
  const list = (got[KEY] as UsageRecord[] | undefined) ?? [];
  return list.reduce<UsageSummary>(
    (acc, r) => {
      acc.inputTokens += r.inputTokens;
      acc.outputTokens += r.outputTokens;
      acc.costUsd += r.costUsd;
      acc.records.push(r);
      return acc;
    },
    { inputTokens: 0, outputTokens: 0, costUsd: 0, records: [] },
  );
}

export async function clearUsage(): Promise<void> {
  await chrome.storage.local.remove(KEY);
}
