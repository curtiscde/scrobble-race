import { FRAME_ENTRIES, STEP, WINDOW } from "./constants";
import { buildFrames } from "./frames";
import { makeBuckets } from "./periods";

const T0 = Date.UTC(2011, 0, 1) / 1000;
const bucketsFor = (n: number) =>
  makeBuckets(Array.from({ length: n }, (_, i) => T0 + i * STEP));
const counts = (...periods: Record<string, number>[]) =>
  periods.map((p) => new Map(Object.entries(p)));

const values = (entries: { name: string; value: number }[]) =>
  Object.fromEntries(entries.map((e) => [e.name, e.value]));

describe("buildFrames", () => {
  it("skips leading periods with no plays", () => {
    const frames = buildFrames(
      bucketsFor(3),
      counts({}, {}, { A: 1 }),
      "period",
    );
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatchObject({ y: 2011, mo: 0, total: 1 });
  });

  it("returns no frames when there are no plays at all", () => {
    expect(buildFrames(bucketsFor(2), counts({}, {}), "cumulative")).toEqual(
      [],
    );
  });

  it("labels frames with their bucket's month and year after skipping", () => {
    const n = 10;
    const c = counts(
      ...Array.from({ length: n }, (_, i): Record<string, number> =>
        i < 6 ? {} : { A: 1 },
      ),
    );
    const buckets = bucketsFor(n);
    const frames = buildFrames(buckets, c, "period");
    expect(frames[0]).toMatchObject({ y: buckets[6]!.y, mo: buckets[6]!.mo });
  });

  describe("period mode", () => {
    it("shows each period on its own", () => {
      const frames = buildFrames(
        bucketsFor(2),
        counts({ A: 3, B: 1 }, { B: 5 }),
        "period",
      );
      expect(values(frames[0]!.entries)).toEqual({ A: 3, B: 1 });
      expect(values(frames[1]!.entries)).toEqual({ B: 5 });
      expect(frames.map((f) => f.total)).toEqual([4, 5]);
    });
  });

  describe("cumulative mode", () => {
    it("keeps running totals since the first play", () => {
      const frames = buildFrames(
        bucketsFor(3),
        counts({ A: 3 }, { B: 5 }, { A: 4 }),
        "cumulative",
      );
      expect(values(frames[2]!.entries)).toEqual({ A: 7, B: 5 });
      expect(frames.map((f) => f.total)).toEqual([3, 8, 12]);
    });
  });

  describe("rolling12 mode", () => {
    it(`sums the last ${WINDOW} periods, dropping older ones`, () => {
      const n = WINDOW + 1;
      const c = counts(
        { Old: 10 },
        ...Array.from({ length: n - 1 }, () => ({ New: 1 })),
      );
      const frames = buildFrames(bucketsFor(n), c, "rolling12");

      expect(values(frames[WINDOW - 1]!.entries)).toEqual({
        Old: 10,
        New: WINDOW - 1,
      });
      expect(values(frames[WINDOW]!.entries)).toEqual({ New: WINDOW });
      expect(frames[WINDOW]!.total).toBe(WINDOW);
    });
  });

  describe("entries", () => {
    it("are sorted by value, highest first", () => {
      const [f] = buildFrames(
        bucketsFor(1),
        counts({ A: 1, B: 9, C: 4 }),
        "period",
      );
      expect(f!.entries.map((e) => e.name)).toEqual(["B", "C", "A"]);
    });

    it(`keep the top ${FRAME_ENTRIES}, while the total counts everyone`, () => {
      const many = Object.fromEntries(
        Array.from({ length: FRAME_ENTRIES + 5 }, (_, i) => [
          `artist${i}`,
          i + 1,
        ]),
      );
      const [f] = buildFrames(bucketsFor(1), counts(many), "period");
      const n = FRAME_ENTRIES + 5;
      expect(f!.entries).toHaveLength(FRAME_ENTRIES);
      expect(f!.entries[0]).toEqual({ name: `artist${n - 1}`, value: n });
      expect(f!.total).toBe((n * (n + 1)) / 2);
    });
  });
});
