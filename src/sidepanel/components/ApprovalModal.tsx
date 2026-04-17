import { useMemo, useState } from "react";
import type { ToolCall } from "@/types";
import type { ApprovalDecision } from "@/sidepanel/agent";

interface Props {
  calls: ToolCall[];
  onDecide: (decision: ApprovalDecision) => void;
}

export default function ApprovalModal({ calls, onDecide }: Props) {
  const uniqueToolNames = useMemo(
    () => Array.from(new Set(calls.map((c) => c.name))),
    [calls],
  );
  const [alwaysAllow, setAlwaysAllow] = useState(false);

  const decide = (approved: boolean) => {
    onDecide({
      approved,
      alwaysAllowTools: approved && alwaysAllow ? uniqueToolNames : undefined,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal">
        <h3>Approve actions?</h3>
        <p className="modal-sub">Quay wants to run the following:</p>
        <ul className="approval-list">
          {calls.map((c) => (
            <li key={c.id}>
              <span className="tool-name">{c.name}</span>
              <code>{JSON.stringify(c.arguments)}</code>
            </li>
          ))}
        </ul>
        <label className="check always-allow">
          <input
            type="checkbox"
            checked={alwaysAllow}
            onChange={(e) => setAlwaysAllow(e.target.checked)}
          />
          Always allow{" "}
          <span className="always-allow-tools">
            {uniqueToolNames.join(", ")}
          </span>{" "}
          without asking
        </label>
        <div className="modal-actions">
          <button className="btn-ghost" onClick={() => decide(false)}>
            Deny
          </button>
          <button className="btn-primary" onClick={() => decide(true)}>
            Approve
          </button>
        </div>
      </div>
    </div>
  );
}
