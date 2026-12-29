import {
  CACHE_V,
  type CacheStorage,
  assemble,
  clearCache,
  loadCache,
  saveCache,
  toCache,
} from './cache';
import { CAP, STEP } from './race/constants';

const T0 = Date.UTC(2011, 0, 1) / 1000;

function memoryStorage(): CacheStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const sample = () =>
  toCache({
    user: 'bob',
    startSec: T0,
    playcount: 9,
    starts: [T0, T0 + STEP],
    counts: [
      new Map([
        ['A', 2],
        ['B', 5],
      ]),
      new Map([['A', 2]]),
    ],
    nowSec: 1_800_000_000,
  });

describe('toCache', () => {
  it('records version, step and fetch time, with artists sorted by plays', () => {
    expect(sample()).toEqual({
      v: CACHE_V,
      user: 'bob',
      step: STEP,
      fetchedAt: 1_800_000_000,
      startSec: T0,
      playcount: 9,
      buckets: [
        {
          f: T0,
          a: [
            ['B', 5],
            ['A', 2],
          ],
        },
        { f: T0 + STEP, a: [['A', 2]] },
      ],
    });
  });

  it(`keeps only the top ${CAP} artists per period`, () => {
    const many = new Map(
      Array.from({ length: CAP + 10 }, (_, i) => [`a${i}`, i]),
    );
    const cached = toCache({
      user: 'bob',
      startSec: T0,
      playcount: 0,
      starts: [T0],
      counts: [many],
      nowSec: 0,
    });
    expect(cached.buckets[0]!.a).toHaveLength(CAP);
    expect(cached.buckets[0]!.a[0]).toEqual([`a${CAP + 9}`, CAP + 9]);
  });
});

describe('assemble', () => {
  it('rebuilds buckets and per-period counts', () => {
    const data = assemble(sample());
    expect(data.startSec).toBe(T0);
    expect(data.playcount).toBe(9);
    expect(data.buckets.map((b) => [b.from, b.to])).toEqual([
      [T0, T0 + STEP],
      [T0 + STEP, T0 + 2 * STEP],
    ]);
    expect(data.counts.map((m) => Object.fromEntries(m))).toEqual([
      { B: 5, A: 2 },
      { A: 2 },
    ]);
  });
});

describe('saveCache / loadCache', () => {
  it('round-trips through storage, per user', () => {
    const storage = memoryStorage();
    expect(saveCache(storage, sample())).toBe(true);
    expect(loadCache(storage, 'bob')).toEqual(sample());
    expect(loadCache(storage, 'alice')).toBeNull();
  });

  it('reports a failed save, e.g. when storage is full', () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(saveCache(storage, sample())).toBe(false);
  });

  it.each([
    ['an old version', { v: CACHE_V - 1 }],
    ['a different step', { step: STEP + 1 }],
    ['no buckets', { buckets: [] }],
    ['another user', { user: 'alice' }],
  ])('ignores a cache with %s', (_, override) => {
    const storage = memoryStorage();
    saveCache(storage, sample());
    const [key] = [...storage.data.keys()];
    storage.data.set(key!, JSON.stringify({ ...sample(), ...override }));
    expect(loadCache(storage, 'bob')).toBeNull();
  });

  it('ignores corrupt JSON', () => {
    const storage = memoryStorage();
    saveCache(storage, sample());
    const [key] = [...storage.data.keys()];
    storage.data.set(key!, '{not json');
    expect(loadCache(storage, 'bob')).toBeNull();
  });

  it('treats unreadable storage as an empty cache', () => {
    const storage = memoryStorage();
    storage.getItem = () => {
      throw new Error('SecurityError');
    };
    expect(loadCache(storage, 'bob')).toBeNull();
  });
});

describe('clearCache', () => {
  it("removes only that user's data", () => {
    const storage = memoryStorage();
    saveCache(storage, sample());
    saveCache(storage, { ...sample(), user: 'alice' });

    clearCache(storage, 'bob');

    expect(loadCache(storage, 'bob')).toBeNull();
    expect(loadCache(storage, 'alice')).not.toBeNull();
  });

  it('ignores storage errors', () => {
    const storage = memoryStorage();
    storage.removeItem = () => {
      throw new Error('SecurityError');
    };
    expect(() => clearCache(storage, 'bob')).not.toThrow();
  });
});
