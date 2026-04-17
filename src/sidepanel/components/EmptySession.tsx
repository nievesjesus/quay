interface Props {
  starting: boolean;
  error: string | null;
  onStart: () => void;
}

export default function EmptySession({ starting, error, onStart }: Props) {
  return (
    <div className="empty-wrap">
      <div className="empty-card">
        <div className="empty-art" aria-hidden>
          <StackedTabs />
        </div>

        <h2 className="empty-title">Start here</h2>
        <p className="empty-sub">
          Pick this tab and I'll keep our work together.
          Any pages I open, any context we build, stays in one tidy group.
        </p>

        <button
          className="btn-primary empty-cta"
          onClick={onStart}
          disabled={starting}
        >
          {starting ? "Starting…" : "Start session on this tab"}
        </button>

        {error ? <div className="empty-error">{error}</div> : null}

        <ul className="empty-features">
          <li>
            <span className="ef-icon" aria-hidden>◈</span>
            <span>
              <strong>Memory</strong>
              <em>per session</em>
            </span>
          </li>
          <li>
            <span className="ef-icon" aria-hidden>◫</span>
            <span>
              <strong>Tabs</strong>
              <em>kept grouped</em>
            </span>
          </li>
          <li>
            <span className="ef-icon" aria-hidden>◐</span>
            <span>
              <strong>Context</strong>
              <em>auto-compacted</em>
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}

function StackedTabs() {
  return (
    <svg
      viewBox="0 0 160 128"
      width="160"
      height="128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary-strong)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--primary-strong)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* soft background glow */}
      <ellipse cx="80" cy="100" rx="64" ry="16" fill="url(#glow)" />

      {/* card 3 (back) */}
      <rect
        x="22" y="46" width="88" height="58" rx="10"
        fill="var(--panel-2)"
        stroke="var(--border)"
      />
      <line x1="34" y1="58" x2="74" y2="58" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" />
      <line x1="34" y1="66" x2="62" y2="66" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" opacity="0.6" />

      {/* card 2 (mid) */}
      <rect
        x="36" y="36" width="92" height="60" rx="10"
        fill="var(--panel)"
        stroke="var(--border)"
      />
      <line x1="48" y1="50" x2="94" y2="50" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" />
      <line x1="48" y1="58" x2="82" y2="58" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <line x1="48" y1="66" x2="90" y2="66" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" opacity="0.4" />

      {/* card 1 (front, highlighted) */}
      <rect
        x="50" y="26" width="96" height="64" rx="10"
        fill="var(--panel-3)"
        stroke="color-mix(in oklab, var(--primary-strong) 40%, var(--border))"
        strokeWidth="1.2"
      />
      <circle cx="60" cy="36" r="2" fill="var(--muted)" opacity="0.5" />
      <circle cx="66" cy="36" r="2" fill="var(--muted)" opacity="0.5" />
      <circle cx="72" cy="36" r="2" fill="var(--muted)" opacity="0.5" />
      <line x1="62" y1="54" x2="134" y2="54" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <line x1="62" y1="62" x2="118" y2="62" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <line x1="62" y1="70" x2="128" y2="70" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <line x1="62" y1="78" x2="100" y2="78" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" opacity="0.2" />

      {/* sparkle */}
      <g transform="translate(128, 18)">
        <path
          d="M0 -11 L2.2 -2.2 L11 0 L2.2 2.2 L0 11 L-2.2 2.2 L-11 0 L-2.2 -2.2 Z"
          fill="var(--primary-strong)"
        />
        <path
          d="M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1 Z"
          fill="var(--primary)"
          opacity="0.9"
        />
      </g>

      {/* small sparkle */}
      <g transform="translate(30, 20)" opacity="0.6">
        <path
          d="M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1 Z"
          fill="var(--primary-strong)"
        />
      </g>

      {/* tiny dot */}
      <circle cx="18" cy="56" r="1.8" fill="var(--primary-strong)" opacity="0.5" />
    </svg>
  );
}
