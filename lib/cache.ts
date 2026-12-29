import { CAP, STEP } from './race/constants';
import type { Counts } from './race/frames';
import { type Bucket, makeBuckets } from './race/periods';

/** Bump when the stored shape changes; older entries are then ignored. */
export const CACHE_V = 4;

export type CacheStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** What's stored in localStorage for one user. */
export interface CachedData {
  v: number;
  user: string;
  step: number;
  /** Unix seconds. */
  fetchedAt: number;
  startSec: number;
  playcount: number;
  /** Per period: its start and the top CAP [artist, plays], highest first. */
  buckets: { f: number; a: [string, number][] }[];
}

/** Cached data in the shape the race needs. */
export interface RaceData {
  startSec: number;
  playcount: number;
  buckets: Bucket[];
  counts: Counts[];
}

const keyFor = (user: string) => `scrobbleRace:data:${user}:v${CACHE_V}`;

export function toCache(input: {
  user: string;
  startSec: number;
  playcount: number;
  starts: number[];
  counts: Counts[];
  nowSec: number;
}): CachedData {
  return {
    v: CACHE_V,
    user: input.user,
    step: STEP,
    fetchedAt: input.nowSec,
    startSec: input.startSec,
    playcount: input.playcount,
    buckets: input.starts.map((f, i) => ({
      f,
      a: [...input.counts[i]!.entries()]
        .sort((x, y) => y[1] - x[1])
        .slice(0, CAP),
    })),
  };
}

export function assemble(cached: CachedData): RaceData {
  return {
    startSec: cached.startSec,
    playcount: cached.playcount,
    buckets: makeBuckets(cached.buckets.map((b) => b.f)),
    counts: cached.buckets.map((b) => new Map(b.a)),
  };
}

/** The user's cached data, or null if missing, stale, corrupt or unreadable. */
export function loadCache(
  storage: CacheStorage,
  user: string,
): CachedData | null {
  try {
    const raw = storage.getItem(keyFor(user));
    if (raw === null) return null;
    const o = JSON.parse(raw) as Partial<CachedData>;
    const valid =
      o.v === CACHE_V &&
      o.step === STEP &&
      o.user === user &&
      Array.isArray(o.buckets) &&
      o.buckets.length > 0;
    return valid ? (o as CachedData) : null;
  } catch {
    return null;
  }
}

/** Returns false if the data could not be stored (e.g. quota exceeded). */
export function saveCache(storage: CacheStorage, data: CachedData): boolean {
  try {
    storage.setItem(keyFor(data.user), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearCache(storage: CacheStorage, user: string): void {
  try {
    storage.removeItem(keyFor(user));
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
