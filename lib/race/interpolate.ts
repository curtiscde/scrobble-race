import type { Frame } from "./frames";

/** Artists considered from each neighbouring frame before blending. */
const CANDIDATES = 16;
/** Rows kept after blending; only the first LABELLED are fully visible. */
const SHOWN = 10;
const LABELLED = 8;
const MIN_WIDTH_PCT = 2;

export interface Row {
  name: string;
  value: number;
  rank: number;
  /** Rank shown beside the bar: "1".."8", or "" below that. */
  label: string;
  opacity: number;
  /** Bar width relative to the leader, in percent. */
  widthPct: number;
}

export interface View {
  y: number;
  mo: number;
  total: number;
  rows: Row[];
}

/**
 * What to draw at a fractional position on the timeline: blends frame
 * `floor(frameIdx)` towards the next one. Returns null when there is nothing to draw.
 */
export function computeRows(frames: Frame[], frameIdx: number): View | null {
  if (frames.length === 0) return null;
  const last = frames.length - 1;
  const i0 = Math.min(Math.max(Math.floor(frameIdx), 0), last);
  const i1 = Math.min(i0 + 1, last);
  const t = Math.min(Math.max(frameIdx - i0, 0), 1);
  const f0 = frames[i0]!;
  const f1 = frames[i1]!;

  const m0 = new Map(f0.entries.map((e) => [e.name, e.value]));
  const m1 = new Map(f1.entries.map((e) => [e.name, e.value]));
  const names = new Set([...topNames(f0), ...topNames(f1)]);

  const blended: { name: string; value: number }[] = [];
  for (const name of names) {
    const value = (m0.get(name) ?? 0) * (1 - t) + (m1.get(name) ?? 0) * t;
    if (value > 0.0001) blended.push({ name, value });
  }
  blended.sort((a, b) => b.value - a.value);

  const shown = blended.slice(0, SHOWN);
  const maxV = shown[0]?.value ?? 1;
  const rows = shown.map(({ name, value }, rank) => ({
    name,
    value,
    rank,
    label: rank < LABELLED ? String(rank + 1) : "",
    opacity: rank < LABELLED ? 1 : rank === LABELLED ? 0.35 : 0,
    widthPct: Math.max(MIN_WIDTH_PCT, (value / maxV) * 100),
  }));

  return {
    y: f0.y,
    mo: f0.mo,
    total: Math.round(f0.total * (1 - t) + f1.total * t),
    rows,
  };
}

function topNames(frame: Frame): string[] {
  return frame.entries.slice(0, CANDIDATES).map((e) => e.name);
}
