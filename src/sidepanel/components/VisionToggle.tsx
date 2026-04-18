import { useStore } from "@/lib/store";
import { IconEye, IconEyeOff } from "./Icons";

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
    ? "The active model cannot read images. Switch to a vision-capable model in Settings to enable this."
    : on
      ? "Screenshots are sent to the model as real images so it can see the page. Adds roughly 1k–2k tokens per screenshot."
      : "Token-saving mode. Screenshots are captured but not shown to the model. Turn on to let the model actually see the page.";

  return (
    <button
      className={`pill-toggle ${on ? "on" : ""}`}
      onClick={toggle}
      disabled={disabled}
      aria-disabled={disabled}
      title={title}
    >
      <span className="pill-icon">{on ? <IconEye /> : <IconEyeOff />}</span>
      <span>{on ? "See pages" : "Text only"}</span>
    </button>
  );
}
