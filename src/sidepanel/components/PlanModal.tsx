import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Props {
  plan: string;
  onDecide: (approved: boolean) => void;
}

export default function PlanModal({ plan, onDecide }: Props) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal plan-modal">
        <h3>📋 Review the plan</h3>
        <p className="modal-sub">The agent proposes the following before acting.</p>
        <div className="plan-body md">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{plan}</ReactMarkdown>
        </div>
        <div className="modal-actions">
          <button className="btn-ghost" onClick={() => onDecide(false)}>
            Cancel
          </button>
          <button className="btn-primary" onClick={() => onDecide(true)}>
            Approve & run
          </button>
        </div>
      </div>
    </div>
  );
}
