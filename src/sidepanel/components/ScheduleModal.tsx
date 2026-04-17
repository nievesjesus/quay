import { useState } from "react";
import type { Recipe, RecipeSchedule } from "@/types";

interface Props {
  recipe: Recipe;
  onClose: () => void;
  onSave: (schedule: RecipeSchedule | null) => void;
}

type Mode = "none" | "interval" | "daily" | "weekly";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ScheduleModal({ recipe, onClose, onSave }: Props) {
  const [mode, setMode] = useState<Mode>(recipe.schedule?.type ?? "none");
  const [minutes, setMinutes] = useState(
    recipe.schedule?.type === "interval" ? recipe.schedule.minutes : 60,
  );
  const [hour, setHour] = useState(
    recipe.schedule && recipe.schedule.type !== "interval"
      ? recipe.schedule.hour
      : 9,
  );
  const [minute, setMinute] = useState(
    recipe.schedule && recipe.schedule.type !== "interval"
      ? recipe.schedule.minute
      : 0,
  );
  const [weekday, setWeekday] = useState(
    recipe.schedule?.type === "weekly" ? recipe.schedule.weekday : 1,
  );

  const noSession = !recipe.sessionId;

  const save = () => {
    if (mode === "none") return onSave(null);
    if (mode === "interval") return onSave({ type: "interval", minutes });
    if (mode === "daily") return onSave({ type: "daily", hour, minute });
    return onSave({ type: "weekly", weekday, hour, minute });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal plan-modal">
        <h3>Schedule: {recipe.name}</h3>
        {noSession ? (
          <p className="modal-sub" style={{ color: "var(--warn)" }}>
            This recipe has no session linked. Re-record it inside a session to
            enable scheduling.
          </p>
        ) : (
          <p className="modal-sub">
            The recipe will run headless at the time(s) below, against the
            session it was recorded in. You'll get a notification when done.
          </p>
        )}

        <div className="schedule-tabs">
          <button className={mode === "none" ? "on" : ""} onClick={() => setMode("none")}>
            Off
          </button>
          <button className={mode === "interval" ? "on" : ""} onClick={() => setMode("interval")}>
            Every N
          </button>
          <button className={mode === "daily" ? "on" : ""} onClick={() => setMode("daily")}>
            Daily
          </button>
          <button className={mode === "weekly" ? "on" : ""} onClick={() => setMode("weekly")}>
            Weekly
          </button>
        </div>

        {mode === "interval" ? (
          <div className="row">
            <label>Every</label>
            <input
              type="number"
              min={1}
              max={1440}
              value={minutes}
              onChange={(e) => setMinutes(Math.max(1, Number(e.target.value) || 1))}
            />
            <span className="hint">minutes</span>
          </div>
        ) : null}

        {mode === "daily" ? (
          <div className="row">
            <label>At</label>
            <input
              type="number"
              min={0}
              max={23}
              value={hour}
              onChange={(e) => setHour(clamp(Number(e.target.value), 0, 23))}
              style={{ maxWidth: 60 }}
            />
            <span className="hint">:</span>
            <input
              type="number"
              min={0}
              max={59}
              value={minute}
              onChange={(e) => setMinute(clamp(Number(e.target.value), 0, 59))}
              style={{ maxWidth: 60 }}
            />
          </div>
        ) : null}

        {mode === "weekly" ? (
          <>
            <div className="row">
              <label>Day</label>
              <select
                value={weekday}
                onChange={(e) => setWeekday(Number(e.target.value))}
              >
                {DAYS.map((d, i) => (
                  <option key={i} value={i}>{d}</option>
                ))}
              </select>
            </div>
            <div className="row">
              <label>At</label>
              <input
                type="number"
                min={0}
                max={23}
                value={hour}
                onChange={(e) => setHour(clamp(Number(e.target.value), 0, 23))}
                style={{ maxWidth: 60 }}
              />
              <span className="hint">:</span>
              <input
                type="number"
                min={0}
                max={59}
                value={minute}
                onChange={(e) => setMinute(clamp(Number(e.target.value), 0, 59))}
                style={{ maxWidth: 60 }}
              />
            </div>
          </>
        ) : null}

        {recipe.lastRunAt ? (
          <p className="hint" style={{ marginTop: 10 }}>
            Last run: {new Date(recipe.lastRunAt).toLocaleString()}
            {recipe.lastRunError ? (
              <span style={{ color: "var(--err)" }}> — {recipe.lastRunError}</span>
            ) : null}
          </p>
        ) : null}

        <div className="modal-actions">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            onClick={save}
            disabled={mode !== "none" && noSession}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}
