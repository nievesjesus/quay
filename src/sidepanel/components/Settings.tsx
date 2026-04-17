import { useEffect, useState } from "react";
import { useStore, useActiveSession, useActiveMemory } from "@/lib/store";
import { providerLabels, LOCAL_PROVIDERS, OLLAMA_DEFAULT_BASE } from "@/lib/providers";
import { listModels } from "@/sidepanel/agent";
import type { ProviderId } from "@/types";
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
  const [keyInput, setKeyInput] = useState("");
  const [modelInput, setModelInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cfg = settings.providers[selected];
    setKeyInput(cfg?.apiKey ?? defaultKeyFor(selected));
    setModelInput(cfg?.model ?? "");
    setError(null);
  }, [selected, settings.providers]);

  useEffect(() => {
    if (activeSession) refreshMemory(activeSession.id);
  }, [activeSession, refreshMemory]);

  const providerList = models[selected] ?? [];
  const isLocal = LOCAL_PROVIDERS.includes(selected);
  const fetchReady = isLocal ? true : !!keyInput;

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
    setError(null);
  };

  const setOpt = async <K extends keyof typeof settings>(key: K, val: (typeof settings)[K]) => {
    await saveSettings({ ...settings, [key]: val });
  };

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
        </div>
        <div className="row">
          <button className="btn-ghost" disabled={!fetchReady || loading} onClick={onFetchModels}>
            {loading ? "Loading…" : "Fetch models"}
          </button>
          <span className="hint">
            {providerList.length
              ? `${providerList.length} models available`
              : isLocal
              ? "Make sure Ollama is running locally"
              : "Fetch to populate"}
          </span>
        </div>
        <div className="row">
          <label>Model</label>
          <select
            value={modelInput}
            onChange={(e) => setModelInput(e.target.value)}
            disabled={!providerList.length}
          >
            {!providerList.length ? <option value="">—</option> : null}
            {providerList.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name || m.id}
                {m.contextWindow ? `  (${m.contextWindow.toLocaleString()} ctx)` : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <button
            className="btn-primary"
            onClick={onSave}
            disabled={!modelInput || (!isLocal && !keyInput)}
          >
            Save & set active
          </button>
          {settings.activeProvider === selected ? (
            <span className="badge">active</span>
          ) : null}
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
            checked={settings.planFirst}
            onChange={(e) => setOpt("planFirst", e.target.checked)}
          />
          Show plan for approval before running (plan-first)
        </label>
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
