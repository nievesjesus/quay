import logoWhite from "../../../assets/logo-horizontal-white.svg?url";

interface Props {
  starting: boolean;
  error: string | null;
  onStart: () => void;
}

export default function EmptySession({ starting, error, onStart }: Props) {
  return (
    <div className="empty-wrap">
      <div className="empty-card">
        <img
          className="empty-logo"
          src={logoWhite}
          alt="Quay"
          aria-hidden
        />

        <h2 className="empty-title">Chat with this page</h2>
        <p className="empty-sub">
          Ask questions about the current tab, or let Quay browse for you.
          Bring your own key — OpenAI, Anthropic, Gemini, OpenRouter — or
          run it fully local with Ollama.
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
            <span className="ef-icon" aria-hidden>◇</span>
            <span>
              <strong>BYO-LLM</strong>
              <em>cloud or local</em>
            </span>
          </li>
          <li>
            <span className="ef-icon" aria-hidden>◈</span>
            <span>
              <strong>Memory</strong>
              <em>per session</em>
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
