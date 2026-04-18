import { useStore } from "@/lib/store";

export default function PlanFirstToggle() {
  const settings = useStore((s) => s.settings);
  const saveSettings = useStore((s) => s.saveSettings);

  const on = settings.planFirst;
  const toggle = () => saveSettings({ ...settings, planFirst: !on });

  return (
    <button
      className={`pill-toggle ${on ? "on" : ""}`}
      onClick={toggle}
      title={
        on
          ? "Proposes a short plan and waits for your approval before running tools"
          : "Runs tools immediately without a plan step"
      }
    >
      <span className="pill-icon">{on ? "📋" : "➤"}</span>
      <span>{on ? "Plan first" : "No plan"}</span>
    </button>
  );
}
