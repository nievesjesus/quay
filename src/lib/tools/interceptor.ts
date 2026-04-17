/**
 * Installs a page-level interceptor (MAIN world) that captures console output,
 * uncaught errors, unhandled rejections, and native dialogs (alert/confirm/prompt).
 *
 * State lives in `window.__quayMain` on the page — it persists until
 * navigation. Idempotent: re-running is a no-op if already installed.
 */

function pageInstallInterceptor() {
  const w = window as unknown as {
    __quayMain?: {
      logs: Array<{ level: string; text: string; at: number }>;
      dialogs: Array<{ type: string; message: string; at: number }>;
      installed: boolean;
    };
  };
  if (w.__quayMain?.installed) return { alreadyInstalled: true };

  const state = {
    logs: [] as Array<{ level: string; text: string; at: number }>,
    dialogs: [] as Array<{ type: string; message: string; at: number }>,
    installed: true,
  };
  w.__quayMain = state;

  const push = (level: string, args: unknown[]) => {
    try {
      const text = args
        .map((a) => {
          if (typeof a === "string") return a;
          try {
            return JSON.stringify(a);
          } catch {
            return String(a);
          }
        })
        .join(" ");
      state.logs.push({ level, text, at: Date.now() });
      if (state.logs.length > 500) state.logs.shift();
    } catch {
      /* noop */
    }
  };

  try {
    const c = console as unknown as Record<string, (...a: unknown[]) => void>;
    const wrap = (level: string, orig: (...a: unknown[]) => void) => {
      return (...args: unknown[]) => {
        push(level, args);
        try {
          orig.apply(console, args);
        } catch {
          /* noop */
        }
      };
    };
    c.log = wrap("log", c.log);
    c.info = wrap("info", c.info);
    c.warn = wrap("warn", c.warn);
    c.error = wrap("error", c.error);
    c.debug = wrap("debug", c.debug);
  } catch {
    /* noop */
  }

  window.addEventListener("error", (e: ErrorEvent) => {
    push("error", [
      `Uncaught: ${e.message} @ ${e.filename ?? "?"}:${e.lineno ?? "?"}`,
    ]);
  });
  window.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => {
    push("error", [`UnhandledRejection: ${String(e.reason)}`]);
  });

  // Auto-dismiss native dialogs so they don't block events
  try {
    const origAlert = window.alert;
    const origConfirm = window.confirm;
    const origPrompt = window.prompt;
    window.alert = (msg?: string) => {
      state.dialogs.push({ type: "alert", message: String(msg ?? ""), at: Date.now() });
    };
    window.confirm = (msg?: string) => {
      state.dialogs.push({ type: "confirm", message: String(msg ?? ""), at: Date.now() });
      return true;
    };
    window.prompt = (msg?: string, def?: string) => {
      state.dialogs.push({ type: "prompt", message: String(msg ?? ""), at: Date.now() });
      return def ?? null;
    };
    void origAlert;
    void origConfirm;
    void origPrompt;
  } catch {
    /* noop */
  }

  return { installed: true };
}

export async function installInterceptor(tabId: number): Promise<void> {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: pageInstallInterceptor,
    });
  } catch (err) {
    console.warn("installInterceptor failed for tab", tabId, err);
  }
}
