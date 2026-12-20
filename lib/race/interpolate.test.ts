import type { Frame } from './frames';
import { computeRows } from './interpolate';

const frame = (
  entries: Record<string, number>,
  extra: Partial<Frame> = {},
): Frame => {
  const list = Object.entries(entries)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  return {
    y: 2011,
    mo: 0,
    total: list.reduce((s, e) => s + e.value, 0),
    entries: list,
    ...extra,
  };
};

const byName = (rows: { name: string; value: number }[]) =>
  Object.fromEntries(rows.map((r) => [r.name, r.value]));

describe('computeRows', () => {
  it('returns null when there are no frames', () => {
    expect(computeRows([], 0)).toBeNull();
  });

  it("shows a frame's values exactly on a whole index", () => {
    const view = computeRows([frame({ A: 10, B: 5 }), frame({ A: 0.5 })], 0)!;
    expect(view.rows.map((r) => [r.name, r.value, r.rank])).toEqual([
      ['A', 10, 0],
      ['B', 5, 1],
    ]);
  });

  it('blends linearly between neighbouring frames', () => {
    const view = computeRows([frame({ A: 10 }), frame({ A: 20, B: 8 })], 0.5)!;
    expect(byName(view.rows)).toEqual({ A: 15, B: 4 });
  });

  it('drops artists whose blended value is effectively zero', () => {
    const view = computeRows([frame({ A: 10 }), frame({ A: 10, B: 8 })], 0)!;
    expect(view.rows.map((r) => r.name)).toEqual(['A']);
  });

  it('re-ranks by the blended value', () => {
    const view = computeRows(
      [frame({ A: 10, B: 2 }), frame({ A: 2, B: 10 })],
      0.75,
    )!;
    expect(view.rows.map((r) => r.name)).toEqual(['B', 'A']);
  });

  it('shows at most 10 rows, fading rank 9 and hiding rank 10', () => {
    const twelve = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`a${i}`, 100 - i]),
    );
    const view = computeRows([frame(twelve)], 0)!;
    expect(view.rows).toHaveLength(10);
    expect(view.rows.map((r) => r.opacity)).toEqual([
      1, 1, 1, 1, 1, 1, 1, 1, 0.35, 0,
    ]);
  });

  it('only labels the top 8 ranks', () => {
    const ten = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`a${i}`, 100 - i]),
    );
    const labels = computeRows([frame(ten)], 0)!.rows.map((r) => r.label);
    expect(labels).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '', '']);
  });

  it('sizes bars relative to the leader, with a 2% minimum', () => {
    const view = computeRows([frame({ A: 1000, B: 500, C: 1 })], 0)!;
    expect(view.rows.map((r) => r.widthPct)).toEqual([100, 50, 2]);
  });

  it('blends and rounds the total, taking month and year from the earlier frame', () => {
    const frames = [
      frame({ A: 10 }, { y: 2011, mo: 11, total: 100 }),
      frame({ A: 10 }, { y: 2012, mo: 0, total: 103 }),
    ];
    expect(computeRows(frames, 0.5)).toMatchObject({
      y: 2011,
      mo: 11,
      total: 102,
    });
  });

  it('holds on the last frame at the end of the timeline', () => {
    const view = computeRows([frame({ A: 1 }), frame({ A: 7 })], 1)!;
    expect(byName(view.rows)).toEqual({ A: 7 });
  });

  it('draws no rows for an empty period (e.g. a silent week in period mode)', () => {
    const view = computeRows([frame({})], 0)!;
    expect(view).toEqual({ y: 2011, mo: 0, total: 0, rows: [] });
  });

  it("only considers each frame's top 16 as candidates", () => {
    // Z is 17th in both frames, so it never appears even though it beats nobody's cut.
    const entries = Object.fromEntries(
      Array.from({ length: 16 }, (_, i) => [`a${i}`, 100 - i]),
    );
    const f = frame({ ...entries, Z: 1 });
    const view = computeRows([f, f], 0.5)!;
    expect(view.rows.map((r) => r.name)).not.toContain('Z');
  });
});
