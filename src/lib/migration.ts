/**
 * One-time migration from the "chromeai.*" namespace (pre-rebrand) to "quay.*".
 * Runs at install + startup in the background, and defensively in the side
 * panel store hydrate() as a safety net.
 *
 * Idempotent via the "quay.migrated.v1" flag.
 */

const FLAG = "quay.migrated.v1";

const KEY_MAP: Record<string, string> = {
  "chromeai.settings": "quay.settings",
  "chromeai.messages": "quay.messages",
  "chromeai.memory": "quay.memory",
  "chromeai.models": "quay.models",
  "chromeai.sessions": "quay.sessions",
  "chromeai.usage": "quay.usage",
  "chromeai.recipes": "quay.recipes",
  "chromeai.session": "quay.session",
};

const OLD_ALARM_PREFIX = "chromeai.recipe.";

export async function runMigration(): Promise<void> {
  try {
    const flag = await chrome.storage.local.get(FLAG);
    if (flag[FLAG]) return;

    const oldKeys = Object.keys(KEY_MAP);
    const data = await chrome.storage.local.get(oldKeys);

    const writes: Record<string, unknown> = {};
    for (const [oldKey, newKey] of Object.entries(KEY_MAP)) {
      if (data[oldKey] !== undefined) writes[newKey] = data[oldKey];
    }
    if (Object.keys(writes).length > 0) {
      await chrome.storage.local.set(writes);
      await chrome.storage.local.remove(oldKeys);
    }

    if (typeof chrome.alarms !== "undefined") {
      try {
        const alarms = await chrome.alarms.getAll();
        for (const a of alarms) {
          if (a.name.startsWith(OLD_ALARM_PREFIX)) {
            await chrome.alarms.clear(a.name);
          }
        }
      } catch (err) {
        console.warn("migration: alarm cleanup failed", err);
      }
    }

    await chrome.storage.local.set({ [FLAG]: true });
    console.info(
      "Quay: migrated",
      Object.keys(writes).length,
      "storage keys from chromeai.* namespace",
    );
  } catch (err) {
    console.warn("Quay: migration error", err);
  }
}
