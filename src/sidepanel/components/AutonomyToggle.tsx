import { useStore } from "@/lib/store";
import { IconShieldCheck, IconZap } from "./Icons";

export default function AutonomyToggle() {
  const settings = useStore((s) => s.settings);
  const saveSettings = useStore((s) => s.saveSettings);

  const ask = settings.requireConfirmation;
  const toggle = () => saveSettings({ ...settings, requireConfirmation: !ask });

  return (
    <button
      className={`pill-toggle ${ask ? "on" : ""}`}
      onClick={toggle}
      title={
        ask
          ? "Quay asks for approval before clicking, typing, or any other action that changes the page."
          : "Quay runs actions on its own without stopping to ask. Faster, but riskier on unfamiliar sites."
      }
    >
      <span className="pill-icon">
        {ask ? <IconShieldCheck /> : <IconZap />}
      </span>
      <span>{ask ? "Ask first" : "Auto-run"}</span>
    </button>
  );
}
