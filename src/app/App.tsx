// Temporary neutral placeholder shell until Phase 0B builds the full PWA UI.
export function App() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        boxSizing: 'border-box',
        padding:
          'max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))',
        fontFamily: 'system-ui, sans-serif',
        backgroundColor: '#111827',
        color: '#f3f4f6',
      }}
    >
      <h1 style={{ fontSize: '1.25rem', margin: '0 0 8px' }}>learn-hub</h1>
      <p style={{ margin: 0, color: '#d1d5db' }}>phase 0 foundation placeholder</p>
    </main>
  );
}
