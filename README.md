<p align="center">
  <img src="assets/logo-horizontal.svg" alt="Quay" width="360" />
</p>

<p align="center">
  <strong>Your AI, docked at the side panel.</strong><br/>
  An open-source Chrome extension that browses, clicks, and fills pages for you — with the model you choose.
</p>

<p align="center">
  <a href="https://nievesjesus.github.io/quay/"><img alt="Website" src="https://img.shields.io/badge/Website-nievesjesus.github.io%2Fquay-225566?style=flat-square"></a>
  <a href="#install"><img alt="Install" src="https://img.shields.io/badge/Install-Load_unpacked-6bb8b7?style=flat-square"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-225566?style=flat-square">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-6bb8b7?style=flat-square">
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-225566?style=flat-square"></a>
</p>

<p align="center">
  <img src="assets/hero.jpg" alt="Quay running inside Chrome next to a web page" width="880" />
</p>

---

## Why Quay

- **Bring your own key.** OpenAI, Anthropic, Gemini, OpenRouter, or a local **Ollama** — one UI, zero lock-in.
- **It actually does things.** Reads pages, clicks, types, opens tabs, searches the web, runs JS, takes screenshots.
- **Scoped by tab group.** A session can only see and touch tabs inside its own Chrome tab group. Nothing else in your browser.
- **Safe by default.** Every writing action pauses for approval; banking, gov, and health domains always ask, no exceptions.
- **Private.** No telemetry, no analytics. Your keys and history stay in `chrome.storage.local`.
- **Repeatable.** Record a workflow once, replay it on demand — or schedule it to run headless on a cron.

> The name comes from *quay* — a dock where ships stop to load and unload. The side panel is the dock; your tabs are the ships.

---

## Quick links

- [Install](#install) · [Quick start](#quick-start) · [Providers](#providers) · [Features](#features) · [Architecture](#architecture)
- [Contributing](./CONTRIBUTING.md) · [Security](./SECURITY.md) · [Privacy](./PRIVACY.md) · [License](./LICENSE)

---

## Install

> Quay isn't on the Chrome Web Store yet. Install the local build — it takes a minute.

```bash
git clone <your-fork-url> quay && cd quay
make install && make build
```

Then: open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → pick `dist/`. Pin the icon to your toolbar.

## Quick start

1. Click the Quay icon. The side panel opens.
2. Go to **Settings**, pick a provider, paste your API key, click **Fetch models**, pick one, **Save & set active**.
3. Back on a tab you want to work in, hit **"Start session on this tab"**. That tab joins a green Quay tab group.
4. Ask something:
   - *"Summarize this page."*
   - *"Open the docs in a new tab and find the rate limit."*
   - *"Fill the form with my email and submit."*
   - Right-click any selection → **"Ask Quay about…"** to seed the composer.

---

## Providers

| Provider | Models | Cost | Native web search |
|---|---|---|---|
| **OpenAI** | gpt-4o, o-series | Built-in table | Tavily (BYO) |
| **Anthropic** | Claude 3.5 / 4 / 4.5 / 4.6 / 4.7 | Built-in table | `web_search_20250305` (server-side, citations) |
| **Gemini** | 2.x + 1.5 family | Built-in table | `google_search` grounding |
| **OpenRouter** | Hundreds | Per-model from API | Tavily (BYO) |
| **Ollama** (local) | Anything you've pulled | Free | `ollama.com/api/web_search` (needs cloud key) |

Ollama needs one env tweak so it accepts the extension's origin:

```bash
# macOS (Ollama app)
launchctl setenv OLLAMA_ORIGINS "chrome-extension://*"

# Linux / manual
OLLAMA_ORIGINS="chrome-extension://*" ollama serve
```

---

## Features

**Agent loop.** 15+ tools — `read_page`, `list_clickables`, `click_element`, `type_text`, `hover`, `press_key`, `scroll`, `screenshot`, `open_tab` / `switch_tab` / `close_tab`, `get_console_logs`, `exec_js`, `extract_structured`, `web_search`, `remember` / `forget` / `list_memory`, `wait`. Every call shows up as a compact chip you can expand.

**Safety rails.** Approval modal before any writing tool; opt-in Plan-first mode; sensitive-domain bypass (banking, `.gov`, `.mil`, health, vaults) always asks; login/CAPTCHA detection stops the agent; `<UNTRUSTED_PAGE_CONTENT>` wrapping protects against prompt injection.

**Sessions per tab group.** Run multiple in parallel — research in one group, fill forms in another. Messages, memory, and usage scoped per session, persisted across restarts.

**Web search.** *Off / Auto / Always Tavily*. Auto mode picks the best backend per model (Anthropic/Gemini native, Tavily for OpenAI/OpenRouter, Ollama Cloud for Ollama).

**Recipes.** Record a workflow once — Quay stores stable CSS selectors (`#id` → `[data-testid]` → `[name]` → `nth-of-type`), not volatile indexes. Replay on demand, or schedule with `chrome.alarms`: every N minutes, daily at HH:MM, or weekly. Runs headless in the service worker; desktop notifications on success/failure.

**Usage & cost.** Per-message token counts, session totals, status-bar context ring. Settings panel breaks usage down by model, by session, and over 14 days. Auto-compaction kicks in around 70% context (tunable).

**Memory.** Per-session key/value store. The model is nudged to save profile facts, preferences, recurring destinations, and resumable task state. Editable from the chat toolbar and from Settings.

**No content script.** Every DOM operation runs through `chrome.scripting.executeScript`, injected on demand. Works on pre-existing tabs and CSP-strict sites. Nothing is registered in the manifest.

---

## Architecture

<p align="center">
  <img src="assets/architecture.jpg" alt="Quay architecture diagram" width="820" />
</p>

- The **side panel (React)** runs the interactive agent loop.
- The **background service worker** owns session state, tab-group membership, and `chrome.alarms` for scheduled replays.
- All DOM work flows through `chrome.scripting.executeScript` into the target tab's MAIN or ISOLATED world.
- State lives in `chrome.storage.local` (namespaced `quay.*`), hydrated into a zustand store and synced via a single `storage.onChanged` listener.

Or jump straight into the code:

```
src/
├── background/       # service worker: routing, sessions, alarms
├── sidepanel/        # React app, agent.ts (loop), components/
└── lib/
    ├── providers/    # openai, anthropic, gemini, openrouter, ollama
    ├── tools/        # schemas + executor + search + console interceptor
    ├── context/      # token accounting + compaction + memory
    └── usage/        # cost tracking
```

---

## Development

Requirements: **Node 20+**, **Chrome 116+**.

```bash
make install     # one-time
make dev         # Vite with HMR — side panel reloads on edit
make typecheck   # tsc --noEmit
make build       # production build → dist/
```

Run `make help` for the full target list.

### Adding a provider

1. Create `src/lib/providers/<name>.ts` implementing `Provider` (`listModels`, `chat`).
2. Register in `src/lib/providers/index.ts`.
3. If it's header-only/local, add it to `LOCAL_PROVIDERS`.

### Adding a tool

1. Add a schema in `src/lib/tools/schemas.ts`. Mutating? Add it to `WRITING_TOOLS`.
2. Add a handler in `src/lib/tools/executor.ts`. DOM work goes through `exec(tabId, pageFn, args)` (ISOLATED) or `execMain(...)` (MAIN).

---

## Roadmap

Shipped:

- [x] Right-click **"Ask Quay about…"** context menu (selection / page / link).
- [x] Web search (Tavily + Anthropic / Gemini / Ollama native).
- [x] **Vision mode** — screenshots sent to the model as real images, with per-model capability detection.
- [x] Plan-first mode as a composer pill.
- [x] Searchable model picker with inline pricing card.

Next up:

- [ ] File uploads (PDFs, images) attached to chat turns.
- [ ] File downloads tool (`chrome.downloads.download` + CSV/JSON export helper).
- [ ] Optional streaming responses.
- [ ] Keyboard shortcut to open the panel and seed a quick ask.
- [ ] Import / export recipes as JSON.
- [ ] Per-recipe parameters (prompt the user for values at replay time).
- [ ] User-editable sensitive-domain patterns.
- [ ] Side-by-side two-model comparison.
- [ ] GIF recording of a replayed recipe.
- [ ] Chrome Web Store release.

---

## Contributing

Bug reports, tool ideas, provider integrations — all welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md).

If you find a security issue, please follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## License

[MIT](./LICENSE) © the Quay contributors.
