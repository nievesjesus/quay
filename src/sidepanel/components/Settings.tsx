import { useEffect, useMemo, useState } from "react";
import { useStore, useActiveSession, useActiveMemory } from "@/lib/store";
import { providerLabels, LOCAL_PROVIDERS, OLLAMA_DEFAULT_BASE } from "@/lib/providers";
import { listModels } from "@/sidepanel/agent";
import type { ProviderId, WebSearchMode } from "@/types";
import { resolveWebSearchSource } from "@/lib/tools/search";
import { deleteMemory } from "@/lib/context/memory";
import UsagePanel from "./UsagePanel";

const PROVIDER_IDS: ProviderId[] = ["openai", "anthropic", "gemini", "openrouter", "ollama"];

function defaultKeyFor(id: ProviderId): string {
  return id === "ollama" ? OLLAMA_DEFAULT_BASE : "";
}

export default function Settings() {
  const settings = useStore((s) => s.settings);
  const models = useStore((s) => s.models);
  const saveSettings = useStore((s) => s.saveSettings);
  const setModels = useStore((s) => s.setModels);
  const refreshMemory = useStore((s) => s.refreshMemory);
  const activeSession = useActiveSession();
  const memory = useActiveMemory();

  const [selected, setSelected] = useState<ProviderId>(
    settings.activeProvider ?? "openai",
  );
  const [drafts, setDrafts] = useState<
    Partial<Record<ProviderId, { apiKey?: string; model?: string }>>
  >({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modelOpen, setModelOpen] = useState(false);
  const [modelQuery, setModelQuery] = useState("");

  const keyInput =
    drafts[selected]?.apiKey ??
    settings.providers[selected]?.apiKey ??
    defaultKeyFor(selected);
  const modelInput =
    drafts[selected]?.model ?? settings.providers[selected]?.model ?? "";
  const setKeyInput = (v: string) =>
    setDrafts((d) => ({ ...d, [selected]: { ...d[selected], apiKey: v } }));
  const setModelInput = (v: string) =>
    setDrafts((d) => ({ ...d, [selected]: { ...d[selected], model: v } }));

  useEffect(() => {
    setError(null);
  }, [selected]);

  useEffect(() => {
    if (activeSession) refreshMemory(activeSession.id);
  }, [activeSession, refreshMemory]);

  const providerList = models[selected] ?? [];
  const isLocal = LOCAL_PROVIDERS.includes(selected);
  const fetchReady = isLocal ? true : !!keyInput;

  const selectedModel = providerList.find((m) => m.id === modelInput);
  const isFreeLocal = isLocal && !!modelInput;
  const hasPricing =
    isFreeLocal ||
    (selectedModel != null &&
      (typeof selectedModel.inputCostPer1M === "number" ||
        typeof selectedModel.outputCostPer1M === "number"));
  const inCost = selectedModel?.inputCostPer1M ?? 0;
  const outCost = selectedModel?.outputCostPer1M ?? 0;
  const fmtCost = (v: number) =>
    v === 0 ? "0" : v < 0.01 ? v.toFixed(4) : v < 1 ? v.toFixed(3) : v.toFixed(2);
  const filteredModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase();
    if (!q) return providerList;
    return providerList.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        (m.name ?? "").toLowerCase().includes(q),
    );
  }, [providerList, modelQuery]);
  const modelLabel = selectedModel
    ? `${selectedModel.name || selectedModel.id}${
        selectedModel.contextWindow
          ? ` (${selectedModel.contextWindow.toLocaleString()} ctx)`
          : ""
      }`
    : modelInput;

  const onFetchModels = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listModels(selected, keyInput || defaultKeyFor(selected));
      await setModels(selected, list);
      if (!modelInput && list[0]) setModelInput(list[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const onSave = async () => {
    if (!modelInput) {
      setError("Model is required.");
      return;
    }
    if (!isLocal && !keyInput) {
      setError("API key is required for this provider.");
      return;
    }
    const next = { ...settings };
    next.providers = {
      ...next.providers,
      [selected]: {
        id: selected,
        apiKey: keyInput || defaultKeyFor(selected),
        model: modelInput,
      },
    };
    next.activeProvider = selected;
    await saveSettings(next);
    setDrafts((d) => ({ ...d, [selected]: undefined }));
    setError(null);
  };

  const setOpt = async <K extends keyof typeof settings>(key: K, val: (typeof settings)[K]) => {
    await saveSettings({ ...settings, [key]: val });
  };

  const ws = settings.webSearch;
  const setWs = async (patch: Partial<typeof ws>) => {
    await saveSettings({ ...settings, webSearch: { ...ws, ...patch } });
  };
  const wsResolved = resolveWebSearchSource(ws, settings.activeProvider);
  const wsDescription =
    wsResolved.kind === "none"
      ? `Off — ${wsResolved.reason}`
      : wsResolved.kind === "native-anthropic"
        ? "Anthropic will run web searches natively for this turn."
        : wsResolved.kind === "native-gemini"
          ? "Gemini will ground answers with Google Search natively."
          : wsResolved.kind === "ollama"
            ? "Ollama Cloud (ollama.com/api/web_search) will serve queries."
            : "Tavily will serve queries.";

  return (
    <div className="settings">
      <section>
        <h3>Provider</h3>
        <div className="row">
          <label>Provider</label>
          <select value={selected} onChange={(e) => setSelected(e.target.value as ProviderId)}>
            {PROVIDER_IDS.map((p) => (
              <option key={p} value={p}>
                {providerLabels[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <label>{isLocal ? "Base URL" : "API key"}</label>
          <input
            type={isLocal ? "text" : "password"}
            placeholder={isLocal ? OLLAMA_DEFAULT_BASE : "Paste API key"}
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
          />
          <button
            className="btn-ghost"
            disabled={!fetchReady || loading}
            onClick={onFetchModels}
          >
            {loading ? "Loading…" : "Fetch"}
          </button>
        </div>
        <div className="row">
          <label>Model</label>
          <div className="combo">
            <input
              type="text"
              className="combo-input"
              placeholder={
                providerList.length
                  ? `Search ${providerList.length} models…`
                  : isLocal
                  ? "Make sure Ollama is running, then fetch"
                  : "Fetch models first"
              }
              disabled={!providerList.length}
              value={modelOpen ? modelQuery : modelLabel}
              onFocus={() => {
                setModelQuery("");
                setModelOpen(true);
              }}
              onClick={() => {
                if (!modelOpen) {
                  setModelQuery("");
                  setModelOpen(true);
                }
              }}
              onChange={(e) => {
                setModelQuery(e.target.value);
                setModelOpen(true);
              }}
              onBlur={() => window.setTimeout(() => setModelOpen(false), 120)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setModelOpen(false);
                  (e.target as HTMLInputElement).blur();
                }
              }}
            />
            {modelOpen && providerList.length ? (
              <ul className="combo-list">
                {filteredModels.length === 0 ? (
                  <li className="combo-empty">No matches</li>
                ) : (
                  filteredModels.slice(0, 80).map((m) => (
                    <li
                      key={m.id}
                      className={m.id === modelInput ? "on" : ""}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setModelInput(m.id);
                        setModelOpen(false);
                        setModelQuery("");
                      }}
                    >
                      <span className="combo-name">{m.name || m.id}</span>
                      {m.contextWindow ? (
                        <span className="combo-ctx">
                          {m.contextWindow.toLocaleString()} ctx
                        </span>
                      ) : null}
                    </li>
                  ))
                )}
                {filteredModels.length > 80 ? (
                  <li className="combo-more">
                    +{filteredModels.length - 80} more — refine your search
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>
          {settings.activeProvider === selected &&
          settings.providers[selected]?.model === modelInput &&
          modelInput ? (
            <span className="badge badge-active">active</span>
          ) : null}
        </div>
        {hasPricing ? (
          <div className="price-card">
            <div className="price-main">
              <span className="price-value">
                {isFreeLocal || inCost === 0 ? "Free" : `$${fmtCost(inCost)}`}
              </span>
              <span className="price-unit">
                {isFreeLocal ? "runs locally" : "per 1M input tokens"}
              </span>
            </div>
            {isFreeLocal ? null : (
              <div className="price-break">
                <span>
                  <em>output</em> ${fmtCost(outCost)} / 1M
                </span>
              </div>
            )}
          </div>
        ) : null}
        <div className="row">
          <button
            className="btn-primary"
            onClick={onSave}
            disabled={!modelInput || (!isLocal && !keyInput)}
          >
            Save & set active
          </button>
        </div>
        {error ? <div className="error">{error}</div> : null}
      </section>

      <section>
        <h3>Autonomy</h3>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.autonomous}
            onChange={(e) => setOpt("autonomous", e.target.checked)}
          />
          Allow the model to use tools (read page, click, type, open tabs…)
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.requireConfirmation}
            onChange={(e) => setOpt("requireConfirmation", e.target.checked)}
          />
          Require confirmation before writing actions
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.showCursor !== false}
            onChange={(e) => setOpt("showCursor", e.target.checked)}
          />
          Show on-screen cursor (visualize what Quay clicks and types)
        </label>
        <div className="row">
          <label>Cursor speed</label>
          <select
            value={settings.cursorSpeed ?? "subtle"}
            disabled={settings.showCursor === false}
            onChange={(e) =>
              setOpt("cursorSpeed", e.target.value as "subtle" | "cinematic")
            }
          >
            <option value="subtle">Subtle (fast)</option>
            <option value="cinematic">Cinematic (slow)</option>
          </select>
        </div>
        <div className="row">
          <label>Max autonomous steps</label>
          <input
            type="number"
            min={1}
            max={20}
            value={settings.maxAutonomousSteps}
            onChange={(e) => setOpt("maxAutonomousSteps", Number(e.target.value) || 1)}
          />
        </div>
        <div className="row">
          <label>Auto-compact threshold</label>
          <input
            type="range"
            min={0.3}
            max={0.95}
            step={0.05}
            value={settings.autoCompactThreshold}
            onChange={(e) => setOpt("autoCompactThreshold", Number(e.target.value))}
          />
          <span className="hint">{Math.round(settings.autoCompactThreshold * 100)}%</span>
        </div>
      </section>

      <section>
        <h3>Web search</h3>
        <div className="row">
          <label>Mode</label>
          <select
            value={ws.mode}
            onChange={(e) => setWs({ mode: e.target.value as WebSearchMode })}
          >
            <option value="off">Off</option>
            <option value="auto">Auto (native when available)</option>
            <option value="tavily">Always Tavily (override)</option>
          </select>
        </div>
        <p className="hint">{wsDescription}</p>
        {ws.mode !== "off" ? (
          <>
            <div className="row">
              <label>Tavily API key</label>
              <input
                type="password"
                placeholder="tvly-…"
                value={ws.tavilyApiKey}
                onChange={(e) => setWs({ tavilyApiKey: e.target.value })}
              />
            </div>
            {ws.mode === "auto" ? (
              <div className="row">
                <label>Ollama Cloud key</label>
                <input
                  type="password"
                  placeholder="Needed only when your active provider is Ollama"
                  value={ws.ollamaApiKey}
                  onChange={(e) => setWs({ ollamaApiKey: e.target.value })}
                />
              </div>
            ) : null}
            <div className="row">
              <label>Max results</label>
              <input
                type="number"
                min={1}
                max={10}
                value={ws.maxResults}
                onChange={(e) =>
                  setWs({
                    maxResults: Math.min(
                      10,
                      Math.max(1, Number(e.target.value) || 5),
                    ),
                  })
                }
              />
            </div>
          </>
        ) : null}
      </section>

      <section>
        <h3>Auto-approved tools</h3>
        {settings.toolWhitelist.length === 0 ? (
          <p className="hint">
            No tools auto-approved. When Quay asks to run a writing action, check
            <em> “Always allow …”</em> to add it here.
          </p>
        ) : (
          <ul className="mem-list">
            {settings.toolWhitelist.map((name) => (
              <li key={name}>
                <div>
                  <code>{name}</code>
                </div>
                <button
                  className="btn-ghost tiny"
                  onClick={() =>
                    saveSettings({
                      ...settings,
                      toolWhitelist: settings.toolWhitelist.filter((n) => n !== name),
                    })
                  }
                >
                  remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>
          Shared memory{" "}
          {activeSession ? (
            <span className="hint">(session: {activeSession.title})</span>
          ) : null}
        </h3>
        {!activeSession ? (
          <p className="hint">Start a session to view its memory.</p>
        ) : memory.length === 0 ? (
          <p className="hint">Empty. The model saves facts here with the remember tool.</p>
        ) : (
          <ul className="mem-list">
            {memory.map((e) => (
              <li key={e.key}>
                <div>
                  <strong>{e.key}</strong>: {e.value}
                </div>
                <button
                  className="btn-ghost tiny"
                  onClick={async () => {
                    await deleteMemory(activeSession.id, e.key);
                    await refreshMemory(activeSession.id);
                  }}
                >
                  delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <UsagePanel />
    </div>
  );
}
