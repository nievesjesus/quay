import { useMemo, useState } from "react";
import { useStore, useActiveSession } from "@/lib/store";
import {
  closeSession,
  createSessionFromActiveTab,
  renameSession,
} from "@/sidepanel/agent";

interface Props {
  tab: "chat" | "settings";
  onTab: (t: "chat" | "settings") => void;
}

export default function Header({ tab, onTab }: Props) {
  const sessions = useStore((s) => s.sessions);
  const activeSession = useActiveSession();
  const setActiveSession = useStore((s) => s.setActiveSession);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [renameText, setRenameText] = useState("");

  const sessionList = useMemo(
    () =>
      Object.values(sessions).sort((a, b) => b.lastActiveAt - a.lastActiveAt),
    [sessions],
  );

  const onNewSession = async () => {
    setBusy(true);
    try {
      const s = await createSessionFromActiveTab();
      await setActiveSession(s.id);
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const onPick = async (id: string) => {
    await setActiveSession(id);
    const s = sessions[id];
    if (s?.rootTabId) chrome.tabs.update(s.rootTabId, { active: true });
    setOpen(false);
  };

  const onClose = async (id: string) => {
    await closeSession(id);
    if (activeSession?.id === id) await setActiveSession(null);
  };

  const onRename = async () => {
    if (!activeSession || !renameText.trim()) return;
    await renameSession(activeSession.id, renameText.trim());
    setRenameText("");
  };

  return (
    <header className="header">
      <div className="brand">
        <span className="brand-dot" />
        <span>Quay</span>
      </div>

      <div className="header-center">
        <button
          className="session-btn"
          onClick={() => setOpen((v) => !v)}
          title="Switch session"
        >
          <span className="session-name">
            {activeSession ? activeSession.title : "No session"}
          </span>
          <span className="session-chevron">▾</span>
        </button>
        <button
          className="icon-btn"
          onClick={onNewSession}
          disabled={busy}
          title="New session on this tab"
          aria-label="New session on this tab"
        >
          <span className="icon-btn-glyph">{busy ? "…" : "+"}</span>
        </button>
      </div>

      <nav className="tabs">
        <button className={tab === "chat" ? "tab on" : "tab"} onClick={() => onTab("chat")}>
          Chat
        </button>
        <button className={tab === "settings" ? "tab on" : "tab"} onClick={() => onTab("settings")}>
          Settings
        </button>
        {activeSession ? (
          <button
            className="icon-btn icon-btn-danger"
            onClick={() => onClose(activeSession.id)}
            title="Close current session"
            aria-label="Close current session"
          >
            <span className="icon-btn-glyph">✕</span>
          </button>
        ) : null}
      </nav>

      {open ? (
        <div className="session-menu">
          <div className="session-menu-head">
            <span>Sessions</span>
            <button className="btn-primary tiny" onClick={onNewSession} disabled={busy}>
              {busy ? "…" : "+ New here"}
            </button>
          </div>
          {sessionList.length === 0 ? (
            <p className="hint pad">
              No sessions yet. Click <strong>+ New here</strong> to start one with the current tab.
            </p>
          ) : (
            <ul className="session-list">
              {sessionList.map((s) => (
                <li
                  key={s.id}
                  className={s.id === activeSession?.id ? "on" : ""}
                  onClick={() => onPick(s.id)}
                >
                  <div className="session-row">
                    <span className="session-dot" />
                    <span className="session-title">{s.title}</span>
                  </div>
                  <button
                    className="btn-ghost tiny"
                    title="Close session (ungroups tabs)"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose(s.id);
                    }}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          {activeSession ? (
            <div className="session-rename">
              <input
                type="text"
                placeholder={`Rename "${activeSession.title}"…`}
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onRename();
                }}
              />
              <button className="btn-ghost tiny" onClick={onRename} disabled={!renameText.trim()}>
                rename
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
