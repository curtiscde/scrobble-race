// Temporary progress page until the React UI lands (tasks/todo.md, PR 6).
// The form posts straight to the API route, so it needs no client code.

const done = [
  'Next.js + TypeScript scaffold, hosted on Netlify',
  'Jest and CI',
  'Race logic in TypeScript: periods, frames, interpolation, colours',
  'Server-side Last.fm API route: the key never reaches the browser',
  'Browser client (retries, 5 requests at a time) and local cache',
];

const next = ['The bar-chart race UI', 'Docs and cleanup'];

const styles = {
  main: {
    maxWidth: 640,
    margin: '0 auto',
    padding: '48px 22px',
    fontFamily: 'system-ui, sans-serif',
    lineHeight: 1.55,
    color: '#f2ede6',
  },
  eyebrow: {
    fontFamily: 'ui-monospace, monospace',
    fontSize: 12,
    letterSpacing: '.22em',
    textTransform: 'uppercase',
    color: '#ffb340',
  },
  muted: { color: '#8b8394' },
  input: {
    background: '#221c2b',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 8,
    color: '#f2ede6',
    padding: '10px 12px',
    fontFamily: 'ui-monospace, monospace',
  },
  button: {
    background: '#ffb340',
    color: '#231604',
    border: 0,
    borderRadius: 8,
    padding: '10px 16px',
    fontWeight: 600,
    cursor: 'pointer',
  },
} as const;

export default function Home() {
  return (
    <main style={styles.main}>
      <div style={styles.eyebrow}>Scrobble Race</div>
      <h1 style={{ margin: '6px 0 4px' }}>Rebuild in progress</h1>
      <p style={styles.muted}>
        An animated bar-chart race of your Last.fm listening history, being
        rebuilt on Next.js so the Last.fm API key stays on the server.
      </p>

      <h2>Done</h2>
      <ul>
        {done.map((item) => (
          <li key={item}>✓ {item}</li>
        ))}
      </ul>

      <h2>Next</h2>
      <ul style={styles.muted}>
        {next.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2>Try the API route</h2>
      <p style={styles.muted}>
        Looks up a Last.fm user through <code>/api/lastfm</code> and shows the
        raw JSON.
      </p>
      <form
        action="/api/lastfm"
        method="get"
        style={{ display: 'flex', gap: 8 }}
      >
        <input type="hidden" name="method" value="user.getinfo" />
        <input
          name="user"
          required
          placeholder="Last.fm username"
          aria-label="Last.fm username"
          autoComplete="off"
          spellCheck={false}
          style={styles.input}
        />
        <button type="submit" style={styles.button}>
          Look up
        </button>
      </form>
    </main>
  );
}
