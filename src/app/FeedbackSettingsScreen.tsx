import type { CompiledWhatsNew } from '../contract/index.ts';
import { FeedbackOutboxPanel } from '../feedback/index.ts';
import type { FeedbackStoreAdapter } from '../feedback/index.ts';

export interface FeedbackSettingsScreenProps {
  store: FeedbackStoreAdapter;
  whatsNew: CompiledWhatsNew;
  draftPat: string;
  draftOwner: string;
  draftRepo: string;
  draftCropDefault: boolean;
  hasSavedPat: boolean;
  pendingFeedbackCount: number;
  statusMessage: string;
  errorMessage: string;
  onDraftPatChange: (value: string) => void;
  onDraftOwnerChange: (value: string) => void;
  onDraftRepoChange: (value: string) => void;
  onToggleCropDefault: () => void;
  onSave: () => void;
  onBack: () => void;
}

export function FeedbackSettingsScreen({
  store,
  whatsNew,
  draftPat,
  draftOwner,
  draftRepo,
  draftCropDefault,
  hasSavedPat,
  pendingFeedbackCount,
  statusMessage,
  errorMessage,
  onDraftPatChange,
  onDraftOwnerChange,
  onDraftRepoChange,
  onToggleCropDefault,
  onSave,
  onBack,
}: FeedbackSettingsScreenProps) {
  return (
    <main className="screen" data-testid="feedback-settings-screen">
      <header className="lesson-topbar">
        <button
          type="button"
          className="btn btn-ghost"
          data-testid="feedback-settings-back"
          onClick={onBack}
        >
          × back
        </button>
        <h1 className="app-title" style={{ flex: 1, textAlign: 'center', fontSize: '1.1rem' }}>
          feedback
        </h1>
        {pendingFeedbackCount > 0 ? (
          <span className="badge badge-warn">{`! ${pendingFeedbackCount} queued`}</span>
        ) : hasSavedPat ? (
          <span className="badge badge-good">✓ pat set</span>
        ) : (
          <span className="badge">○ local only</span>
        )}
      </header>

      <section className="card" aria-label="feedback github settings">
        <h2 className="card-title">feedback upload</h2>
        <p className="card-subtitle">
          stored locally in indexeddb. use a fine-grained pat with contents: write on this repo
          only.
        </p>

        <label className="field">
          <span className="field-label">github pat</span>
          <input
            type="password"
            className="text-input"
            data-testid="settings-pat-input"
            value={draftPat}
            placeholder="github_pat_..."
            autoComplete="off"
            onChange={(e) => onDraftPatChange(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">github owner</span>
          <input
            type="text"
            className="text-input"
            value={draftOwner}
            autoComplete="off"
            onChange={(e) => onDraftOwnerChange(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">github repo</span>
          <input
            type="text"
            className="text-input"
            value={draftRepo}
            autoComplete="off"
            onChange={(e) => onDraftRepoChange(e.target.value)}
          />
        </label>

        <button
          type="button"
          role="switch"
          aria-checked={draftCropDefault}
          data-testid="settings-crop-toggle"
          className={`toggle-btn ${draftCropDefault ? 'toggle-btn-on' : ''}`}
          onClick={onToggleCropDefault}
        >
          <span>crop status bar by default</span>
          <span>{draftCropDefault ? '✓ on' : '○ off'}</span>
        </button>

        <button
          type="button"
          className="btn btn-primary btn-block"
          data-testid="settings-save-button"
          onClick={onSave}
        >
          save settings
        </button>

        {statusMessage && <p className="status-message">{`✓ ${statusMessage}`}</p>}
        {errorMessage && <p className="status-message status-message-bad">{`× ${errorMessage}`}</p>}
      </section>

      <section className="card" aria-label="feedback outbox">
        <FeedbackOutboxPanel store={store} whatsNew={whatsNew} />
      </section>
    </main>
  );
}
