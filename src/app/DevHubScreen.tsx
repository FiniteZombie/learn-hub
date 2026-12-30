import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export interface DevHubScreenProps {
  appVersion: string;
  persistedStorage: boolean;
  dueReviewCount: number;
  pendingFeedbackCount: number;
  onNavigate: (target: 'home' | 'playground' | 'audio-fixture' | 'sandbox' | 'dev-map') => void;
  onOpenFeedback: () => void;
  onBack?: () => void;
  backLabel?: string;
  headerRight?: ReactNode;
}

interface EnvSnapshot {
  width: number;
  height: number;
  dpr: number;
  standalone: boolean;
  swControlled: boolean;
}

function readEnvSnapshot(): EnvSnapshot {
  if (typeof window === 'undefined') {
    return {
      width: 0,
      height: 0,
      dpr: 1,
      standalone: false,
      swControlled: false,
    };
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
  const swControlled = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
    standalone,
    swControlled,
  };
}

export function DevHubScreen({
  appVersion,
  persistedStorage,
  dueReviewCount,
  pendingFeedbackCount,
  onNavigate,
  onOpenFeedback,
  onBack,
  backLabel,
  headerRight,
}: DevHubScreenProps) {
  const [env, setEnv] = useState<EnvSnapshot>(() => readEnvSnapshot());

  useEffect(() => {
    const onResize = () => setEnv(readEnvSnapshot());
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <main className="screen" data-testid="dev-hub-screen">
      <header className="lesson-topbar">
        <button
          type="button"
          className="btn btn-ghost"
          data-testid="dev-back-home"
          onClick={() => (onBack ? onBack() : onNavigate('home'))}
        >
          {backLabel ?? '× home'}
        </button>
        <h1 className="app-title" style={{ flex: 1, textAlign: 'center', fontSize: '1.1rem' }}>
          dev tools
        </h1>
        {headerRight ?? <span className="badge">{`v${appVersion}`}</span>}
      </header>

      <section className="card" aria-label="dev quick access">
        <h2 className="card-title">quick access</h2>
        <button
          type="button"
          className="card-action-link"
          data-testid="dev-open-playground"
          onClick={() => onNavigate('playground')}
        >
          <span>block playground</span>
          <span aria-hidden="true">›</span>
        </button>
        <button
          type="button"
          className="card-action-link"
          data-testid="dev-open-audio-fixture"
          onClick={() => onNavigate('audio-fixture')}
        >
          <span>audio engine diagnostics</span>
          <span aria-hidden="true">›</span>
        </button>
        <button
          type="button"
          className="card-action-link"
          data-testid="dev-open-sandbox"
          onClick={() => onNavigate('sandbox')}
        >
          <span>drum practice sandbox</span>
          <span aria-hidden="true">›</span>
        </button>
        <button
          type="button"
          className="card-action-link"
          data-testid="dev-open-lesson-map"
          onClick={() => onNavigate('dev-map')}
        >
          <span>lesson map states</span>
          <span aria-hidden="true">›</span>
        </button>
        <a
          href="./roadmap.html"
          target="_blank"
          rel="noreferrer"
          className="card-action-link"
          data-testid="dev-open-roadmap"
          style={{ minHeight: '48px', textDecoration: 'none' }}
        >
          <span>roadmap &amp; sessions viewer</span>
          <span aria-hidden="true">↗</span>
        </a>
        <button
          type="button"
          className="card-action-link card-action-link-warn"
          data-testid="dev-open-feedback"
          onClick={onOpenFeedback}
        >
          <span>! send feedback / feature request</span>
          <span aria-hidden="true">›</span>
        </button>
      </section>

      <section className="card" aria-label="live diagnostics">
        <h2 className="card-title">live diagnostics</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '8px',
            fontSize: '0.8125rem',
          }}
        >
          <div>
            <div style={{ color: 'var(--muted)' }}>app version</div>
            <strong style={{ color: 'var(--text)' }}>{`v${appVersion}`}</strong>
          </div>
          <div>
            <div style={{ color: 'var(--muted)' }}>viewport</div>
            <strong style={{ color: 'var(--text)' }}>{`${env.width}×${env.height} px`}</strong>
          </div>
          <div>
            <div style={{ color: 'var(--muted)' }}>dpr</div>
            <strong style={{ color: 'var(--text)' }}>{String(env.dpr)}</strong>
          </div>
          <div>
            <div style={{ color: 'var(--muted)' }}>standalone webapk</div>
            <strong style={{ color: env.standalone ? 'var(--good)' : 'var(--muted)' }}>
              {env.standalone ? '✓ yes' : 'no (browser)'}
            </strong>
          </div>
          <div>
            <div style={{ color: 'var(--muted)' }}>storage persistence</div>
            <strong style={{ color: persistedStorage ? 'var(--good)' : 'var(--warn)' }}>
              {persistedStorage ? '✓ persisted' : '! temporary'}
            </strong>
          </div>
          <div>
            <div style={{ color: 'var(--muted)' }}>service worker</div>
            <strong style={{ color: env.swControlled ? 'var(--good)' : 'var(--warn)' }}>
              {env.swControlled ? '✓ active' : '! none'}
            </strong>
          </div>
          <div>
            <div style={{ color: 'var(--muted)' }}>due reviews</div>
            <strong style={{ color: dueReviewCount > 0 ? 'var(--good)' : 'var(--muted)' }}>
              {String(dueReviewCount)}
            </strong>
          </div>
          <div>
            <div style={{ color: 'var(--muted)' }}>pending outbox</div>
            <strong style={{ color: pendingFeedbackCount > 0 ? 'var(--warn)' : 'var(--muted)' }}>
              {`${pendingFeedbackCount} queued`}
            </strong>
          </div>
        </div>
      </section>
    </main>
  );
}
