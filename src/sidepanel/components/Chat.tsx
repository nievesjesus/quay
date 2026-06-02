import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  useStore,
  useActiveMessages,
  useActiveMemory,
  useActiveSession,
} from "@/lib/store";
import {
  createSessionFromActiveTab,
  manualCompact,
  runTurn,
  startRecording,
  stopRecording,
  type ApprovalDecision,
} from "@/sidepanel/agent";
import { createRecipe } from "@/lib/recipes";
import MessageList from "./MessageList";
import ApprovalModal from "./ApprovalModal";
import AutonomyToggle from "./AutonomyToggle";
import PlanFirstToggle from "./PlanFirstToggle";
import VisionToggle from "./VisionToggle";
import UsageBar from "./UsageBar";
import EmptySession from "./EmptySession";
import MemoryPopover from "./MemoryPopover";
import { IconTag, IconListChecks, IconRecord } from "./Icons";
import PlanModal from "./PlanModal";
import RecipesPanel from "./RecipesPanel";
import SensitiveBanner from "./SensitiveBanner";
import type { ChatMessage, ToolCall } from "@/types";
import { getUsage } from "@/lib/usage/tracker";

function actionLabel(call: ToolCall): string {
  const a = (call.arguments ?? {}) as Record<string, unknown>;
  const target =
    typeof a.index === "number"
      ? `#${a.index}`
      : typeof a.selector === "string"
        ? a.selector
        : "";
  switch (call.name) {
    case "read_page":
      return "Reading the page…";
    case "list_clickables":
      return "Scanning interactive elements…";
    case "click_element":
      return `Clicking ${target}…`;
    case "type_text":
      return `Typing into ${target}…`;
    case "hover":
      return `Hovering ${target}…`;
    case "press_key":
      return `Pressing ${String(a.key ?? "key")}…`;
    case "scroll":
      return "Scrolling…";
    case "screenshot":
      return "Taking a screenshot…";
    case "open_tab":
      return "Opening a tab…";
    case "switch_tab":
      return "Switching tab…";
    case "close_tab":
      return "Closing a tab…";
    case "extract_structured":
      return "Extracting data…";
    case "exec_js":
      return "Running a script…";
    case "get_console_logs":
      return "Reading console logs…";
    case "web_search":
      return `Searching the web${a.query ? `: ${String(a.query)}` : ""}…`;
    case "wait_for":
      return "Waiting for the page…";
    case "wait":
      return "Waiting…";
    case "do_sequence":
      return "Running a sequence of actions…";
    case "fill_form":
      return "Filling the form…";
    case "remember":
      return "Saving to memory…";
    default:
      return `Running ${call.name}…`;
  }
}

export default function Chat() {
  const messages = useActiveMessages();
  const activeSession = useActiveSession();
  const memory = useActiveMemory();
  const settings = useStore((s) => s.settings);
  const running = useStore((s) => s.running);
  const setRunning = useStore((s) => s.setRunning);
  const appendMessage = useStore((s) => s.appendMessage);
  const clearMessages = useStore((s) => s.clearMessages);
  const setUsage = useStore((s) => s.setUsage);
  const setActiveSession = useStore((s) => s.setActiveSession);

  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [action, setAction] = useState<ToolCall | null>(null);
  const [showMemory, setShowMemory] = useState(false);
  const [showRecipes, setShowRecipes] = useState(false);
  const recording = useStore((s) => s.recording);
  const setRecording = useStore((s) => s.setRecording);
  const [approval, setApproval] = useState<{
    calls: ToolCall[];
    resolve: (v: ApprovalDecision) => void;
  } | null>(null);
  const [planReview, setPlanReview] = useState<{
    plan: string;
    resolve: (v: boolean) => void;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const pendingInput = useStore((s) => s.pendingInput);
  const setPendingInput = useStore((s) => s.setPendingInput);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
    el.scrollTop = el.scrollHeight;
  }, [input]);

  useEffect(() => {
    if (!pendingInput) return;
    setInput((prev) => (prev ? `${prev}\n\n${pendingInput}` : pendingInput));
    setPendingInput(null);
    queueMicrotask(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }, [pendingInput, setPendingInput]);

  const providerReady =
    !!settings.activeProvider &&
    !!settings.providers[settings.activeProvider!]?.model;
  const canSend = !running && input.trim().length > 0 && providerReady && !!activeSession;

  const onStartSession = async () => {
    setStarting(true);
    setError(null);
    try {
      const s = await createSessionFromActiveTab();
      await setActiveSession(s.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setStarting(false);
    }
  };

  const onSend = async () => {
    if (!canSend || !activeSession) return;
    const text = input;
    setInput("");
    setError(null);
    setRunning(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await runTurn(text, {
        onMessage: async (m: ChatMessage, sessionId: string) => {
          await appendMessage(m, sessionId);
        },
        onUsage: async () => {
          const u = await getUsage();
          setUsage(u.records);
        },
        onApprovalNeeded: (calls) =>
          new Promise<ApprovalDecision>((resolve) => setApproval({ calls, resolve })),
        onPlanProposed: (plan) =>
          new Promise<boolean>((resolve) => setPlanReview({ plan, resolve })),
        onAction: (call) => setAction(call),
        signal: ctrl.signal,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      abortRef.current = null;
      setRunning(false);
      setAction(null);
    }
  };

  const onToggleRecording = async () => {
    if (recording) {
      const steps = stopRecording();
      setRecording(false);
      if (steps.length === 0) {
        setError("Nothing recorded — run a task while recording is on.");
        return;
      }
      const name = prompt(
        `Save recipe (${steps.length} step${steps.length === 1 ? "" : "s"}). Name?`,
        activeSession?.title ? `Recipe from "${activeSession.title}"` : "My recipe",
      );
      if (!name) return;
      await createRecipe(name, steps, undefined, activeSession?.id);
    } else {
      startRecording();
      setRecording(true);
    }
  };

  const onStop = () => {
    abortRef.current?.abort();
    if (approval) {
      approval.resolve({ approved: false });
      setApproval(null);
    }
    if (planReview) {
      planReview.resolve(false);
      setPlanReview(null);
    }
  };

  const onCompact = async () => {
    setError(null);
    setRunning(true);
    try {
      const { before, after } = await manualCompact();
      await appendMessage({
        id: crypto.randomUUID(),
        role: "system",
        content: `Context compacted: ${before} → ${after} tokens.`,
        createdAt: Date.now(),
        compacted: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  if (!activeSession) {
    return <EmptySession starting={starting} error={error} onStart={onStartSession} />;
  }

  return (
    <div className="chat">
      <div className="chat-toolbar">
        <div className="mem-btn-wrap">
          <button
            className={`btn-ghost btn-icon ${showMemory ? "on" : ""}`}
            onClick={() => setShowMemory((v) => !v)}
            title="Facts Quay has saved for this session (role, preferences, URLs, decisions)."
          >
            <IconTag />
            <span>Memory</span>
            {memory.length ? <span className="mem-btn-count">{memory.length}</span> : null}
          </button>
          {showMemory ? <MemoryPopover onClose={() => setShowMemory(false)} /> : null}
        </div>
        <div className="mem-btn-wrap">
          <button
            className={`btn-ghost btn-icon ${showRecipes ? "on" : ""}`}
            onClick={() => setShowRecipes((v) => !v)}
            title="Saved step-by-step workflows you can replay or schedule."
          >
            <IconListChecks />
            <span>Recipes</span>
          </button>
          {showRecipes ? <RecipesPanel onClose={() => setShowRecipes(false)} /> : null}
        </div>
        <button
          className={`btn-ghost btn-icon ${recording ? "recording" : ""}`}
          onClick={onToggleRecording}
          title={
            recording
              ? "Stop and save everything you did into a replayable recipe."
              : "Start capturing each action as a step to save as a recipe."
          }
        >
          <IconRecord filled={recording} />
          <span>{recording ? "Recording" : "Record"}</span>
        </button>
        <button className="btn-ghost" disabled={running || !messages.length} onClick={onCompact}>
          Compact
        </button>
        <button className="btn-ghost" disabled={running || !messages.length} onClick={() => clearMessages()}>
          Clear
        </button>
      </div>

      <SensitiveBanner />

      <div className="messages" ref={listRef}>
        {messages.length === 0 && !running ? (
          <div className="empty">
            <p>
              Session <strong>{activeSession.title}</strong>. Ask anything about the current page, or
              give an autonomous task.
            </p>
            <ul>
              <li>“Summarize this article.”</li>
              <li>“Open the docs in a new tab and find the rate limit.”</li>
              <li>“Take a screenshot and describe the layout.”</li>
            </ul>
          </div>
        ) : (
          <MessageList messages={messages} />
        )}
        {running ? (
          <div className="thinking">
            <span className="thinking-dots"><span>·</span><span>·</span><span>·</span></span>
            <span>{action ? actionLabel(action) : "Working…"}</span>
          </div>
        ) : null}
      </div>

      {error ? <div className="error">{error}</div> : null}

      <div className="composer">
        <div className="composer-inner">
          <textarea
            ref={textareaRef}
            placeholder={
              !providerReady
                ? "Configure a provider in Settings →"
                : "How can I help you today?"
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
            rows={2}
            style={{ height: "auto" }}
          />
          <div className="composer-row">
            <div className="composer-row-left">
              <AutonomyToggle />
              <PlanFirstToggle />
              <VisionToggle />
            </div>
            {running ? (
              <button className="btn-stop" onClick={onStop} title="Stop">
                <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden>
                  <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />
                </svg>
              </button>
            ) : (
              <button
                className="btn-send"
                onClick={onSend}
                disabled={!canSend}
                title="Send"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden>
                  <path
                    d="M12 4 L12 20 M5 11 L12 4 L19 11"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      <UsageBar />

      {approval ? (
        <ApprovalModal
          calls={approval.calls}
          onDecide={(decision) => {
            approval.resolve(decision);
            setApproval(null);
          }}
        />
      ) : null}

      {planReview ? (
        <PlanModal
          plan={planReview.plan}
          onDecide={(approved) => {
            planReview.resolve(approved);
            setPlanReview(null);
          }}
        />
      ) : null}
    </div>
  );
}
