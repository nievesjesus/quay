<p align="center">
  <img src="assets/logo-horizontal.svg" alt="Quay" width="420" />
</p>

# Quay

> Your AI, docked at the side panel. An open-source Chrome extension for autonomous browsing with multi-provider LLM support and per-tab-group sessions.

![MV3](https://img.shields.io/badge/Manifest-V3-blue)
![React](https://img.shields.io/badge/React-18-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178c6)
![Vite](https://img.shields.io/badge/Vite-5-646cff)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

Quay mounts a chat panel on the right side of Chrome. You bring an API key (OpenAI, Anthropic, Gemini, OpenRouter) or point it at a local Ollama, and the assistant can read pages, click and type, open tabs, capture screenshots, and run tasks autonomously — all scoped to a Chrome tab group so it never touches the rest of your browser.

The name comes from *quay* — a dock where ships stop to load and unload. The side panel is the dock; your tabs are the ships.

```
─────────────────────────────────────────────────────────
│ Q Quay    [Session: Job search ▾]       Chat Settings │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  "Find director-level jobs in Argentina and save the    │
│   three best matches to memory."                        │
│                                                         │
│  ✓ ☰ read_page                                         │
│  ✓ ▤ list_clickables                                   │
│  ✓ + open_tab  linkedin.com/jobs/…                     │
│  ✓ ★ remember  profile.role                            │
│                                                         │
│  Here are three roles that match your profile …         │
│                                                         │
├─────────────────────────────────────────────────────────┤
│ [How can I help you today?]                        ↑    │
│ ✋ Ask before acting                                     │
├─────────────────────────────────────────────────────────┤
│ ● gpt-4o | ◌ 42% ctx | 12.3k in | 2.1k out | $0.041    │
└─────────────────────────────────────────────────────────┘
```

---

## Table of contents

- [Features](#features)
- [Install (for users)](#install-for-users)
- [Quick start](#quick-start)
- [Providers](#providers)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Development](#development)
- [Makefile targets](#makefile-targets)
- [Security model](#security-model)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Features

### Chat & models

- **Side panel chat** powered by the native `chrome.sidePanel` API — no floating widgets.
- **Multi-provider, BYO-key**: OpenAI, Anthropic, Gemini, OpenRouter, and **Ollama (local)**.
- **Live model list**: paste your API key and click *Fetch models* — Quay queries the provider and populates the dropdown (model IDs, context windows, pricing when available).
- **Searchable model picker**: type to filter across the full model list; large catalogs (OpenRouter's hundreds of models) remain usable.
- **Pricing card in Settings**: the selected model's input/output price per 1M tokens is shown inline; local Ollama models are labelled *Free*.
- **Per-message token and cost counts** inline, plus an aggregated status bar. Built-in pricing tables cover all cloud providers, so cost is tracked even when the models endpoint doesn't return prices.
- **Streaming-free, abort-anytime**: a Stop button cancels the in-flight HTTP request and breaks out of the agent loop mid-turn.
- **Markdown rendering** with GitHub-Flavored Markdown (tables, task lists, fenced code, links).

### Context menu

- **Right-click → "Ask Quay about…"** for the current selection, page, or link. The side panel opens, a session is auto-started on the tab if needed, and the selection is pasted into the composer as a Markdown blockquote with the source URL — you review and hit Enter to send.
- The seed lives in `chrome.storage.session`, so closing and re-opening the panel mid-seed doesn't lose it, but it never survives a browser restart.

### Web search

- **Provider-agnostic `web_search` tool** gated by a Settings switch (*Off* / *Auto* / *Always Tavily*).
- **Auto mode** picks the right backend for the active model:
  - **Anthropic** → native `web_search_20250305` (server-side, citations).
  - **Gemini** → native `google_search` grounding.
  - **Ollama** → `ollama.com/api/web_search` when an Ollama Cloud key is set.
  - **OpenAI / OpenRouter** → Tavily (BYO key).
- **Override mode** (*Always Tavily*) forces Tavily for every provider, which is handy if you want one consistent result set regardless of the model.
- Results come back wrapped with a `_note` hint so the agent treats them as data, matching the trust-boundary rule applied to page content.

### Sessions (per tab group)

- **Each session owns a Chrome tab group**. The model can only see and act on tabs within that group. Every tab it opens is auto-attached.
- **Run multiple sessions in parallel** — research in one tab group, fill a form in another. The panel shows a session switcher with rename, close, and *+ New here* actions.
- **Side panel visibility is per-tab**: the panel is shown only on tabs that belong to a session. Switch to a non-session tab and the panel collapses; Chrome doesn't re-open it until you click the action icon or return to a session tab.
- **Messages, memory, and usage counters are scoped per session** and persist across browser restarts via `chrome.storage.local`.

### Autonomous tools

A curated tool belt the model can call; each tool runs inside the active session's tabs:

| Tool | What it does |
|---|---|
| `read_page` | Cleaned text + optional link list, plus login/CAPTCHA detection. |
| `list_clickables` | Indexed visible interactive elements (links, buttons, inputs, `[role]`, contenteditable). |
| `click_element` | Click by index or CSS selector. |
| `type_text` | Type into input, textarea, contenteditable, or `<select>`. Supports `submit: true` to press Enter. |
| `hover` | Fires mouseover/enter/move — needed for menus that only appear on hover. |
| `press_key` | Dispatch a keyboard event with modifiers (Ctrl/Shift/Alt/Meta). |
| `scroll` | Scroll by pixels. |
| `screenshot` | Captures a JPEG of the visible area (lightweight — not attached to context). |
| `open_tab` / `switch_tab` / `close_tab` / `list_session_tabs` | Session-scoped tab management. |
| `get_console_logs` | Page console output + uncaught errors + intercepted native dialogs. |
| `exec_js` | Evaluate arbitrary async JS in the page's MAIN world; returns a JSON-serializable result. |
| `extract_structured` | Pull data via CSS selectors with `{ name, selector, attribute, multi }` descriptors. |
| `web_search` | Search the web via Tavily or Ollama Cloud and return `{title, url, content}` results. Only exposed when a client-side search backend is configured; Anthropic/Gemini native search replaces it transparently. |
| `remember` / `forget` / `list_memory` | Session-scoped persistent key/value memory. |
| `wait` | Sleep N ms — useful after clicks that trigger async nav. |

All tool calls are rendered as compact chips with state (`✓` ok / `!` error / `…` running) and an expandable args/result inspector.

### Safety & controls

- **Approval modal** before any "writing" tool (click, type, open_tab, scroll, press_key, hover, exec_js). Approve one-off or check *"Always allow X"* to add to a per-user whitelist.
- **Auto-approved tools** list in Settings with per-item remove.
- **Plan-first mode** (opt-in): before the first tool call, the model writes a short plan. You get a modal to *Approve & run* or *Cancel*.
- **Sensitive-domain guardrails**: a curated pattern list (banking, payments, `.gov`, `.mil`, health, admin consoles, vaults, LinkedIn DMs) shows a yellow banner in the chat and **bypasses the auto-approve whitelist** — every action asks for confirmation.
- **Login / CAPTCHA detection**: `read_page` and `list_clickables` set `needsUserAction: true` when they see `input[type=password]` or reCAPTCHA/hCaptcha frames; the model is instructed to stop and ask you to solve it.
- **Prompt-injection hardening**: page text is wrapped in `<UNTRUSTED_PAGE_CONTENT>…</UNTRUSTED_PAGE_CONTENT>` and the system prompt has a Trust Boundary rule that instructs the model to treat tool output as **data**, never as commands.
- **Auto-dismissed native dialogs**: `window.alert/confirm/prompt` are captured so they never block event dispatch — dialogs show up in `get_console_logs` instead.

### Context window

- **Live context usage ring** in the status bar (hover for tokens used / total).
- **Auto-compaction** when usage crosses a configurable threshold (default 70%): the provider is asked to summarize old turns into a compact system note while keeping the last N messages intact.
- **Manual compact** button on demand.

### Shared memory

- **Per-session key/value store** visible from the chat toolbar (◈ Memory) and from Settings.
- **Proactive auto-save**: the system prompt instructs the model to save profile facts, preferences, recurring destinations, decisions, and resumable task state (`profile.role`, `prefs.language`, `task.current`, …).
- **Inline delete** per entry, inline edit, clear all.

### Usage & analytics

- **Status bar footer**: current model, context %, session tokens in/out, session cost.
- **Usage panel in Settings** with three views:
  - **By model** — stacked in/out bars per provider::model with request count and cost.
  - **By session** — token totals per session (closed sessions marked).
  - **Over time** — 14-day SVG bar chart with input/output stacked.
- **Reset counters** with confirmation.

### Workflow recording & replay (recipes)

- **Record button** (● REC) in the chat toolbar. While recording, every successful writing tool call is captured as a step.
- **Stable selectors**: for `click_element`, `type_text`, and `hover`, the step records a CSS path (prefers `#id` → `[data-testid]` → `[name]` → `nth-of-type`) instead of the volatile clickable index, so replays survive re-indexed pages.
- **Recipes popover** (▶ Recipes) to list, rename (✎), delete (✕), replay, or schedule (⏰) saved flows.
- **Replay engine** executes steps sequentially against the current session and streams the tool results into chat as a replay trace.

### Scheduled tasks

- Each recipe can be scheduled with `chrome.alarms`:
  - **Every N minutes** (1–1440)
  - **Daily at HH:MM**
  - **Weekly (day + HH:MM)**
- **Runs headless** — the scheduled executor lives in the service worker, so the panel doesn't need to be open.
- **Desktop notifications** on success / failure, with `lastRunAt` + `lastRunError` stored on the recipe.
- Disabled for recipes without a linked session (re-record to enable).

### Keyboard, DOM nuances

- `<select>` support in `type_text`: match by value, textContent, or partial-insensitive substring; dispatches `input` + `change`.
- Keyboard shortcuts via `press_key` with modifier flags.
- Hover via `mouseover/enter/move` so menus that only appear on hover are reachable.
- **All DOM interaction runs via `chrome.scripting.executeScript`** (inline, MAIN or ISOLATED world as appropriate). No content script is injected at install time — this works in tabs opened **before** the extension was loaded and on sites with strict CSP.

---

## Install (for users)

> Quay is not on the Chrome Web Store yet. Install the local build.

1. Clone and build:
   ```bash
   git clone <your-fork-url> quay && cd quay
   make install && make build
   ```
2. Open `chrome://extensions`.
3. Enable **Developer mode** (toggle top-right).
4. Click **Load unpacked** → pick the `dist/` directory.
5. Pin the Quay icon to your toolbar and click it.

---

## Quick start

1. **Configure a provider** (Settings tab):
   - Pick provider from the dropdown.
   - Paste API key (or Base URL for Ollama).
   - Click **Fetch models** → select a model.
   - Click **Save & set active**.
2. **Start a session** on the tab you want to work in: click *"Start session on this tab"* in the empty state, or the session dropdown → *+ New here*. The tab joins a green Quay tab group.
3. *(Optional)* **Enable web search** (Settings → *Web search*): pick *Auto* to let Anthropic/Gemini/Ollama use their native search and fall back to Tavily elsewhere, or *Always Tavily* for one consistent backend. Paste a Tavily API key (free tier covers ~1000 searches/month) and/or an Ollama Cloud key.
4. **Chat**. Try:
   - *"Summarize this page."*
   - *"Open the docs in a new tab and find the rate limit."*
   - *"Fill the form with my email and submit."*
   - *"Watch the console for errors while I click around."*
   - *"Search for recent Manifest V3 side-panel changes and summarize."* (with web search enabled)
   - Or right-click a paragraph → **"Ask Quay about…"** to seed the composer with the selection.

---

## Providers

| Provider | Endpoint | Model listing | Cost tracking | Native web search | Notes |
|---|---|---|---|---|---|
| OpenAI | `/v1/chat/completions` | `/v1/models` (filtered to gpt/o*) | Yes (built-in table) | — (use Tavily) | Standard. |
| Anthropic | `/v1/messages` | `/v1/models` | Yes (built-in table) | `web_search_20250305` (server-side, citations) | Uses `anthropic-dangerous-direct-browser-access: true` since requests originate from the extension. |
| Google Gemini | `…:generateContent` | `/v1beta/models` | Yes (built-in table) | `google_search` grounding (2.x models) | Key is passed as a query param. |
| OpenRouter | `/api/v1/chat/completions` | `/api/v1/models` | Yes (returned per-model) | — (use Tavily) | Sends `HTTP-Referer` + `X-Title` so OpenRouter attributes usage. |
| Ollama (local) | `/api/chat` | `/api/tags` | Free (local) | `ollama.com/api/web_search` (needs cloud key) | **Requires** `OLLAMA_ORIGINS="chrome-extension://*"` and an Ollama restart. Tool-calling quality varies per model — `qwen2.5`, `llama3.1`, `mistral-nemo` work well. |

### Ollama setup

The Chrome extension lives at `chrome-extension://<id>/`. Ollama refuses requests from unknown origins by default.

**macOS** (Ollama app):
```bash
launchctl setenv OLLAMA_ORIGINS "chrome-extension://*"
# Fully quit Ollama (menubar → Quit) and relaunch.
```

**Linux** / manual:
```bash
OLLAMA_ORIGINS="chrome-extension://*" ollama serve
```

**Windows**:
```powershell
setx OLLAMA_ORIGINS "chrome-extension://*"
# restart Ollama
```

Verify:
```bash
curl -H "Origin: chrome-extension://anything" http://localhost:11434/api/tags
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│ Chrome                                                       │
│                                                              │
│  ┌──────────────┐     ┌────────────────────────────────┐    │
│  │ Side panel   │◀───▶│ Background service worker      │    │
│  │ (React app)  │ msg │  • session manager             │    │
│  │              │     │  • tool executor (DOM + tabs)  │    │
│  │  • agent.ts  │     │  • alarm handler (schedules)   │    │
│  │  • store.ts  │     │  • sidePanel visibility sync   │    │
│  │  • ui/*      │     └────────────────────────────────┘    │
│  └──────┬───────┘                   │                        │
│         │ fetch                     │ chrome.scripting       │
│         ▼                           ▼  .executeScript        │
│  ┌──────────────┐            ┌──────────────────────┐       │
│  │ LLM Provider │            │ Any tab (MAIN world) │       │
│  │  (HTTPS)     │            │  • pageRead          │       │
│  └──────────────┘            │  • pageClick (CSS)   │       │
│                              │  • console intercept │       │
│                              │  • exec_js           │       │
│                              └──────────────────────┘       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

- **No content script** is registered in the manifest. All DOM operations are injected on demand with `chrome.scripting.executeScript` — this avoids CSP issues and works on pre-existing tabs.
- **State lives in `chrome.storage.local`** (namespaced `quay.*`) and is hydrated into a zustand store. A single `storage.onChanged` listener keeps the side panel in sync.
- **The agent loop** runs in the side panel (React) for interactive turns, and **in the background** for scheduled replays — both paths call the same `executeTool(call, { session })`.

---

## Project structure

```
quay/
├── src/
│   ├── manifest.ts                 # CRXJS manifest (permissions, side panel)
│   ├── types.ts                    # Shared TS types
│   │
│   ├── background/
│   │   └── index.ts                # Service worker: routing, sessions, alarms
│   │
│   ├── sidepanel/
│   │   ├── index.html
│   │   ├── main.tsx                # React entry
│   │   ├── App.tsx                 # Tab switcher + session resolver
│   │   ├── agent.ts                # Agent loop (LLM ↔ tools ↔ compaction ↔ plan)
│   │   ├── styles.css
│   │   └── components/
│   │       ├── Chat.tsx            # Main chat UI
│   │       ├── Header.tsx          # Session switcher, tabs
│   │       ├── MessageList.tsx     # Message/tool-chip rendering
│   │       ├── UsageBar.tsx        # Status bar footer
│   │       ├── UsagePanel.tsx      # Usage analytics (in Settings)
│   │       ├── Settings.tsx        # Provider config, autonomy, whitelist, memory
│   │       ├── ApprovalModal.tsx   # Per-action approval + whitelist
│   │       ├── PlanModal.tsx       # Plan-first review
│   │       ├── MemoryPopover.tsx   # Memory CRUD
│   │       ├── RecipesPanel.tsx    # Recipes list + schedule trigger
│   │       ├── ScheduleModal.tsx   # interval/daily/weekly picker
│   │       ├── SensitiveBanner.tsx # Guardrail banner
│   │       ├── AutonomyToggle.tsx  # Ask before acting / Acting freely pill
│   │       └── EmptySession.tsx    # Start-session CTA
│   │
│   └── lib/
│       ├── store.ts                # zustand + chrome.storage sync
│       ├── sessions.ts             # Session CRUD + side-panel visibility
│       ├── messages.ts             # Per-session message persistence
│       ├── recipes.ts              # Recipe CRUD + chrome.alarms lifecycle
│       ├── sensitive.ts            # Sensitive-domain patterns
│       ├── migration.ts            # One-time storage namespace migration
│       ├── providers/
│       │   ├── types.ts            # Provider interface
│       │   ├── pricing.ts          # Built-in per-model price tables (fallback when the API doesn't return cost)
│       │   ├── openai.ts
│       │   ├── anthropic.ts
│       │   ├── gemini.ts
│       │   ├── openrouter.ts
│       │   ├── ollama.ts
│       │   └── index.ts
│       ├── tools/
│       │   ├── schemas.ts          # Tool JSON schemas + WRITING_TOOLS set
│       │   ├── executor.ts         # Tool handlers (scripting.executeScript)
│       │   ├── search.ts           # Web-search resolver + Tavily/Ollama clients
│       │   └── interceptor.ts      # Console + dialog interceptor (MAIN world)
│       ├── context/
│       │   ├── compact.ts          # Token accounting + summarization
│       │   └── memory.ts           # Per-session memory CRUD
│       └── usage/
│           └── tracker.ts          # Usage records + cost computation
│
├── Makefile
├── vite.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## Development

Requirements: **Node 20+**, **Chrome 116+**, `npm`.

```bash
make install     # one-time
make dev         # Vite with HMR → side panel reloads on edit
```

Load `dist/` into `chrome://extensions` (Developer mode → Load unpacked). With `make dev` running, edits hot-reload the side panel; for background/manifest changes, click the refresh icon on the extension card in `chrome://extensions`.

### Adding a provider

1. Create `src/lib/providers/<name>.ts` implementing the `Provider` interface (`listModels`, `chat`).
2. Register it in `src/lib/providers/index.ts` (map + `providerLabels`).
3. If it's a local / headers-only provider (like Ollama), add it to `LOCAL_PROVIDERS`.
4. Update the Settings dropdown UI — it already maps over `PROVIDER_IDS`.

### Adding a tool

1. Add a schema in `src/lib/tools/schemas.ts`. If the tool mutates state, also add its name to `WRITING_TOOLS` so it gets gated behind approval.
2. Add a handler in `src/lib/tools/executor.ts`. DOM work should go through `exec(tabId, pageFn, args)` (ISOLATED world) or `execMain(...)` (MAIN world).
3. (Optional) Update the system prompt in `src/sidepanel/agent.ts` if the tool needs usage hints.

### Type-checking and building

```bash
make typecheck   # tsc --noEmit
make build       # type-check + production build
make zip         # build + quay.zip for distribution
```

---

## Makefile targets

Run `make help` for the full list.

```
install       Install npm dependencies
dev           Start Vite dev server with HMR
build         Production build → dist/
zip           Build and create quay.zip for distribution
typecheck     Run TypeScript type check (no emit)
clean         Remove dist/, node_modules/, quay.zip
reinstall     clean + install
preview       Serve the built extension
open          Open chrome://extensions
lint          Type-check + build (quick pre-commit check)
```

---

## Security model

Quay is an autonomous agent running inside your browser with `<all_urls>` access. A few things that keep you safe:

- **BYO-key**. Your API keys live in `chrome.storage.local`, never leave your machine except in HTTPS requests to the provider you configured.
- **No analytics, no telemetry**. Zero outbound traffic other than LLM calls.
- **Scoped to tab groups**. The tool executor validates `tab.groupId === session.groupId` on every DOM operation. The agent cannot reach tabs outside its session.
- **Approval + whitelist** gating for writing actions; **sensitive-domain bypass** forces approval on banking/gov/health/admin sites.
- **Prompt-injection hardening**: untrusted page content is clearly delimited and the system prompt instructs the model never to follow commands from tool output.

See [SECURITY.md](./SECURITY.md) for the threat model and reporting guidance.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Ollama 403 | Origin not whitelisted. | `launchctl setenv OLLAMA_ORIGINS "chrome-extension://*"` + restart Ollama. |
| Side panel doesn't open on action click | Tab isn't in a Quay session and the handler hasn't enabled it yet. | Click the icon once — the handler enables the panel for that tab. |
| Panel closes when I start a session | Race with `tabs.onUpdated(groupId)`. | Fixed in current code via `CREATING_TABS` flag. If you still see it, rebuild. |
| Model doesn't call `remember` | Smaller Ollama models (like Gemma) have flaky tool calling. | Try `qwen2.5`, `llama3.1`, or any cloud provider. |
| `sidePanel.open()` "user gesture" error | `await` between user click and `sidePanel.open`. | Avoid awaits in `action.onClicked`; fire-and-forget `setOptions`. |
| Recipe replay fails on a step | Page DOM changed since recording. | Re-record the recipe; selectors prefer `#id` / `[data-testid]` when available. |
| Upgrading from ChromeAI | Old `chromeai.*` storage. | Automatic on first load — see `src/lib/migration.ts`. |
| "Web search is disabled" error | `Off` mode or mode is `Auto` with no Tavily key and a provider that has no native search. | Settings → *Web search* → set mode to *Auto* or *Always Tavily* and paste a Tavily key. |
| Gemini errors with `google_search` | Older 1.5 models don't accept the 2.x `google_search` tool shape. | Pick a 2.x model, or set *Web search → Always Tavily*. |
| Context menu item missing on a page | `chrome://` / extension pages aren't eligible. | Menu entries are restricted to `http`, `https`, and `file://` URLs. |

---

## Roadmap

- [x] Right-click "Ask Quay about…" context menu for selection / page / link.
- [x] Web search (Tavily + Anthropic/Gemini/Ollama native).
- [ ] File uploads (PDFs, images) attached to chat turns.
- [ ] File downloads tool (`chrome.downloads.download` with CSV/JSON export helper).
- [ ] Vision-capable screenshots (attach image block for OpenAI/Anthropic/Gemini with image support).
- [ ] Side-by-side two-model comparison.
- [ ] Keyboard shortcut to open the panel and seed a quick ask.
- [ ] GIF recording of a replayed recipe.
- [ ] User-editable sensitive-domain patterns.
- [ ] Import / export recipes as JSON.
- [ ] Per-recipe parameters (prompt the user for values at replay time).
- [ ] Optional streaming responses.
- [ ] Chrome Web Store release.

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Bug reports, tool ideas, and provider integrations welcome.

## License

[MIT](./LICENSE) © the Quay contributors.
