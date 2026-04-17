import type { Session } from "@/types";

const PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /(^|\.)paypal\.com/i, label: "payments (PayPal)" },
  { re: /(^|\.)stripe\.com/i, label: "payments (Stripe)" },
  { re: /(^|\.)mercadopago\./i, label: "payments (MercadoPago)" },
  { re: /\bbank(ing)?\b/i, label: "banking" },
  { re: /\b(checkout|billing|payment|invoice|wire-?transfer)\b/i, label: "payments / billing" },
  { re: /\b(health|medical|patient|clinic|hipaa)\b/i, label: "health" },
  { re: /(^|\.)gov(\.[a-z]{2})?($|\/)/i, label: "government" },
  { re: /(^|\.)mil($|\/)/i, label: "military" },
  { re: /(^|\.)irs\.gov/i, label: "tax authority" },
  { re: /(^|\.)linkedin\.com\/messaging/i, label: "LinkedIn DMs" },
  { re: /accounts\.google\.com/i, label: "Google account" },
  { re: /github\.com\/settings/i, label: "GitHub settings" },
  { re: /admin/i, label: "admin console" },
  { re: /vault|password/i, label: "secrets/vault" },
];

export function inspectUrl(url?: string | null): { sensitive: boolean; label?: string } {
  if (!url) return { sensitive: false };
  for (const { re, label } of PATTERNS) {
    if (re.test(url)) return { sensitive: true, label };
  }
  return { sensitive: false };
}

export async function detectSensitive(
  session: Session | null,
): Promise<{ sensitive: boolean; label?: string; url?: string } | null> {
  if (!session) return null;
  try {
    const tabs = await chrome.tabs.query({ groupId: session.groupId });
    const active = tabs.find((t) => t.active) ?? tabs[0];
    if (!active?.url) return { sensitive: false };
    const hit = inspectUrl(active.url);
    return { ...hit, url: active.url };
  } catch {
    return { sensitive: false };
  }
}
