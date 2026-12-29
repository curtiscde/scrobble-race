const secondary = {
  background: 'var(--panel-2)',
  color: 'var(--ink)',
  border: '1px solid var(--line)',
};

export function ErrorPanel({
  message,
  onRetry,
  onChangeUser,
}: {
  message: string;
  onRetry: () => void;
  onChangeUser: () => void;
}) {
  return (
    <div className="stage">
      <div className="err" role="alert">
        <h3>Couldn&apos;t load your scrobbles</h3>
        <p>{message}</p>
        <p style={{ color: 'var(--muted)' }}>
          If it&apos;s a wrong username, change it below. Otherwise, try again
          in a moment.
        </p>
        <div
          style={{
            display: 'flex',
            gap: 10,
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <button onClick={onRetry}>Try again</button>
          <button onClick={onChangeUser} style={secondary}>
            Change username
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyPanel({
  user,
  onChangeUser,
}: {
  user: string;
  onChangeUser: () => void;
}) {
  return (
    <div className="stage">
      <div className="err">
        <h3>No scrobbles found</h3>
        <p>
          Nothing came back for <span className="mono">{user}</span>.
        </p>
        <button onClick={onChangeUser}>Change username</button>
      </div>
    </div>
  );
}
