import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import {
  createSessionFromActiveTab,
  resolveActiveSession,
} from "@/sidepanel/agent";
import Chat from "./components/Chat";
import Settings from "./components/Settings";
import Header from "./components/Header";
import type { Session } from "@/types";

const PENDING_SEED_KEY = "quay.pendingSeed";

interface PendingSeed {
  text: string;
  tabId?: number;
  at: number;
}

export default function App() {
  const hydrate = useStore((s) => s.hydrate);
  const setActiveSession = useStore((s) => s.setActiveSession);
  const settings = useStore((s) => s.settings);
  const [tab, setTab] = useState<"chat" | "settings">("chat");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      await hydrate();
      const s = await resolveActiveSession();
      if (s) await setActiveSession(s.id);
      setHydrated(true);
    })();
  }, [hydrate, setActiveSession]);

  useEffect(() => {
    let mounted = true;

    const applySeed = async (text: string) => {
      if (!mounted || !text) return;
      let activeId = useStore.getState().activeSessionId;
      if (!activeId) {
        try {
          const s = await createSessionFromActiveTab();
          await setActiveSession(s.id);
          activeId = s.id;
        } catch (err) {
          console.warn("Auto-start session for seed failed:", err);
          // Fall through: still queue the seed so it's ready after manual start.
        }
      }
      useStore.getState().setPendingInput(text);
      setTab("chat");
    };

    const onChanged = (
      changes: { [k: string]: chrome.storage.StorageChange },
      area: string,
    ) => {
      if (area !== "session") return;
      const change = changes[PENDING_SEED_KEY];
      const seed = change?.newValue as PendingSeed | undefined;
      if (seed?.text) {
        chrome.storage.session.remove(PENDING_SEED_KEY).catch(() => {});
        void applySeed(seed.text);
      }
    };
    chrome.storage.onChanged.addListener(onChanged);

    void (async () => {
      const got = await chrome.storage.session.get(PENDING_SEED_KEY);
      const seed = got[PENDING_SEED_KEY] as PendingSeed | undefined;
      if (seed?.text) {
        await chrome.storage.session.remove(PENDING_SEED_KEY).catch(() => {});
        void applySeed(seed.text);
      }
    })();

    return () => {
      mounted = false;
      chrome.storage.onChanged.removeListener(onChanged);
    };
  }, [setActiveSession]);

  useEffect(() => {
    const maybeSwitch = async () => {
      const s = await resolveActiveSession();
      const current = useStore.getState().activeSessionId;
      if (s && s.id !== current) {
        await setActiveSession(s.id);
      }
      // If s is null, keep the current session visible.
      // Tabs opened by the agent briefly live outside any group before being
      // attached; dropping to null here would wipe the UI mid-run.
    };
    chrome.tabs.onActivated.addListener(maybeSwitch);
    chrome.windows.onFocusChanged.addListener(maybeSwitch);

    const onMsg = (msg: unknown) => {
      if (!msg || typeof msg !== "object") return;
      const m = msg as { type?: string; session?: Session | null };
      if (m.type === "BG_ACTIVE_SESSION_CHANGED" && m.session) {
        const current = useStore.getState().activeSessionId;
        if (m.session.id !== current) setActiveSession(m.session.id);
      }
    };
    chrome.runtime.onMessage.addListener(onMsg);

    return () => {
      chrome.tabs.onActivated.removeListener(maybeSwitch);
      chrome.windows.onFocusChanged.removeListener(maybeSwitch);
      chrome.runtime.onMessage.removeListener(onMsg);
    };
  }, [setActiveSession]);

  const activeProviderMissing =
    !settings.activeProvider ||
    !settings.providers[settings.activeProvider]?.model;

  useEffect(() => {
    if (hydrated && activeProviderMissing) setTab("settings");
  }, [hydrated, activeProviderMissing]);

  return (
    <div className="app">
      <Header tab={tab} onTab={setTab} />
      <main className="main">{tab === "chat" ? <Chat /> : <Settings />}</main>
    </div>
  );
}
