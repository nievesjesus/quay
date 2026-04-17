import type { ChatMessage } from "@/types";

const KEY = "quay.messages";

type MessageMap = Record<string, ChatMessage[]>;

export async function loadAllMessages(): Promise<MessageMap> {
  const got = await chrome.storage.local.get(KEY);
  return (got[KEY] as MessageMap | undefined) ?? {};
}

export async function getMessages(sessionId: string): Promise<ChatMessage[]> {
  const all = await loadAllMessages();
  return all[sessionId] ?? [];
}

export async function setMessages(
  sessionId: string,
  messages: ChatMessage[],
): Promise<void> {
  const all = await loadAllMessages();
  all[sessionId] = messages;
  await chrome.storage.local.set({ [KEY]: all });
}
