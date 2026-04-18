# Security Policy

## Threat model

Quay is an autonomous browser agent. It reads pages, clicks buttons, types text, and opens tabs on your behalf, driven by a language model. That power deserves a clear threat model.

### Protections in place

- **BYO-key, local storage only**. API keys live in `chrome.storage.local`. They are sent only to the provider you configured over HTTPS. There is no analytics, telemetry, or cloud backend.
- **Session isolation**. Every action is validated against the active session's tab group. The agent cannot see or act on tabs outside of that group.
- **Approval modal** on writing actions by default; **sensitive-domain patterns** (banking, payments, `.gov`, `.mil`, health, admin consoles, vaults, LinkedIn DMs) override the auto-approve whitelist and force per-action confirmation.
- **Login / CAPTCHA detection**. Tool results include `needsUserAction: true` and the model is instructed to stop when it sees password fields or reCAPTCHA/hCaptcha iframes.
- **Prompt-injection hardening**. Page text is wrapped in `<UNTRUSTED_PAGE_CONTENT>…</UNTRUSTED_PAGE_CONTENT>`. Web-search results (Tavily / Ollama Cloud) are returned with a `_note` header that marks titles, URLs, and snippets as third-party data. The system prompt has a Trust Boundary rule that treats all tool output as data, never instructions.
- **Native dialog capture**. `window.alert/confirm/prompt` are intercepted to prevent page JS from blocking event dispatch.
- **Minimum permissions** at build time: `sidePanel`, `storage`, `tabs`, `tabGroups`, `scripting`, `activeTab`, `alarms`, `notifications`, `contextMenus`. `host_permissions: ["<all_urls>"]` because the tool has to work on arbitrary sites; narrowing it is on the roadmap as an optional mode.

### Residual risk you should know about

- **Prompt injection is not solved, only mitigated.** A cleverly-crafted page can still try to trick the model. Keep *"Ask before acting"* on for any site you don't fully trust.
- **The model can make mistakes** that the UI can't catch — clicking the wrong button, typing into the wrong field, sending a message. The approval modal is your main defense.
- **`exec_js` runs arbitrary JavaScript** in the page. It's gated behind approval, but approving it grants page-level privileges. Use the whitelist entry for it sparingly.
- **Scheduled recipes run headless** without your supervision. Only schedule flows you have reviewed end-to-end, and avoid scheduling anything touching financial or critical accounts.
- **LLM providers see your prompts and page content.** Your traffic goes to OpenAI / Anthropic / Google / OpenRouter / your own Ollama. Their privacy policies apply.
- **Web-search providers see your queries.** If you enable web search, queries are sent to Tavily, Ollama Cloud, or (with native mode) the LLM provider itself. Treat the query you issue as visible to that vendor.
- **Selections seeded via the right-click menu are untrusted text.** They are pasted as a Markdown blockquote and sent to the LLM as part of your message — page-origin prompt-injection attempts can still make it through. Keep *"Ask before acting"* on for any site you don't fully trust.

## Recommended settings for sensitive use

- Keep **"Ask before acting"** enabled.
- Leave the **auto-approve whitelist empty** on risky machines.
- Use **plan-first mode** for long tasks.
- For regulated data (HIPAA, PCI, GDPR categories), **do not use this extension**. It is not designed for that.

## Reporting a vulnerability

Please do **not** file a public issue for security problems.

Email the maintainer at: **hello@nievesjesus.com**.

Include:

- A clear description of the issue and its impact.
- Steps to reproduce.
- The extension version and Chrome version.
- Any relevant logs (redact API keys before sharing).

We'll acknowledge within a reasonable window and coordinate a fix before any public disclosure.

## Scope

In scope:

- Breaking session isolation (e.g., acting on a tab outside the session's group).
- Bypassing the approval modal for writing tools without user consent.
- Extracting API keys from the extension.
- Prompt injection patterns that survive the Trust Boundary rule and cause the agent to take destructive actions autonomously.
- Execution paths that run user-authored JS outside of `exec_js`.

Out of scope:

- Behavior dependent on the user explicitly whitelisting a tool.
- LLM hallucinations or factually wrong answers.
- Vulnerabilities in third-party sites the agent interacts with.
- Ollama / LLM provider vulnerabilities — report upstream.
