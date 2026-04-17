import { useEffect, useRef } from "react";
import { useActiveSession, useActiveMemory, useStore } from "@/lib/store";
import { deleteMemory, setMemory } from "@/lib/context/memory";

interface Props {
  onClose: () => void;
}

export default function MemoryPopover({ onClose }: Props) {
  const activeSession = useActiveSession();
  const memory = useActiveMemory();
  const refreshMemory = useStore((s) => s.refreshMemory);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    // defer to avoid closing from the opening click
    const t = setTimeout(() => document.addEventListener("mousedown", onDoc), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const onDelete = async (key: string) => {
    if (!activeSession) return;
    await deleteMemory(activeSession.id, key);
    await refreshMemory(activeSession.id);
  };

  const onClearAll = async () => {
    if (!activeSession) return;
    if (!memory.length) return;
    if (!confirm(`Delete all ${memory.length} memory entries in this session?`)) return;
    for (const e of memory) await deleteMemory(activeSession.id, e.key);
    await refreshMemory(activeSession.id);
  };

  const onEdit = async (key: string, currentValue: string) => {
    if (!activeSession) return;
    const next = prompt(`Edit "${key}":`, currentValue);
    if (next == null || next === currentValue) return;
    await setMemory(activeSession.id, key, next);
    await refreshMemory(activeSession.id);
  };

  return (
    <div className="mem-pop" ref={ref} role="dialog" aria-label="Memory">
      <div className="mem-pop-head">
        <span>Memory</span>
        <span className="mem-pop-count">{memory.length}</span>
      </div>
      {memory.length === 0 ? (
        <div className="mem-pop-empty">
          Nothing saved yet in this session. The model writes here automatically
          when it learns something reusable (profile, preferences, decisions).
        </div>
      ) : (
        <ul className="mem-pop-list">
          {memory.map((e) => (
            <li key={e.key}>
              <div className="mem-pop-row">
                <button
                  className="mem-pop-body"
                  onClick={() => onEdit(e.key, e.value)}
                  title="Click to edit"
                >
                  <strong>{e.key}</strong>
                  <span className="mem-pop-value">{e.value}</span>
                </button>
                <button
                  className="mem-pop-del"
                  onClick={() => onDelete(e.key)}
                  title="Delete this memory"
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {memory.length > 0 ? (
        <div className="mem-pop-foot">
          <button className="btn-ghost tiny" onClick={onClearAll}>
            Clear all
          </button>
        </div>
      ) : null}
    </div>
  );
}
