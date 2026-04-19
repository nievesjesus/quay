import type { Session } from "@/types";
import { installInterceptor } from "@/lib/tools/interceptor";

const SESSIONS_KEY = "quay.sessions";

function uuid(): string {
  return crypto.randomUUID();
}

const SIDE_PANEL_PATH = "src/sidepanel/index.html";

// Tabs that are in the middle of a createSessionFromTab() call. The
// chrome.tabs.group() call fires tabs.onUpdated synchronously with the new
// groupId — at that moment the session isn't persisted yet, so the
// panel-sync listener would wrongly disable the panel. We skip those tabs.
const CREATING_TABS = new Set<number>();

export async function loadSessions(): Promise<Record<string, Session>> {
  const got = await chrome.storage.local.get(SESSIONS_KEY);
  return (got[SESSIONS_KEY] as Record<string, Session> | undefined) ?? {};
}

export async function enablePanelForTab(tabId: number): Promise<void> {
  try {
    await chrome.sidePanel.setOptions({
      tabId,
      path: SIDE_PANEL_PATH,
      enabled: true,
    });
  } catch (err) {
    console.warn("enablePanelForTab failed:", err);
  }
}

export async function disablePanelForTab(tabId: number): Promise<void> {
  try {
    await chrome.sidePanel.setOptions({ tabId, enabled: false });
  } catch {
    // tab may be gone — ignore
  }
}

export async function enablePanelForGroup(groupId: number): Promise<void> {
  if (groupId == null || groupId === -1) return;
  const tabs = await chrome.tabs.query({ groupId });
  await Promise.all(
    tabs.filter((t) => t.id != null).map((t) => enablePanelForTab(t.id!)),
  );
}

export async function syncPanelForTab(tabId: number): Promise<void> {
  if (CREATING_TABS.has(tabId)) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return;
  if (tab.groupId != null && tab.groupId !== -1) {
    const s = await findSessionByGroup(tab.groupId);
    if (s) {
      await enablePanelForTab(tabId);
      return;
    }
  }
  await disablePanelForTab(tabId);
}

async function saveSessions(map: Record<string, Session>): Promise<void> {
  await chrome.storage.local.set({ [SESSIONS_KEY]: map });
}

export async function listSessions(): Promise<Session[]> {
  const map = await loadSessions();
  return Object.values(map).sort((a, b) => b.lastActiveAt - a.lastActiveAt);
}

export async function getSession(id: string): Promise<Session | null> {
  const map = await loadSessions();
  return map[id] ?? null;
}

export async function updateSession(
  id: string,
  patch: Partial<Session>,
): Promise<Session | null> {
  const map = await loadSessions();
  const existing = map[id];
  if (!existing) return null;
  const next = { ...existing, ...patch, lastActiveAt: Date.now() };
  map[id] = next;
  await saveSessions(map);
  return next;
}

export async function findSessionForTab(tabId: number): Promise<Session | null> {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return null;
  const groupId = tab.groupId;
  if (groupId == null || groupId === -1) return null;
  const map = await loadSessions();
  return Object.values(map).find((s) => s.groupId === groupId) ?? null;
}

export async function findSessionByGroup(
  groupId: number,
): Promise<Session | null> {
  if (groupId == null || groupId === -1) return null;
  const map = await loadSessions();
  return Object.values(map).find((s) => s.groupId === groupId) ?? null;
}

export async function createFreshSessionFromTab(
  tabId: number,
  title?: string,
): Promise<Session> {
  const tab = await chrome.tabs.get(tabId);
  const alreadyGrouped = tab.groupId != null && tab.groupId !== -1;
  if (!alreadyGrouped) {
    return createSessionFromTab(tabId, title);
  }
  const url = tab.url && /^https?:|^file:/i.test(tab.url) ? tab.url : undefined;
  const spawned = await chrome.tabs.create({
    url,
    active: true,
    windowId: tab.windowId,
  });
  if (!spawned.id) {
    throw new Error("Could not open a new tab for the session");
  }
  return createSessionFromTab(spawned.id, title);
}

export async function createSessionFromTab(
  tabId: number,
  title?: string,
): Promise<Session> {
  CREATING_TABS.add(tabId);
  try {
    const tab = await chrome.tabs.get(tabId);
    let groupId: number;
    if (tab.groupId != null && tab.groupId !== -1) {
      const existing = await findSessionByGroup(tab.groupId);
      if (existing) return existing;
      groupId = tab.groupId;
    } else {
      groupId = await chrome.tabs.group({ tabIds: [tabId] });
    }
    try {
      await chrome.tabGroups.update(groupId, {
        title: title ?? "Quay",
        color: "green",
      });
    } catch (err) {
      console.warn("tabGroups.update failed:", err);
    }
    const session: Session = {
      id: uuid(),
      groupId,
      rootTabId: tab.id ?? null,
      windowId: tab.windowId ?? null,
      title: title ?? tab.title ?? "Quay",
      createdAt: Date.now(),
      lastActiveAt: Date.now(),
    };
    const map = await loadSessions();
    map[session.id] = session;
    await saveSessions(map);
    await enablePanelForGroup(groupId);
    if (tab.id) await installInterceptor(tab.id);
    return session;
  } finally {
    CREATING_TABS.delete(tabId);
  }
}

export async function closeSession(id: string): Promise<void> {
  const map = await loadSessions();
  const session = map[id];
  delete map[id];
  await saveSessions(map);

  if (session && session.groupId !== -1) {
    try {
      const tabs = await chrome.tabs.query({ groupId: session.groupId });
      for (const t of tabs) {
        if (t.id) {
          await disablePanelForTab(t.id);
          await chrome.tabs.ungroup(t.id).catch(() => {});
        }
      }
    } catch (err) {
      console.warn("ungroup failed:", err);
    }
  }
  await purgeSessionData(id);
}

export async function renameSession(
  id: string,
  title: string,
): Promise<Session | null> {
  const updated = await updateSession(id, { title });
  if (updated) {
    try {
      await chrome.tabGroups.update(updated.groupId, { title });
    } catch (err) {
      console.warn("tabGroups.update failed:", err);
    }
  }
  return updated;
}

async function purgeSessionData(id: string): Promise<void> {
  const got = await chrome.storage.local.get(["quay.messages", "quay.memory"]);
  const msgs = (got["quay.messages"] as Record<string, unknown> | undefined) ?? {};
  const mem = (got["quay.memory"] as Record<string, unknown> | undefined) ?? {};
  delete msgs[id];
  delete mem[id];
  await chrome.storage.local.set({
    "quay.messages": msgs,
    "quay.memory": mem,
  });
}

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [active] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  return active ?? null;
}

export async function focusRootTab(session: Session): Promise<void> {
  if (!session.rootTabId) return;
  try {
    const tab = await chrome.tabs.get(session.rootTabId);
    if (!tab || tab.groupId !== session.groupId || tab.active) return;
    await chrome.tabs.update(session.rootTabId, { active: true });
  } catch {
    // root tab may be gone
  }
}
