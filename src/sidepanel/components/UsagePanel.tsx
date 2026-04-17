import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { providerLabels } from "@/lib/providers";
import { clearUsage } from "@/lib/usage/tracker";
import type { UsageRecord } from "@/types";

type Tab = "models" | "sessions" | "time";

export default function UsagePanel() {
  const usage = useStore((s) => s.usage);
  const sessions = useStore((s) => s.sessions);
  const [tab, setTab] = useState<Tab>("models");

  const totals = useMemo(() => {
    let input = 0, output = 0, cost = 0;
    for (const r of usage) {
      input += r.inputTokens;
      output += r.outputTokens;
      cost += r.costUsd;
    }
    return { input, output, cost, count: usage.length };
  }, [usage]);

  return (
    <section className="usage-panel">
      <h3>Usage overview</h3>

      <div className="usage-totals">
        <div className="usage-big">
          <span className="usage-label">Tokens in</span>
          <span className="usage-big-value">{fmt(totals.input)}</span>
        </div>
        <div className="usage-big">
          <span className="usage-label">Tokens out</span>
          <span className="usage-big-value">{fmt(totals.output)}</span>
        </div>
        <div className="usage-big">
          <span className="usage-label">Cost</span>
          <span className="usage-big-value">${totals.cost.toFixed(4)}</span>
        </div>
        <div className="usage-big">
          <span className="usage-label">Requests</span>
          <span className="usage-big-value">{totals.count}</span>
        </div>
      </div>

      <div className="usage-tabs">
        <button className={tab === "models" ? "on" : ""} onClick={() => setTab("models")}>
          By model
        </button>
        <button className={tab === "sessions" ? "on" : ""} onClick={() => setTab("sessions")}>
          By session
        </button>
        <button className={tab === "time" ? "on" : ""} onClick={() => setTab("time")}>
          Over time
        </button>
      </div>

      {tab === "models" ? <ByModel usage={usage} /> : null}
      {tab === "sessions" ? <BySession usage={usage} sessions={sessions} /> : null}
      {tab === "time" ? <OverTime usage={usage} /> : null}

      <div className="row" style={{ marginTop: 10 }}>
        <button
          className="btn-ghost"
          onClick={() => {
            if (confirm("Clear all usage records?")) clearUsage();
          }}
        >
          Reset counters
        </button>
      </div>
    </section>
  );
}

/* ----------- By model ----------- */

function ByModel({ usage }: { usage: UsageRecord[] }) {
  const rows = useMemo(() => {
    const map = new Map<string, { provider: string; model: string; inputTokens: number; outputTokens: number; costUsd: number; count: number }>();
    for (const r of usage) {
      const key = `${r.provider}::${r.model}`;
      const cur = map.get(key) ?? {
        provider: r.provider,
        model: r.model,
        inputTokens: 0,
        outputTokens: 0,
        costUsd: 0,
        count: 0,
      };
      cur.inputTokens += r.inputTokens;
      cur.outputTokens += r.outputTokens;
      cur.costUsd += r.costUsd;
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens),
    );
  }, [usage]);

  const maxTotal = Math.max(1, ...rows.map((r) => r.inputTokens + r.outputTokens));

  if (!rows.length) return <p className="hint pad">No usage yet.</p>;

  return (
    <ul className="breakdown-list">
      {rows.map((r) => {
        const inPct = (r.inputTokens / maxTotal) * 100;
        const outPct = (r.outputTokens / maxTotal) * 100;
        return (
          <li key={`${r.provider}::${r.model}`}>
            <div className="bd-row">
              <div className="bd-left">
                <div className="bd-title" title={`${r.provider} · ${r.model}`}>
                  {r.model}
                </div>
                <div className="bd-sub">
                  {providerLabels[r.provider as keyof typeof providerLabels] ?? r.provider} · {r.count} req
                </div>
              </div>
              <div className="bd-right">
                <div className="bd-nums">
                  <span>{fmt(r.inputTokens)} in</span>
                  <span>{fmt(r.outputTokens)} out</span>
                  <span>${r.costUsd.toFixed(4)}</span>
                </div>
              </div>
            </div>
            <div className="bd-bar-wrap">
              <div className="bd-bar bd-bar-in" style={{ width: `${inPct}%` }} />
              <div className="bd-bar bd-bar-out" style={{ width: `${outPct}%` }} />
            </div>
            <div className="bd-legend">
              <span><i className="dot dot-in" /> input</span>
              <span><i className="dot dot-out" /> output</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ----------- By session ----------- */

function BySession({
  usage,
  sessions,
}: {
  usage: UsageRecord[];
  sessions: Record<string, { id: string; title: string }>;
}) {
  const rows = useMemo(() => {
    const map = new Map<string, { sessionId: string | null; inputTokens: number; outputTokens: number; costUsd: number; count: number }>();
    for (const r of usage) {
      const key = r.sessionId ?? "__none__";
      const cur = map.get(key) ?? {
        sessionId: r.sessionId,
        inputTokens: 0,
        outputTokens: 0,
        costUsd: 0,
        count: 0,
      };
      cur.inputTokens += r.inputTokens;
      cur.outputTokens += r.outputTokens;
      cur.costUsd += r.costUsd;
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens),
    );
  }, [usage]);

  const maxTotal = Math.max(1, ...rows.map((r) => r.inputTokens + r.outputTokens));

  if (!rows.length) return <p className="hint pad">No usage yet.</p>;

  return (
    <ul className="breakdown-list">
      {rows.map((r) => {
        const title = r.sessionId
          ? sessions[r.sessionId]?.title ?? `(closed session)`
          : "No session (legacy)";
        const pct = ((r.inputTokens + r.outputTokens) / maxTotal) * 100;
        return (
          <li key={r.sessionId ?? "__none__"}>
            <div className="bd-row">
              <div className="bd-left">
                <div className="bd-title">{title}</div>
                <div className="bd-sub">{r.count} req</div>
              </div>
              <div className="bd-right">
                <div className="bd-nums">
                  <span>{fmt(r.inputTokens + r.outputTokens)} tok</span>
                  <span>${r.costUsd.toFixed(4)}</span>
                </div>
              </div>
            </div>
            <div className="bd-bar-wrap">
              <div className="bd-bar bd-bar-total" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ----------- Over time (last 14 days sparkline) ----------- */

function OverTime({ usage }: { usage: UsageRecord[] }) {
  const { buckets, labels } = useMemo(() => {
    const DAYS = 14;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1));
    const labels: string[] = [];
    const buckets: Array<{ input: number; output: number; cost: number }> = [];
    for (let i = 0; i < DAYS; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      labels.push(`${d.getMonth() + 1}/${d.getDate()}`);
      buckets.push({ input: 0, output: 0, cost: 0 });
    }
    for (const r of usage) {
      const d = new Date(r.at);
      const dayOnly = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const idx = Math.round((dayOnly.getTime() - start.getTime()) / (86400 * 1000));
      if (idx >= 0 && idx < DAYS) {
        buckets[idx].input += r.inputTokens;
        buckets[idx].output += r.outputTokens;
        buckets[idx].cost += r.costUsd;
      }
    }
    return { buckets, labels };
  }, [usage]);

  const max = Math.max(1, ...buckets.map((b) => b.input + b.output));
  const W = 280;
  const H = 80;
  const pad = 4;
  const barW = (W - pad * 2) / buckets.length;

  return (
    <div className="time-chart">
      <svg viewBox={`0 0 ${W} ${H + 18}`} preserveAspectRatio="none" width="100%" height="120">
        <g>
          {buckets.map((b, i) => {
            const total = b.input + b.output;
            const h = (total / max) * H;
            const inH = (b.input / max) * H;
            const x = pad + i * barW;
            const innerW = Math.max(1, barW - 2);
            return (
              <g key={i}>
                <rect
                  x={x}
                  y={H - h}
                  width={innerW}
                  height={h}
                  fill="var(--primary-strong)"
                  opacity={0.9}
                />
                <rect
                  x={x}
                  y={H - inH}
                  width={innerW}
                  height={inH}
                  fill="var(--text)"
                  opacity={0.25}
                />
                {i % 2 === 0 ? (
                  <text
                    x={x + innerW / 2}
                    y={H + 12}
                    fontSize={8}
                    fill="var(--subtle)"
                    textAnchor="middle"
                  >
                    {labels[i]}
                  </text>
                ) : null}
                <title>
                  {labels[i]}: {fmt(b.input)} in / {fmt(b.output)} out / ${b.cost.toFixed(4)}
                </title>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="bd-legend">
        <span><i className="dot dot-in" /> input (darker)</span>
        <span><i className="dot dot-out" /> output</span>
      </div>
    </div>
  );
}

function fmt(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return (n / 1000).toFixed(1) + "k";
  return (n / 1_000_000).toFixed(2) + "M";
}
