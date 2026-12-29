export interface LoadProgress {
  label: string;
  done: number;
  total: number;
}

export function Loading({ label, done, total }: LoadProgress) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="stage">
      <div className="load" role="status">
        <div className="spin" />
        <div className="lbl">{label}</div>
        <div className="bar">
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="pct">{total ? `${done} / ${total} periods` : ''}</div>
      </div>
    </div>
  );
}
