import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import {
  deleteRecipe,
  formatSchedule,
  renameRecipe,
  setRecipeSchedule,
} from "@/lib/recipes";
import { replayRecipe } from "@/sidepanel/agent";
import type { Recipe } from "@/types";
import ScheduleModal from "./ScheduleModal";

interface Props {
  onClose: () => void;
}

export default function RecipesPanel({ onClose }: Props) {
  const recipes = useStore((s) => s.recipes);
  const appendMessage = useStore((s) => s.appendMessage);
  const setRunning = useStore((s) => s.setRunning);
  const running = useStore((s) => s.running);
  const activeSessionId = useStore((s) => s.activeSessionId);
  const [replaying, setReplaying] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState<Recipe | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const t = setTimeout(() => document.addEventListener("mousedown", onDoc), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const list = Object.values(recipes).sort((a, b) => b.updatedAt - a.updatedAt);

  const onRun = async (r: Recipe) => {
    if (!activeSessionId) return;
    setReplaying(r.id);
    setRunning(true);
    await appendMessage(
      {
        id: crypto.randomUUID(),
        role: "system",
        content: `▶️ Replaying recipe: **${r.name}** (${r.steps.length} steps)`,
        createdAt: Date.now(),
      },
      activeSessionId,
    );
    try {
      await replayRecipe(r, {
        onStep: async (i, step, result) => {
          await appendMessage(
            {
              id: crypto.randomUUID(),
              role: "tool",
              content: "",
              toolResult: {
                toolCallId: `replay-${i}`,
                name: step.toolName,
                content: result.content,
                isError: result.isError,
              },
              createdAt: Date.now(),
            },
            activeSessionId,
          );
        },
      });
      await appendMessage(
        {
          id: crypto.randomUUID(),
          role: "system",
          content: `✅ Recipe **${r.name}** finished.`,
          createdAt: Date.now(),
        },
        activeSessionId,
      );
    } catch (err) {
      await appendMessage(
        {
          id: crypto.randomUUID(),
          role: "system",
          content: `⚠️ Replay failed: ${err instanceof Error ? err.message : String(err)}`,
          createdAt: Date.now(),
        },
        activeSessionId,
      );
    } finally {
      setRunning(false);
      setReplaying(null);
      onClose();
    }
  };

  const onRename = async (r: Recipe) => {
    const next = prompt(`Rename "${r.name}":`, r.name);
    if (next && next !== r.name) await renameRecipe(r.id, next);
  };

  return (
    <div className="mem-pop" ref={ref} role="dialog" aria-label="Recipes">
      <div className="mem-pop-head">
        <span>Recipes</span>
        <span className="mem-pop-count">{list.length}</span>
      </div>
      {list.length === 0 ? (
        <div className="mem-pop-empty">
          No recipes yet. Click <strong>● Record</strong> in the toolbar, run a
          workflow, then save it here. You can replay it later with one click.
        </div>
      ) : (
        <ul className="mem-pop-list">
          {list.map((r) => (
            <li key={r.id}>
              <div className="mem-pop-row">
                <button
                  className="mem-pop-body"
                  onClick={() => onRun(r)}
                  disabled={running || !activeSessionId}
                  title="Run recipe"
                >
                  <strong>
                    {replaying === r.id ? "▶ running…" : `▶ ${r.name}`}
                  </strong>
                  <span className="mem-pop-value">
                    {r.steps.length} step{r.steps.length === 1 ? "" : "s"}
                    {r.schedule ? ` · ⏰ ${formatSchedule(r.schedule)}` : ""}
                    {r.description ? ` · ${r.description}` : ""}
                  </span>
                </button>
                <button
                  className={`mem-pop-del ${r.schedule ? "scheduled" : ""}`}
                  onClick={() => setScheduling(r)}
                  title={r.schedule ? `Scheduled (${formatSchedule(r.schedule)})` : "Schedule"}
                >
                  ⏰
                </button>
                <button
                  className="mem-pop-del"
                  onClick={() => onRename(r)}
                  title="Rename"
                >
                  ✎
                </button>
                <button
                  className="mem-pop-del"
                  onClick={async () => {
                    if (confirm(`Delete recipe "${r.name}"?`)) {
                      await deleteRecipe(r.id);
                    }
                  }}
                  title="Delete"
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {scheduling ? (
        <ScheduleModal
          recipe={scheduling}
          onClose={() => setScheduling(null)}
          onSave={async (schedule) => {
            await setRecipeSchedule(scheduling.id, schedule);
            setScheduling(null);
          }}
        />
      ) : null}
    </div>
  );
}
