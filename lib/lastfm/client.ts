import type { Counts } from '@/lib/race/frames';
import { STEP } from '@/lib/race/constants';
import { accountStart } from '@/lib/race/periods';
import type {
  LastfmQuery,
  UserInfoResponse,
  WeeklyArtistChartResponse,
} from './types';

/** Side effects, injectable for tests. */
export interface ClientDeps {
  fetch?: (input: string) => Promise<Response>;
  sleep?: (ms: number) => Promise<void>;
}

export type OnProgress = (done: number, total: number) => void;

const ROUTE = '/api/lastfm';
const TRIES = 3;
const BACKOFF_MS = 400;
const CONCURRENCY = 5;

const defaultFetch = (input: string) => fetch(input);
const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** An error response from the route. 4xx means the request itself is wrong. */
class RouteError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

function errorMessage(body: unknown): string | undefined {
  if (typeof body === 'object' && body !== null && 'error' in body) {
    return String(body.error);
  }
  return undefined;
}

async function attempt(
  url: string,
  doFetch: typeof defaultFetch,
): Promise<unknown> {
  const res = await doFetch(url);
  const body: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    throw new RouteError(
      errorMessage(body) ?? `Request failed (HTTP ${res.status})`,
      res.status >= 500,
    );
  }
  return body;
}

/**
 * Calls /api/lastfm (which adds the API key server-side). Network failures
 * and 5xx responses are retried with backoff; 4xx responses are not.
 */
export async function apiCall(
  query: LastfmQuery,
  deps: ClientDeps = {},
): Promise<unknown> {
  const doFetch = deps.fetch ?? defaultFetch;
  const sleep = deps.sleep ?? defaultSleep;
  const params = new URLSearchParams({
    method: query.method,
    user: query.user,
  });
  if (query.method === 'user.getweeklyartistchart') {
    params.set('from', String(query.from));
    params.set('to', String(query.to));
  }
  const url = `${ROUTE}?${params}`;

  for (let a = 0; ; a++) {
    try {
      return await attempt(url, doFetch);
    } catch (e) {
      const retryable = !(e instanceof RouteError) || e.retryable;
      if (!retryable || a === TRIES - 1) throw e;
      await sleep(BACKOFF_MS * (a + 1));
    }
  }
}

const toInt = (s: string | undefined) => parseInt(s ?? '', 10) || 0;

/** Plays per artist for one period. */
export async function fetchPeriod(
  user: string,
  from: number,
  to: number,
  deps?: ClientDeps,
): Promise<Counts> {
  const body = (await apiCall(
    { method: 'user.getweeklyartistchart', user, from, to },
    deps,
  )) as WeeklyArtistChartResponse | undefined;
  const raw = body?.weeklyartistchart?.artist ?? [];
  const artists = Array.isArray(raw) ? raw : [raw];

  const counts: Counts = new Map();
  for (const { name, playcount } of artists) {
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + toInt(playcount));
  }
  return counts;
}

export interface Account {
  startSec: number;
  playcount: number;
}

export async function getAccount(
  user: string,
  deps?: ClientDeps,
): Promise<Account> {
  const body = (await apiCall({ method: 'user.getinfo', user }, deps)) as
    UserInfoResponse | undefined;
  const registered = body?.user.registered?.unixtime;
  return {
    startSec: accountStart(
      registered === undefined ? undefined : toInt(registered),
    ),
    playcount: toInt(body?.user.playcount),
  };
}

/** Fetches every period starting at `starts`, CONCURRENCY at a time, in order. */
export async function fetchCounts(
  user: string,
  starts: number[],
  onProgress: OnProgress,
  deps?: ClientDeps,
): Promise<Counts[]> {
  const counts = new Array<Counts>(starts.length);
  let next = 0;
  let done = 0;

  async function worker() {
    while (next < starts.length) {
      const i = next++;
      const from = starts[i]!;
      counts[i] = await fetchPeriod(user, from, from + STEP, deps);
      onProgress(++done, starts.length);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return counts;
}

/**
 * Brings cached counts up to date: keeps every finished period, and
 * re-fetches the last cached one (it may have been partial) plus any new ones.
 */
export async function refreshCounts(
  user: string,
  existing: Counts[],
  starts: number[],
  onProgress: OnProgress,
  deps?: ClientDeps,
): Promise<Counts[]> {
  const kept = Math.min(Math.max(0, existing.length - 1), starts.length);
  const fetched = await fetchCounts(user, starts.slice(kept), onProgress, deps);
  return [...existing.slice(0, kept), ...fetched];
}
