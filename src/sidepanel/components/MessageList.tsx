import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ChatMessage, ToolCall, ToolResult } from "@/types";

interface Props {
  messages: ChatMessage[];
}

interface ResolvedCall {
  call: ToolCall;
  result: ToolResult | null;
}

type DisplayItem =
  | { kind: "user"; id: string; text: string }
  | { kind: "assistant"; id: string; text: string; tokens?: ChatMessage["tokens"] }
  | {
      kind: "tools";
      id: string;
      text?: string;
      calls: ResolvedCall[];
      tokens?: ChatMessage["tokens"];
    }
  | { kind: "system"; id: string; text: string; compacted?: boolean };

function buildItems(messages: ChatMessage[]): DisplayItem[] {
  const out: DisplayItem[] = [];
  const resultsById = new Map<string, ToolResult>();
  for (const m of messages) {
    if (m.role === "tool" && m.toolResult) resultsById.set(m.toolResult.toolCallId, m.toolResult);
  }

  for (const m of messages) {
    if (m.role === "user") {
      out.push({ kind: "user", id: m.id, text: m.content || "" });
      continue;
    }
    if (m.role === "system") {
      out.push({ kind: "system", id: m.id, text: m.content, compacted: m.compacted });
      continue;
    }
    if (m.role === "tool") continue; // merged into tools
    if (m.role === "assistant") {
      if (m.toolCalls?.length) {
        const calls: ResolvedCall[] = m.toolCalls.map((c) => ({
          call: c,
          result: resultsById.get(c.id) ?? null,
        }));
        out.push({
          kind: "tools",
          id: m.id,
          text: m.content || undefined,
          calls,
          tokens: m.tokens,
        });
      } else if (m.content) {
        out.push({ kind: "assistant", id: m.id, text: m.content, tokens: m.tokens });
      }
    }
  }
  return out;
}

export default function MessageList({ messages }: Props) {
  const items = useMemo(() => buildItems(messages), [messages]);
  return (
    <div className="msg-list">
      {items.map((it) => {
        switch (it.kind) {
          case "user":
            return <UserBubble key={it.id} text={it.text} />;
          case "assistant":
            return <AssistantBubble key={it.id} text={it.text} tokens={it.tokens} />;
          case "system":
            return <SystemLine key={it.id} text={it.text} compacted={!!it.compacted} />;
          case "tools":
            return <ToolsStep key={it.id} text={it.text} calls={it.calls} tokens={it.tokens} />;
        }
      })}
    </div>
  );
}

function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node: _n, ...props }) => (
            <a {...props} target="_blank" rel="noreferrer noopener" />
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="bubble user">
      <div className="bubble-body">
        <Markdown text={text} />
      </div>
    </div>
  );
}

function AssistantBubble({ text, tokens }: { text: string; tokens?: ChatMessage["tokens"] }) {
  return (
    <div className="bubble assistant">
      <div className="bubble-body">
        <Markdown text={text} />
        {tokens ? (
          <div className="bubble-meta">
            {tokens.input} in · {tokens.output} out
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SystemLine({ text, compacted }: { text: string; compacted: boolean }) {
  return (
    <div className={`sysline ${compacted ? "compacted" : ""}`}>
      <Markdown text={text} />
    </div>
  );
}

function ToolsStep({
  text,
  calls,
  tokens,
}: {
  text?: string;
  calls: ResolvedCall[];
  tokens?: ChatMessage["tokens"];
}) {
  return (
    <div className="tool-step">
      {text ? (
        <div className="tool-step-text">
          <Markdown text={text} />
        </div>
      ) : null}
      <div className="chips">
        {calls.map(({ call, result }) => (
          <ToolChip key={call.id} call={call} result={result} />
        ))}
      </div>
      {tokens ? (
        <div className="tool-step-meta">
          {tokens.input} in · {tokens.output} out
        </div>
      ) : null}
    </div>
  );
}

const TOOL_ICONS: Record<string, string> = {
  read_page: "☰",
  list_clickables: "▤",
  click_element: "▸",
  type_text: "⌨",
  scroll: "↓",
  screenshot: "◨",
  open_tab: "+",
  switch_tab: "⇄",
  close_tab: "✕",
  list_session_tabs: "◫",
  remember: "★",
  forget: "☓",
  list_memory: "◈",
  wait: "⏱",
  wait_for: "⏳",
  hover: "⊙",
  press_key: "⏎",
  exec_js: "ƒ",
  extract_structured: "⊞",
  web_search: "⌕",
  do_sequence: "⛓",
  fill_form: "▦",
};

function summarizeCall(call: ToolCall): string {
  const a = (call.arguments ?? {}) as Record<string, unknown>;
  switch (call.name) {
    case "open_tab":
      return shortUrl(String(a.url ?? ""));
    case "switch_tab":
    case "close_tab":
      return `#${a.tabId}`;
    case "click_element":
      return `#${a.index}`;
    case "type_text":
      return `#${a.index}: "${truncate(String(a.text ?? ""), 24)}"`;
    case "scroll":
      return `${a.dy}px`;
    case "remember":
      return `${String(a.key ?? "")}`;
    case "forget":
      return `${String(a.key ?? "")}`;
    case "wait":
      return `${a.ms}ms`;
    case "read_page":
      return a.includeLinks ? "with links" : "";
    case "list_clickables":
      return a.limit ? `limit ${a.limit}` : "";
    case "wait_for":
      return truncate(
        String(a.selector ?? a.textContains ?? ""),
        28,
      );
    case "do_sequence":
      return Array.isArray(a.actions) ? `${a.actions.length} steps` : "";
    case "fill_form":
      return Array.isArray(a.fields) ? `${a.fields.length} fields` : "";
    default:
      return "";
  }
}

/** True when a click_element result reports it changed nothing on the page. */
function isNoOpClick(call: ToolCall, result: ToolResult | null): boolean {
  if (!result || result.isError || call.name !== "click_element") return false;
  try {
    const parsed = JSON.parse(result.content) as { ok?: boolean; changed?: boolean };
    return parsed.ok === true && parsed.changed === false;
  } catch {
    return false;
  }
}

function ToolChip({ call, result }: { call: ToolCall; result: ToolResult | null }) {
  const [open, setOpen] = useState(false);
  const icon = TOOL_ICONS[call.name] ?? "⚙";
  const summary = summarizeCall(call);
  const state = result ? (result.isError ? "err" : "ok") : "run";
  const noOp = isNoOpClick(call, result);

  return (
    <div className={`chip state-${state}`}>
      <button className="chip-head" onClick={() => setOpen((v) => !v)}>
        <span className="chip-state" aria-hidden>
          {state === "ok" ? "✓" : state === "err" ? "!" : "…"}
        </span>
        <span className="chip-icon" aria-hidden>
          {icon}
        </span>
        <span className="chip-name">{call.name}</span>
        {summary ? <span className="chip-summary">{summary}</span> : null}
        {noOp ? (
          <span className="chip-badge" title="The click ran but nothing on the page changed.">
            no change
          </span>
        ) : null}
        <span className="chip-chev">{open ? "▾" : "▸"}</span>
      </button>
      {open ? (
        <div className="chip-body">
          <div className="chip-section">
            <div className="chip-label">arguments</div>
            <pre>{JSON.stringify(call.arguments, null, 2)}</pre>
          </div>
          {result ? (
            <div className="chip-section">
              <div className="chip-label">
                result{result.isError ? " (error)" : ""}
              </div>
              <pre>{prettyJson(result.content)}</pre>
            </div>
          ) : (
            <div className="chip-section">
              <em className="chip-pending">running…</em>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function prettyJson(s: string): string {
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}

function shortUrl(u: string): string {
  if (!u) return "";
  try {
    const url = new URL(u);
    const path = url.pathname === "/" ? "" : url.pathname;
    const short = `${url.hostname}${truncate(path, 36)}`;
    return short;
  } catch {
    return truncate(u, 48);
  }
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
