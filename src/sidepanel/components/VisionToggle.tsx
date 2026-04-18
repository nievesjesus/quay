import { useStore } from "@/lib/store";

export default function VisionToggle() {
  const settings = useStore((s) => s.settings);
  const models = useStore((s) => s.models);
  const saveSettings = useStore((s) => s.saveSettings);

  const activeId = settings.activeProvider;
  const activeCfg = activeId ? settings.providers[activeId] : null;
  const modelInfo = activeId
    ? models[activeId]?.find((m) => m.id === activeCfg?.model)
    : null;
  const supportsVision = modelInfo?.supportsVision === true;

  const on = settings.visionMode && supportsVision;
  const disabled = !supportsVision;

  const toggle = () => {
    if (disabled) return;
    saveSettings({ ...settings, visionMode: !settings.visionMode });
  };

  const title = disabled
    ? "Vision mode unavailable: the active model does not support image input. Pick a vision-capable model in Settings."
    : on
      ? "Vision mode ON — screenshots are attached to the model as images. Each screenshot adds roughly 1k–2k tokens per turn. Only available on vision-capable models."
      : "Vision mode OFF — screenshots are captured but not sent to the model (token-saving). Turn on to let the model see the page visually.";

  return (
    <button
      className={`pill-toggle ${on ? "on" : ""}`}
      onClick={toggle}
      disabled={disabled}
      aria-disabled={disabled}
      title={title}
    >
      <span className="pill-icon">{on ? "👁" : "⊘"}</span>
      <span>{on ? "Vision" : "No vision"}</span>
    </button>
  );
}
