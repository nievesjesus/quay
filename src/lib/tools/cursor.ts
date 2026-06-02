/**
 * On-screen cursor overlay.
 *
 * The `page*` functions in this file are serialized via
 * `chrome.scripting.executeScript({func})` and re-evaluated inside the target
 * page. Serialization is `func.toString()` — the deserialized function runs in
 * the page's scope, NOT this module's. Therefore every `page*` function MUST be
 * fully self-contained: it may reference DOM/browser globals, but NEVER another
 * module-scope binding (helpers, constants, imports) or it will ReferenceError
 * in the page. The wrappers that actually inject them live in executor.ts.
 *
 * The cursor is purely cosmetic: it animates to the element Quay is about to
 * act on (faithful to the resolved target, never a spoofed pointer) so the user
 * can follow along. It never changes which element receives the real event.
 */

export const CURSOR_NODE_ID = "__quay_cursor_root";

/** Quay's brand green, as an rgba string used for the active-glow border. */
export const GLOW_COLOR = "rgba(126,169,107,0.5)";

/**
 * Runs in the page (ISOLATED world, where `window.__quay.els` lives). Resolves
 * the target element, ensures the cursor node exists, animates it to the
 * element centre, pulses a ring on arrival, and returns the resolved
 * coordinates + a short label. Returns `{ ok: false }` if the element can't be
 * resolved — the caller just skips the animation and lets the real action
 * report the error.
 */
export async function pageMoveCursorToTarget(
  index: number | null,
  selector: string | null,
  kind: string,
  durationMs: number,
): Promise<{ ok: boolean; x?: number; y?: number; label?: string }> {
  let el: Element | null = null;
  if (selector) {
    el = document.querySelector(selector);
  } else if (typeof index === "number") {
    const g = window as unknown as { __quay?: { els?: Element[] } };
    el = g.__quay?.els?.[index] ?? null;
    if (el && !el.isConnected) el = null;
  }
  if (!el) return { ok: false };

  (el as HTMLElement).scrollIntoView({ block: "center", inline: "nearest" });
  const rect = el.getBoundingClientRect();
  const x = Math.round(rect.left + rect.width / 2);
  const y = Math.round(rect.top + rect.height / 2);
  const label = (
    (el as HTMLElement).innerText ||
    el.getAttribute("aria-label") ||
    el.getAttribute("title") ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

  const reduce =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = reduce ? 0 : Math.max(0, durationMs | 0);

  const ID = "__quay_cursor_root";
  const doc = document;
  let root = doc.getElementById(ID) as HTMLDivElement | null;
  if (!root) {
    root = doc.createElement("div");
    root.id = ID;
    root.setAttribute("aria-hidden", "true");
    root.style.cssText =
      "position:fixed;left:0;top:0;width:0;height:0;margin:0;padding:0;z-index:2147483647;" +
      "pointer-events:none;transform:translate(" + x + "px," + y + "px);";
    root.innerHTML =
      '<svg width="22" height="22" viewBox="0 0 24 24" style="position:absolute;left:-2px;top:-2px;overflow:visible;' +
      'filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))">' +
      '<path d="M5 3 L5 19 L9.4 14.6 L12.4 21 L14.9 19.9 L11.9 13.6 L18.4 13.6 Z" ' +
      'fill="#ffffff" stroke="#111111" stroke-width="1.2" stroke-linejoin="round"/></svg>' +
      '<div class="__quay_ring" style="position:absolute;left:0;top:0;width:34px;height:34px;' +
      'margin:-15px 0 0 -15px;border:2px solid #7ea96b;border-radius:50%;box-sizing:border-box;' +
      'opacity:0;transform:scale(.4);"></div>' +
      '<div class="__quay_label" style="position:absolute;left:18px;top:16px;max-width:240px;' +
      "padding:2px 7px;font:600 11px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif;color:#fff;" +
      'background:rgba(20,22,20,.92);border-radius:6px;white-space:nowrap;overflow:hidden;' +
      'text-overflow:ellipsis;opacity:0;transition:opacity .15s;"></div>';
    (doc.body || doc.documentElement).appendChild(root);
    // Force a reflow so the very first transform transition actually animates.
    void root.offsetWidth;
  }

  root.style.display = "";
  root.style.transition = dur ? "transform " + dur + "ms cubic-bezier(.22,.61,.36,1)" : "none";
  root.style.transform = "translate(" + x + "px," + y + "px)";

  const labelEl = root.querySelector(".__quay_label") as HTMLElement | null;
  if (labelEl) {
    const tag = kind === "type" ? "⌨ " : kind === "hover" ? "⊙ " : "▸ ";
    labelEl.textContent = tag + (label || kind);
    labelEl.style.opacity = label ? "1" : "0";
  }

  await new Promise<void>((r) => setTimeout(r, dur + 20));

  const ring = root.querySelector(".__quay_ring") as HTMLElement | null;
  if (ring && !reduce) {
    ring.style.transition = "none";
    ring.style.opacity = "1";
    ring.style.transform = "scale(.4)";
    void ring.offsetWidth;
    ring.style.transition = "transform .35s ease-out, opacity .35s ease-out";
    ring.style.transform = "scale(1.3)";
    ring.style.opacity = "0";
  }

  return { ok: true, x, y, label };
}

/**
 * Runs in the page. Toggles the cursor node's visibility — used to hide the
 * decorative cursor before a screenshot so it doesn't pollute the capture.
 * No-op if the cursor was never created.
 */
export function pageSetCursorVisible(visible: boolean): { ok: boolean } {
  const root = document.getElementById("__quay_cursor_root") as HTMLElement | null;
  if (root) root.style.display = visible ? "" : "none";
  return { ok: true };
}

/**
 * Runs in the page. Draws (or removes) a soft pulsing border glow around the
 * whole viewport in Quay's brand color, signalling "Quay is acting on this
 * tab" — the equivalent of the active-tab outline other agents show. Fully
 * self-contained. Idempotent; `on:false` fades it out and removes it.
 */
export function pageSetGlow(on: boolean, color: string): { ok: boolean } {
  const ID = "__quay_glow";
  const existing = document.getElementById(ID) as HTMLDivElement | null;
  if (!on) {
    if (existing) {
      existing.style.opacity = "0";
      setTimeout(() => existing.remove(), 420);
    }
    return { ok: true };
  }
  let el = existing;
  if (!el) {
    el = document.createElement("div");
    el.id = ID;
    el.setAttribute("aria-hidden", "true");
    el.style.cssText =
      "position:fixed;inset:0;z-index:2147483646;pointer-events:none;opacity:0;" +
      "transition:opacity .4s ease;border-radius:2px;";
    const style = document.createElement("style");
    style.textContent = (
      "@keyframes __quay_glow_pulse{0%,100%{box-shadow:inset 0 0 48px 6px COLOR}" +
      "50%{box-shadow:inset 0 0 82px 15px COLOR}}"
    ).replace(/COLOR/g, color);
    el.appendChild(style);
    (document.body || document.documentElement).appendChild(el);
    void el.offsetWidth;
  }
  const reduce =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Always set a static base shadow so the glow is visible even if the keyframe
  // animation doesn't apply on this page; the animation just adds the pulse.
  el.style.boxShadow = `inset 0 0 64px 10px ${color}`;
  el.style.animation = reduce ? "none" : "__quay_glow_pulse 2.4s ease-in-out infinite";
  el.style.opacity = "1";
  return { ok: true };
}
