import { create } from "zustand";
import type {
  ChatMessage,
  MemoryEntry,
  ModelInfo,
  ProviderId,
  Recipe,
  Session,
  Settings,
  UsageRecord,
} from "@/types";
import { loadAllMessages, setMessages as persistMessages } from "@/lib/messages";
import { listMemory } from "@/lib/context/memory";
import { runMigration } from "@/lib/migration";

const SETTINGS_KEY = "quay.settings";
const MESSAGES_KEY = "quay.messages";
const MEMORY_KEY = "quay.memory";
const MODELS_KEY = "quay.models";
const SESSIONS_KEY = "quay.sessions";
const USAGE_KEY = "quay.usage";
const RECIPES_KEY = "quay.recipes";

export const DEFAULT_SETTINGS: Settings = {
  providers: {},
  activeProvider: null,
  autonomous: true,
  requireConfirmation: true,
  autoCompactThreshold: 0.7,
  maxAutonomousSteps: 16,
  toolWhitelist: [],
  planFirst: false,
  visionMode: false,
  showCursor: true,
  cursorSpeed: "subtle",
  webSearch: {
    mode: "off",
    tavilyApiKey: "",
    ollamaApiKey: "",
    maxResults: 5,
  },
};

interface StoreState {
  settings: Settings;
  sessions: Record<string, Session>;
  activeSessionId: string | null;
  messagesBySession: Record<string, ChatMessage[]>;
  memoryBySession: Record<string, MemoryEntry[]>;
  models: Partial<Record<ProviderId, ModelInfo[]>>;
  usage: UsageRecord[];
  recipes: Record<string, Recipe>;
  recording: boolean;
  running: boolean;
  pendingApproval: { callIds: string[] } | null;
  pendingInput: string | null;

  hydrate(): Promise<void>;
  saveSettings(next: Settings): Promise<void>;
  setActiveSession(id: string | null): Promise<void>;
  refreshMemory(sessionId: string): Promise<void>;
  setPendingInput(v: string | null): void;

  getActiveMessages(): ChatMessage[];
  getMessagesFor(sessionId: string): ChatMessage[];
  setMessages(messages: ChatMessage[], sessionId?: string): Promise<void>;
  appendMessage(m: ChatMessage, sessionId?: string): Promise<void>;
  clearMessages(sessionId?: string): Promise<void>;

  setModels(id: ProviderId, list: ModelInfo[]): Promise<void>;
  setRunning(v: boolean): void;
  setRecording(v: boolean): void;
  setUsage(u: UsageRecord[]): void;
  setPendingApproval(v: StoreState["pendingApproval"]): void;
}

export const useStore = create<StoreState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  sessions: {},
  activeSessionId: null,
  messagesBySession: {},
  memoryBySession: {},
  models: {},
  usage: [],
  recipes: {},
  recording: false,
  running: false,
  pendingApproval: null,
  pendingInput: null,

  async hydrate() {
    await runMigration();
    const got = await chrome.storage.local.get([
      SETTINGS_KEY,
      MESSAGES_KEY,
      MEMORY_KEY,
      MODELS_KEY,
      SESSIONS_KEY,
      USAGE_KEY,
      RECIPES_KEY,
    ]);
    set({
      settings: { ...DEFAULT_SETTINGS, ...(got[SETTINGS_KEY] ?? {}) },
      sessions: (got[SESSIONS_KEY] as Record<string, Session> | undefined) ?? {},
      messagesBySession:
        (got[MESSAGES_KEY] as Record<string, ChatMessage[]> | undefined) ?? {},
      memoryBySession: buildMemoryListMap(got[MEMORY_KEY]),
      models: (got[MODELS_KEY] as StoreState["models"] | undefined) ?? {},
      usage: (got[USAGE_KEY] as UsageRecord[] | undefined) ?? [],
      recipes: (got[RECIPES_KEY] as Record<string, Recipe> | undefined) ?? {},
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      const patch: Partial<StoreState> = {};
      if (changes[SETTINGS_KEY]) {
        patch.settings = { ...DEFAULT_SETTINGS, ...changes[SETTINGS_KEY].newValue };
      }
      if (changes[MESSAGES_KEY]) {
        patch.messagesBySession = changes[MESSAGES_KEY].newValue ?? {};
      }
      if (changes[MEMORY_KEY]) {
        patch.memoryBySession = buildMemoryListMap(changes[MEMORY_KEY].newValue);
      }
      if (changes[MODELS_KEY]) patch.models = changes[MODELS_KEY].newValue ?? {};
      if (changes[USAGE_KEY]) patch.usage = changes[USAGE_KEY].newValue ?? [];
      if (changes[RECIPES_KEY]) patch.recipes = changes[RECIPES_KEY].newValue ?? {};
      if (changes[SESSIONS_KEY]) {
        patch.sessions = changes[SESSIONS_KEY].newValue ?? {};
        const active = get().activeSessionId;
        if (active && patch.sessions && !patch.sessions[active]) {
          patch.activeSessionId = null;
        }
      }
      if (Object.keys(patch).length) set(patch as StoreState);
    });
  },

  async saveSettings(next) {
    set({ settings: next });
    await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  },

  async setActiveSession(id) {
    set({ activeSessionId: id });
    if (id) {
      const all = await loadAllMessages();
      set({ messagesBySession: all });
      const list = await listMemory(id);
      set({ memoryBySession: { ...get().memoryBySession, [id]: list } });
    }
  },

  async refreshMemory(sessionId) {
    const list = await listMemory(sessionId);
    set({ memoryBySession: { ...get().memoryBySession, [sessionId]: list } });
  },

  getActiveMessages() {
    const id = get().activeSessionId;
    if (!id) return [];
    return get().messagesBySession[id] ?? [];
  },

  getMessagesFor(sessionId) {
    return get().messagesBySession[sessionId] ?? [];
  },

  async setMessages(messages, sessionId) {
    const id = sessionId ?? get().activeSessionId;
    if (!id) throw new Error("No session to write to");
    const next = { ...get().messagesBySession, [id]: messages };
    set({ messagesBySession: next });
    await persistMessages(id, messages);
  },

  async appendMessage(m, sessionId) {
    const id = sessionId ?? get().activeSessionId;
    if (!id) throw new Error("No session to write to");
    const current = get().messagesBySession[id] ?? [];
    const next = [...current, m];
    const merged = { ...get().messagesBySession, [id]: next };
    set({ messagesBySession: merged });
    await persistMessages(id, next);
  },

  async clearMessages(sessionId) {
    const id = sessionId ?? get().activeSessionId;
    if (!id) return;
    const next = { ...get().messagesBySession, [id]: [] };
    set({ messagesBySession: next });
    await persistMessages(id, []);
  },

  async setModels(id, list) {
    const next = { ...get().models, [id]: list };
    set({ models: next });
    await chrome.storage.local.set({ [MODELS_KEY]: next });
  },

  setRunning(v) { set({ running: v }); },
  setRecording(v) { set({ recording: v }); },
  setUsage(u) { set({ usage: u }); },
  setPendingApproval(v) { set({ pendingApproval: v }); },
  setPendingInput(v) { set({ pendingInput: v }); },
}));

function buildMemoryListMap(raw: unknown): Record<string, MemoryEntry[]> {
  if (!raw || typeof raw !== "object") return {};
  const map = raw as Record<string, Record<string, MemoryEntry>>;
  const out: Record<string, MemoryEntry[]> = {};
  for (const [sid, entries] of Object.entries(map)) {
    out[sid] = Object.values(entries).sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return out;
}

export function useActiveMessages(): ChatMessage[] {
  return useStore((s) => {
    const id = s.activeSessionId;
    return id ? s.messagesBySession[id] ?? [] : [];
  });
}

export function useActiveSession(): Session | null {
  return useStore((s) => (s.activeSessionId ? s.sessions[s.activeSessionId] ?? null : null));
}

export function useActiveMemory(): MemoryEntry[] {
  return useStore((s) => {
    const id = s.activeSessionId;
    return id ? s.memoryBySession[id] ?? [] : [];
  });
}
