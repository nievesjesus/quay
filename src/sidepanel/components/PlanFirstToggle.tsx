import { useStore } from "@/lib/store";
import { IconClipboardList, IconChevronsRight } from "./Icons";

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
          ? "Quay drafts a short plan and waits for your approval before running any tool."
          : "Quay jumps straight to action without outlining a plan first."
      }
    >
      <span className="pill-icon">
        {on ? <IconClipboardList /> : <IconChevronsRight />}
      </span>
      <span>{on ? "Plan first" : "Skip plan"}</span>
    </button>
  );
}
