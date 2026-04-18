# Contributing to Quay

Thanks for considering a contribution. This is a small, focused codebase — a few conventions keep it that way.

## Getting set up

```bash
git clone <your-fork> quay
cd quay
make install
make dev
```

Load `dist/` as an unpacked extension (`chrome://extensions` → Developer mode → Load unpacked). With `make dev` running, the side panel auto-reloads on edit. Background/manifest changes require clicking the refresh icon on the extension card.

Before a commit:

```bash
make lint        # typecheck + build
```

## Scope of contributions we especially welcome

- **New LLM providers**. Drop a `src/lib/providers/<name>.ts` that implements the `Provider` interface (`listModels`, `chat`) and register it in `src/lib/providers/index.ts`. If the provider has a native web search feature, wire it into the request when `req.nativeWebSearch` is set (see `anthropic.ts` / `gemini.ts`).
- **New autonomous tools**. Add a schema to `src/lib/tools/schemas.ts` (mark as writing in `WRITING_TOOLS` if it mutates state), add a handler in `src/lib/tools/executor.ts`, and update the system prompt in `src/sidepanel/agent.ts` if it needs usage hints.
- **New web-search backends**. Add a client in `src/lib/tools/search.ts` and extend `resolveWebSearchSource` / the Settings UI. Keep the same `SearchResponse` shape so the `web_search` handler stays provider-agnostic.
- **Sensitive-domain patterns**. Expand the list in `src/lib/sensitive.ts`.
- **Recipe improvements**. Better selectors, replay robustness, import/export.
- **Docs and examples**.

## Code style

- **TypeScript strict**. No `any` unless unavoidable at an external boundary; prefer `unknown` + narrowing.
- **Functional React**. Hooks + zustand. No class components.
- **State in zustand**, persistence via `chrome.storage.local` with `onChanged` re-hydration. Avoid local `useState` for anything that should survive a panel close.
- **Module-level functions over classes** for plain logic. Handlers in `executor.ts` and providers are good reference.
- **No comments unless the reason isn't obvious from the code**. Prefer clear names. Comments should capture *why*, not *what*.
- **No telemetry**. This extension has none and should stay that way.

## Tool authoring checklist

When you add a tool, check:

1. **World**: DOM reads without side effects → `ISOLATED`. Things that need to touch the page's real `console` / `alert` or eval user code in the page context → `MAIN` (via `execMain`).
2. **Stateless page-fn**: the function passed to `chrome.scripting.executeScript` must be serializable. It cannot close over variables from the module — pass everything via `args`.
3. **Selectors over indexes** for anything that might end up in a recipe. Return a `selector` field from the page fn so recording can capture it.
4. **JSON-serializable results**. Tool results round-trip through `JSON.stringify`; don't return functions, DOM nodes, or circular structures.
5. **Untrusted output**: if your tool returns page-derived strings that the model might confuse with instructions, wrap them with `<UNTRUSTED_PAGE_CONTENT>…</UNTRUSTED_PAGE_CONTENT>` or use the `wrapUntrusted` helper.
6. **WRITING_TOOLS**: if the tool mutates anything (DOM, tabs, storage, network), add its name so it flows through approval + sensitive-domain gating.

## Commit and PR

- **Branch** off `main`, push to your fork, open a PR.
- **One concern per PR**. A provider addition and a UI overhaul should be separate PRs.
- **Describe the user-facing change**. If it's internal, say so.
- **Screenshots or a short GIF** for UI changes go a long way.

## Testing

There's no automated test suite yet (ideas welcome). For now, manual checks:

- **Type-check** passes (`make typecheck`).
- **Build** passes (`make build`).
- Load into Chrome, exercise the path that changed:
  - New tool → call it explicitly from a prompt and expand the chip to see the result.
  - New provider → Fetch models + send a turn with a tool call.
  - Recipe change → record a short flow, reopen, replay.
  - Schedule change → set a 1-minute interval and wait for the notification.

## Reporting bugs / security

- **Bugs**: open an issue with repro steps and the exact Chrome + extension version. Include console logs from both the side panel (right-click → Inspect) and the service worker (`chrome://extensions` → service worker → Inspect).
- **Security**: see [SECURITY.md](./SECURITY.md). Do not open public issues for security reports; email the maintainer (address in SECURITY.md).

## Code of conduct

Be respectful. Assume good faith. Disagreements are fine — attacks are not.

---

Thanks for helping make this better.
