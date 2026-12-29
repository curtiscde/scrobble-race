'use client';

import { useEffect, useRef, useState } from 'react';
import {
  assemble,
  type CacheStorage,
  clearCache,
  loadCache,
  type RaceData,
  saveCache,
  toCache,
} from '@/lib/cache';
import {
  type Account,
  type ClientDeps,
  fetchCounts,
  getAccount,
  refreshCounts,
} from '@/lib/lastfm/client';
import { createColorMap } from '@/lib/race/color';
import type { Counts, Mode } from '@/lib/race/frames';
import { periodStarts } from '@/lib/race/periods';
import { EmptyPanel, ErrorPanel } from './ErrorPanel';
import { Loading, type LoadProgress } from './Loading';
import { type CacheMeta, RaceView } from './RaceView';
import { Setup } from './Setup';

const USER_KEY = 'scrobbleRace:user';
const DEFAULT_MS_PER_STEP = 300;

type Stage =
  | { kind: 'boot' }
  | { kind: 'setup' }
  | ({ kind: 'loading' } & LoadProgress)
  | { kind: 'race'; data: RaceData; meta: CacheMeta }
  | { kind: 'error'; message: string }
  | { kind: 'empty' };

/** Side effects, injectable for tests. */
export interface ScrobbleRaceDeps {
  storage?: CacheStorage;
  client?: ClientDeps;
  /** Unix seconds. */
  now?: () => number;
  confirm?: (message: string) => boolean;
}

const nowSec = () => Math.floor(Date.now() / 1000);
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const hasPlays = (data: RaceData) => data.counts.some((c) => c.size > 0);

function readUser(storage: CacheStorage): string {
  try {
    return storage.getItem(USER_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeUser(storage: CacheStorage, user: string): void {
  try {
    storage.setItem(USER_KEY, user);
  } catch {
    // Storage unavailable: the user just has to type it again next time.
  }
}

export function ScrobbleRace({ deps = {} }: { deps?: ScrobbleRaceDeps }) {
  const [stage, setStage] = useState<Stage>({ kind: 'boot' });
  const [user, setUser] = useState('');
  const [mode, setMode] = useState<Mode>('rolling12');
  const [msPerStep, setMsPerStep] = useState(DEFAULT_MS_PER_STEP);
  const [colorFor] = useState(() => createColorMap());
  const raceData = useRef<RaceData | null>(null);
  // Each load gets a number, so an older one finishing late is ignored.
  const run = useRef(0);

  const storage = () => deps.storage ?? window.localStorage;
  const now = () => (deps.now ?? nowSec)();

  const show = (data: RaceData, meta: CacheMeta) => {
    raceData.current = data;
    setStage(hasPlays(data) ? { kind: 'race', data, meta } : { kind: 'empty' });
  };

  /** Runs one load; progress and the result only land if it's still current. */
  const load = (
    task: (progress: (p: Partial<LoadProgress>) => void) => Promise<void>,
  ) => {
    const id = ++run.current;
    let current: LoadProgress = {
      label: 'Connecting to Last.fm…',
      done: 0,
      total: 0,
    };
    const progress = (p: Partial<LoadProgress>) => {
      if (id !== run.current) throw new Error('superseded');
      current = { ...current, ...p };
      setStage({ kind: 'loading', ...current });
    };
    progress({});
    task(progress).catch((e: unknown) => {
      if (id === run.current) setStage({ kind: 'error', message: message(e) });
    });
  };

  const store = (
    u: string,
    account: Account,
    starts: number[],
    counts: Counts[],
  ) => {
    const cached = toCache({
      user: u,
      ...account,
      starts,
      counts,
      nowSec: now(),
    });
    const saved = saveCache(storage(), cached);
    show(assemble(cached), { fetchedAt: cached.fetchedAt, saveFailed: !saved });
  };

  const fullFetch = (u: string) =>
    load(async (progress) => {
      progress({ label: 'Checking your account…' });
      const account = await getAccount(u, deps.client);
      const starts = periodStarts(account.startSec, now());
      progress({
        label: 'Fetching your scrobbles, four times a month…',
        total: starts.length,
      });
      const counts = await fetchCounts(
        u,
        starts,
        (done, total) => progress({ done, total }),
        deps.client,
      );
      progress({});
      store(u, account, starts, counts);
    });

  const boot = (u: string) => {
    setUser(u);
    if (!u) return setStage({ kind: 'setup' });
    const cached = loadCache(storage(), u);
    if (!cached) return fullFetch(u);
    run.current++;
    show(assemble(cached), { fetchedAt: cached.fetchedAt, saveFailed: false });
  };

  useEffect(() => {
    // Boot once, on the client, where localStorage exists. Reading it
    // during render would make the server and client HTML differ.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    boot(readUser(storage()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = () => {
    const existing = raceData.current;
    if (!existing) return boot(user);
    load(async (progress) => {
      progress({ label: 'Refreshing recent scrobbles…' });
      const account = await getAccount(user, deps.client);
      if (account.startSec !== existing.startSec) {
        fullFetch(user);
        return;
      }
      const starts = periodStarts(account.startSec, now());
      const counts = await refreshCounts(
        user,
        existing.counts,
        starts,
        (done, total) => progress({ done, total }),
        deps.client,
      );
      progress({});
      store(user, account, starts, counts);
    });
  };

  const clear = () => {
    const ask = deps.confirm ?? ((m: string) => window.confirm(m));
    const ok = ask(
      `Clear the cached scrobble data for ${user}? It'll be re-fetched from Last.fm (the full history pull takes a couple of minutes).`,
    );
    if (!ok) return;
    clearCache(storage(), user);
    raceData.current = null;
    fullFetch(user);
  };

  const changeUser = () => {
    run.current++;
    setStage({ kind: 'setup' });
  };

  const start = (u: string) => {
    writeUser(storage(), u);
    raceData.current = null;
    boot(u);
  };

  return (
    <div className="wrap">
      <header>
        <div>
          <div className="eyebrow">Scrobble Race</div>
          <h1 className="title">A decade of listening</h1>
        </div>
        <div className="sub">{subtitle(stage, user)}</div>
      </header>
      {stage.kind === 'boot' && <div className="stage" />}
      {stage.kind === 'setup' && <Setup initialUser={user} onSubmit={start} />}
      {stage.kind === 'loading' && <Loading {...stage} />}
      {stage.kind === 'error' && (
        <ErrorPanel
          message={stage.message}
          onRetry={() => boot(user)}
          onChangeUser={changeUser}
        />
      )}
      {stage.kind === 'empty' && (
        <EmptyPanel user={user} onChangeUser={changeUser} />
      )}
      {stage.kind === 'race' && (
        <RaceView
          // A fresh load or refresh restarts the race from the beginning.
          key={stage.meta.fetchedAt}
          data={stage.data}
          mode={mode}
          msPerStep={msPerStep}
          meta={stage.meta}
          colorFor={colorFor}
          onModeChange={setMode}
          onSpeedChange={setMsPerStep}
          onRefresh={refresh}
          onClearCache={clear}
          onChangeUser={changeUser}
        />
      )}
    </div>
  );
}

function subtitle(stage: Stage, user: string): string {
  switch (stage.kind) {
    case 'setup':
      return 'Setup';
    case 'error':
      return user ? `${user} · error` : 'error';
    case 'race': {
      // The race starts at the first period with plays.
      const { buckets, counts } = stage.data;
      const first = buckets[counts.findIndex((c) => c.size > 0)]!;
      return `${user} · ${first.y} – ${buckets.at(-1)!.y}`;
    }
    default:
      return 'Last.fm bar-chart race';
  }
}
