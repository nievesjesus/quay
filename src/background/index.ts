import type { BgRequest, BgResponse, Settings } from "@/types";
import { executeTool, setSessionGlow } from "@/lib/tools/executor";
import {
  closeSession,
  createFreshSessionFromTab,
  createSessionFromTab,
  disablePanelForTab,
  findSessionForTab,
  getActiveTab,
  getSession,
  listSessions,
  renameSession,
  syncPanelForTab,
  updateSession,
} from "@/lib/sessions";
import {
  getRecipe,
  recipeIdFromAlarm,
  rehydrateAlarms,
  updateRecipe,
} from "@/lib/recipes";
import { runMigration } from "@/lib/migration";

const SIDE_PANEL_PATH = "src/sidepanel/index.html";
const PENDING_SEED_KEY = "quay.pendingSeed";
const SETTINGS_KEY = "quay.settings";

async function getCursorSettings(): Promise<{
  showCursor: boolean;
  cursorDurationMs: number;
}> {
  const got = await chrome.storage.local.get(SETTINGS_KEY);
  const s = got[SETTINGS_KEY] as Partial<Settings> | undefined;
  return {
    showCursor: s?.showCursor !== false,
    cursorDurationMs: s?.cursorSpeed === "cinematic" ? 600 : 280,
  };
}

const MENU = {
  selection: "quay-ask-selection",
  page: "quay-ask-page",
  link: "quay-ask-link",
} as const;

async function registerContextMenus(): Promise<void> {
  await chrome.contextMenus.removeAll();
  const patterns = ["http://*/*", "https://*/*", "file:///*"];
  chrome.contextMenus.create({
    id: MENU.selection,
    title: 'Ask Quay about "%s"',
    contexts: ["selection"],
    documentUrlPatterns: patterns,
  });
  chrome.contextMenus.create({
    id: MENU.page,
    title: "Ask Quay about this page",
    contexts: ["page"],
    documentUrlPatterns: patterns,
  });
  chrome.contextMenus.create({
    id: MENU.link,
    title: "Ask Quay about this link",
    contexts: ["link"],
    targetUrlPatterns: patterns,
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    await runMigration();
    await chrome.sidePanel.setOptions({
      path: SIDE_PANEL_PATH,
      enabled: false,
    });
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
    await registerContextMenus();
    await rehydrateAlarms();
  } catch (err) {
    console.error("onInstalled setup:", err);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    await runMigration();
    await registerContextMenus();
    await rehydrateAlarms();
  } catch (err) {
    console.warn("onStartup setup failed:", err);
  }
});

function openPanelForTab(tabId: number, windowId: number): void {
  // Fire-and-forget: Chrome queues setOptions before open internally, but we
  // MUST NOT await between the user gesture and sidePanel.open().
  chrome.sidePanel.setOptions({
    tabId,
    path: SIDE_PANEL_PATH,
    enabled: true,
  });
  chrome.sidePanel.open({ tabId }).catch(() => {
    chrome.sidePanel.open({ windowId }).catch(console.error);
  });
}

chrome.action.onClicked.addListener((tab) => {
  if (!tab.id || !tab.windowId) return;
  openPanelForTab(tab.id, tab.windowId);
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id || !tab.windowId) return;
  const id = info.menuItemId;
  let seed: string | null = null;
  if (id === MENU.selection && info.selectionText) {
    const src = info.pageUrl ?? tab.url ?? "";
    const quoted = info.selectionText
      .trim()
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n");
    seed = `${src ? `From ${src}:\n\n` : ""}${quoted}\n\n`;
  } else if (id === MENU.page) {
    const title = tab.title?.trim();
    const url = tab.url ?? "";
    seed = `About this page${title ? ` — ${title}` : ""}${url ? `\n${url}` : ""}\n\n`;
  } else if (id === MENU.link && info.linkUrl) {
    seed = `About this link: ${info.linkUrl}\n\n`;
  }
  if (!seed) return;

  // Stash first, then open — the panel consumes the seed on mount/storage-change.
  chrome.storage.session
    .set({ [PENDING_SEED_KEY]: { text: seed, tabId: tab.id, at: Date.now() } })
    .catch((err) => console.warn("stash seed failed:", err));
  openPanelForTab(tab.id, tab.windowId);
});

chrome.runtime.onMessage.addListener((message: BgRequest, _sender, sendResponse) => {
  (async (): Promise<BgResponse> => {
    try {
      switch (message.type) {
        case "EXEC_TOOL": {
          const session = await getSession(message.sessionId);
          if (!session) return { ok: false, error: "Session not found" };
          await updateSession(session.id, {});
          // Cursor visualization is interactive only: the headless onAlarm path
          // below never sets it, so scheduled recipes incur no animation latency.
          const settings = await getCursorSettings();
          const result = await executeTool(message.call, {
            session,
            showCursor: settings.showCursor,
            cursorDurationMs: settings.cursorDurationMs,
          });
          return { ok: true, result };
        }
        case "SET_GLOW": {
          const session = await getSession(message.sessionId);
          if (!session) return { ok: false, error: "Session not found" };
          // Respect the cursor toggle: glow only when visualization is on.
          // Removal (on:false) always runs so a stale glow can't get stuck.
          if (message.on) {
            const { showCursor } = await getCursorSettings();
            if (!showCursor) return { ok: true };
          }
          await setSessionGlow(session, message.on);
          return { ok: true };
        }
        case "LIST_SESSIONS":
          return { ok: true, result: await listSessions() };
        case "GET_SESSION_FOR_TAB": {
          const s = await findSessionForTab(message.tabId);
          return { ok: true, result: s };
        }
        case "CREATE_SESSION": {
          const s = await createSessionFromTab(message.tabId, message.title);
          return { ok: true, result: s };
        }
        case "CREATE_FRESH_SESSION": {
          const s = await createFreshSessionFromTab(message.tabId, message.title);
          return { ok: true, result: s };
        }
        case "CLOSE_SESSION": {
          await closeSession(message.sessionId);
          return { ok: true };
        }
        case "RENAME_SESSION": {
          const s = await renameSession(message.sessionId, message.title);
          return { ok: true, result: s };
        }
        case "RESOLVE_ACTIVE_SESSION": {
          const tab = await getActiveTab();
          if (!tab?.id) return { ok: true, result: null };
          const s = await findSessionForTab(tab.id);
          return { ok: true, result: s };
        }
        default:
          return { ok: false, error: "Unknown message type" };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, error: msg };
    }
  })().then(sendResponse);
  return true;
});

/* --- panel visibility sync --- */

chrome.tabs.onCreated.addListener(async (tab) => {
  if (tab.id) await syncPanelForTab(tab.id);
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if ("groupId" in changeInfo) {
    await syncPanelForTab(tabId);
  }
});

chrome.tabs.onAttached.addListener(async (tabId) => {
  await syncPanelForTab(tabId);
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const s = await findSessionForTab(tabId);
  if (s) {
    chrome.runtime
      .sendMessage({ type: "BG_ACTIVE_SESSION_CHANGED", session: s })
      .catch(() => {});
  }
});

chrome.windows.onFocusChanged.addListener(async () => {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  const s = await findSessionForTab(tab.id);
  if (s) {
    chrome.runtime
      .sendMessage({ type: "BG_ACTIVE_SESSION_CHANGED", session: s })
      .catch(() => {});
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const sessions = await listSessions();
  for (const s of sessions) {
    if (s.rootTabId === tabId) {
      await updateSession(s.id, { rootTabId: null });
    }
  }
  await disablePanelForTab(tabId);
});

/* --- Scheduled recipe executor (headless, no side panel required) --- */

async function notify(title: string, message: string): Promise<void> {
  try {
    await chrome.notifications.create({
      type: "basic",
      iconUrl: "data:image/svg+xml;base64," +
        btoa(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="%237ea96b"/><text x="16" y="23" font-size="20" font-weight="800" font-family="monospace" text-anchor="middle" fill="white">Q</text></svg>',
        ),
      title,
      message,
    });
  } catch (err) {
    console.warn("notification failed:", err);
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const recipeId = recipeIdFromAlarm(alarm.name);
  if (!recipeId) return;
  const recipe = await getRecipe(recipeId);
  if (!recipe) return;
  if (!recipe.sessionId) {
    await updateRecipe(recipeId, {
      lastRunAt: Date.now(),
      lastRunError: "Recipe has no associated session",
    });
    await notify("Quay · scheduled recipe failed", `${recipe.name}: no session`);
    return;
  }
  const session = await getSession(recipe.sessionId);
  if (!session) {
    await updateRecipe(recipeId, {
      lastRunAt: Date.now(),
      lastRunError: "Session no longer exists",
    });
    await notify("Quay · scheduled recipe failed", `${recipe.name}: session gone`);
    return;
  }

  let failureAt = -1;
  let failureMsg = "";
  for (let i = 0; i < recipe.steps.length; i++) {
    const step = recipe.steps[i];
    try {
      const r = await executeTool(
        {
          id: `sched-${i}-${Date.now()}`,
          name: step.toolName,
          arguments: step.arguments,
        },
        { session },
      );
      if (r.isError) {
        failureAt = i;
        failureMsg = r.content;
        break;
      }
    } catch (err) {
      failureAt = i;
      failureMsg = err instanceof Error ? err.message : String(err);
      break;
    }
  }

  if (failureAt >= 0) {
    await updateRecipe(recipeId, {
      lastRunAt: Date.now(),
      lastRunError: `Step ${failureAt + 1} (${recipe.steps[failureAt].toolName}) failed: ${failureMsg}`,
    });
    await notify(
      "Quay · scheduled recipe failed",
      `${recipe.name}: step ${failureAt + 1} failed`,
    );
  } else {
    await updateRecipe(recipeId, {
      lastRunAt: Date.now(),
      lastRunError: undefined,
    });
    await notify("Quay · recipe completed", `${recipe.name} ran successfully`);
  }
});
