import { useMemo } from "react";
import { useStore, useActiveMessages } from "@/lib/store";
import { totalTokens } from "@/lib/context/compact";
import { providerLabels } from "@/lib/providers";

export default function UsageBar() {
  const usage = useStore((s) => s.usage);
  const settings = useStore((s) => s.settings);
  const models = useStore((s) => s.models);
  const activeSessionId = useStore((s) => s.activeSessionId);
  const messages = useActiveMessages();

  const { input, output, cost } = useMemo(() => {
    return usage
      .filter((r) => r.sessionId === activeSessionId)
      .reduce(
        (acc, r) => {
          acc.input += r.inputTokens;
          acc.output += r.outputTokens;
          acc.cost += r.costUsd;
          return acc;
        },
        { input: 0, output: 0, cost: 0 },
      );
  }, [usage, activeSessionId]);

  const active = settings.activeProvider;
  const modelId = active ? settings.providers[active]?.model : null;
  const modelInfo = active && modelId ? models[active]?.find((m) => m.id === modelId) : null;
  const used = totalTokens(messages);
  const ctx = modelInfo?.contextWindow ?? 0;
  const ctxPct = ctx ? Math.min(100, Math.round((used / ctx) * 100)) : 0;
  const warn = ctx > 0 && ctxPct >= Math.round(settings.autoCompactThreshold * 100);

  return (
    <div className="status-bar">
      <div className="sb-left">
        <div
          className="sb-model"
          title={
            active && modelId
              ? `${providerLabels[active]} · ${modelId}`
              : "Configure a provider in Settings"
          }
        >
          {active && modelId ? (
            <>
              <span className="sb-model-dot" />
              <span className="sb-model-name">{modelId}</span>
            </>
          ) : (
            <span className="sb-model-warn">Not configured</span>
          )}
        </div>
        <span className="sb-sep" />
        <div className="sb-ctx" title={`Context: ${fmt(used)} / ${ctx ? fmt(ctx) : "∞"}`}>
          <CtxRing pct={ctxPct} warn={warn} unknown={!ctx} />
          <span className="sb-val">{ctx ? `${ctxPct}%` : "—"}</span>
          <span className="sb-label">ctx</span>
        </div>
      </div>
      <div className="sb-right">
        <span className="sb-group">
          <span className="sb-val">{fmt(input)}</span>
          <span className="sb-label">in</span>
        </span>
        <span className="sb-sep" />
        <span className="sb-group">
          <span className="sb-val">{fmt(output)}</span>
          <span className="sb-label">out</span>
        </span>
        <span className="sb-sep" />
        <span className="sb-group">
          <span className="sb-val">${cost.toFixed(4)}</span>
        </span>
      </div>
    </div>
  );
}

function CtxRing({ pct, warn, unknown }: { pct: number; warn: boolean; unknown: boolean }) {
  const r = 6;
  const c = 2 * Math.PI * r;
  const dash = unknown ? 0 : (c * pct) / 100;
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" className="ctx-ring">
      <circle cx="8" cy="8" r={r} stroke="var(--border-strong)" strokeWidth="1.8" fill="none" />
      {!unknown ? (
        <circle
          cx="8"
          cy="8"
          r={r}
          stroke={warn ? "var(--warn)" : "var(--primary-strong)"}
          strokeWidth="1.8"
          fill="none"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
          transform="rotate(-90 8 8)"
        />
      ) : null}
    </svg>
  );
}

function fmt(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return (n / 1000).toFixed(1) + "k";
  return (n / 1_000_000).toFixed(2) + "M";
}
