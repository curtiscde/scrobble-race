import { FRAME_ENTRIES, WINDOW } from "./constants";
import type { Bucket } from "./periods";

export type Mode = "rolling12" | "cumulative" | "period";

export interface Entry {
  name: string;
  value: number;
}

export interface Frame {
  y: number;
  mo: number;
  /** Plays across every artist in the frame, not just the top entries. */
  total: number;
  /** Top FRAME_ENTRIES artists, highest value first. */
  entries: Entry[];
}

/** Play counts per artist for one period. */
export type Counts = Map<string, number>;

/**
 * One frame per period, starting at the first period with any plays.
 * `buckets` and `counts` are parallel arrays.
 */
export function buildFrames(
  buckets: Bucket[],
  counts: Counts[],
  mode: Mode,
): Frame[] {
  let first = 0;
  while (first < counts.length && counts[first]!.size === 0) first++;
  const B = buckets.slice(first);
  const D = counts.slice(first);

  switch (mode) {
    case "period":
      return B.map((b, i) => snapshot(b, D[i]!));
    case "cumulative": {
      const totals: Counts = new Map();
      return B.map((b, i) => {
        addInto(totals, D[i]!);
        return snapshot(b, totals);
      });
    }
    case "rolling12":
      return B.map((b, i) => {
        const win: Counts = new Map();
        for (let j = Math.max(0, i - WINDOW + 1); j <= i; j++)
          addInto(win, D[j]!);
        return snapshot(b, win);
      });
  }
}

function addInto(target: Counts, source: Counts): void {
  for (const [name, plays] of source)
    target.set(name, (target.get(name) ?? 0) + plays);
}

function snapshot(bucket: Bucket, counts: Counts): Frame {
  const entries = [...counts.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, FRAME_ENTRIES);
  let total = 0;
  for (const v of counts.values()) total += v;
  return { y: bucket.y, mo: bucket.mo, total, entries };
}
