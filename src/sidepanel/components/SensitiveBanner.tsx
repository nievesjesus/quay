import { useEffect, useState } from "react";
import { useActiveSession } from "@/lib/store";
import { detectSensitive } from "@/lib/sensitive";

export default function SensitiveBanner() {
  const session = useActiveSession();
  const [state, setState] = useState<{ label?: string; url?: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      if (!session) {
        if (!cancelled) setState(null);
        return;
      }
      const res = await detectSensitive(session);
      if (!cancelled) setState(res?.sensitive ? res : null);
    };
    refresh();
    const onActivated = () => refresh();
    const onUpdated = (_id: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (changeInfo.url || changeInfo.status === "complete") refresh();
    };
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    return () => {
      cancelled = true;
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [session?.id]);

  if (!state) return null;
  const host = safeHost(state.url);
  return (
    <div className="sensitive-banner" role="status">
      <span className="sb-icon">⚠</span>
      <span className="sb-text">
        <strong>Sensitive site</strong>
        {state.label ? ` · ${state.label}` : ""}
        {host ? ` · ${host}` : ""} — every action will be confirmed.
      </span>
    </div>
  );
}

function safeHost(url?: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
