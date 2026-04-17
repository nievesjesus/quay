import type { MemoryEntry } from "@/types";

const KEY = "quay.memory";

type MemoryMap = Record<string, Record<string, MemoryEntry>>;

async function readAll(): Promise<MemoryMap> {
  const got = await chrome.storage.local.get(KEY);
  return (got[KEY] as MemoryMap | undefined) ?? {};
}

async function writeAll(map: MemoryMap): Promise<void> {
  await chrome.storage.local.set({ [KEY]: map });
}

export async function getMemory(
  sessionId: string,
  key: string,
): Promise<MemoryEntry | null> {
  const all = await readAll();
  return all[sessionId]?.[key] ?? null;
}

export async function setMemory(
  sessionId: string,
  key: string,
  value: string,
): Promise<void> {
  const all = await readAll();
  const scoped = all[sessionId] ?? {};
  scoped[key] = { key, value, updatedAt: Date.now() };
  all[sessionId] = scoped;
  await writeAll(all);
}

export async function deleteMemory(
  sessionId: string,
  key: string,
): Promise<void> {
  const all = await readAll();
  const scoped = all[sessionId];
  if (!scoped) return;
  delete scoped[key];
  all[sessionId] = scoped;
  await writeAll(all);
}

export async function listMemory(sessionId: string): Promise<MemoryEntry[]> {
  const all = await readAll();
  const scoped = all[sessionId] ?? {};
  return Object.values(scoped).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function memorySystemSnippet(sessionId: string): Promise<string> {
  const entries = await listMemory(sessionId);
  if (!entries.length) return "";
  const lines = entries.map((e) => `- ${e.key}: ${e.value}`);
  return `\n\nShared memory for this session (persists across turns):\n${lines.join("\n")}`;
}
