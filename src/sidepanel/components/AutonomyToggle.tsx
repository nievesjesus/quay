import { useStore } from "@/lib/store";

export default function AutonomyToggle() {
  const settings = useStore((s) => s.settings);
  const saveSettings = useStore((s) => s.saveSettings);

  const ask = settings.requireConfirmation;
  const toggle = () => saveSettings({ ...settings, requireConfirmation: !ask });

  return (
    <button
      className={`pill-toggle ${ask ? "on" : ""}`}
      onClick={toggle}
      title={ask ? "Asks before writing actions" : "Runs actions without asking"}
    >
      <span className="pill-icon">{ask ? "✋" : "⚡"}</span>
      <span>{ask ? "Ask before acting" : "Acting freely"}</span>
    </button>
  );
}
