import { START_YEAR, STEP } from '@/lib/race/constants';
import {
  type ClientDeps,
  apiCall,
  fetchCounts,
  fetchPeriod,
  getAccount,
  refreshCounts,
} from './client';

type Handler = (url: URL) => Response | Promise<Response>;

function fakeDeps(handler: Handler) {
  const urls: URL[] = [];
  const sleeps: number[] = [];
  const deps: ClientDeps = {
    fetch: async (input) => {
      const url = new URL(String(input), 'http://app');
      urls.push(url);
      return handler(url);
    },
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
  return { deps, urls, sleeps };
}

const chart = (artist: unknown) =>
  Response.json({ weeklyartistchart: { artist } });

describe('apiCall', () => {
  it('calls the app route, never Last.fm directly', async () => {
    const { deps, urls } = fakeDeps(() => Response.json({ ok: 1 }));

    await apiCall({ method: 'user.getinfo', user: 'bob' }, deps);

    expect(urls[0]!.pathname).toBe('/api/lastfm');
    expect(Object.fromEntries(urls[0]!.searchParams)).toEqual({
      method: 'user.getinfo',
      user: 'bob',
    });
  });

  it('retries server errors with growing backoff, then succeeds', async () => {
    let calls = 0;
    const { deps, sleeps } = fakeDeps(() =>
      ++calls < 3
        ? Response.json({ error: 'Last.fm: busy (code 29)' }, { status: 502 })
        : Response.json({ ok: 1 }),
    );

    await expect(
      apiCall({ method: 'user.getinfo', user: 'bob' }, deps),
    ).resolves.toEqual({
      ok: 1,
    });
    expect(sleeps).toEqual([400, 800]);
  });

  it("gives up after 3 tries with the route's error message", async () => {
    const { deps, urls } = fakeDeps(() =>
      Response.json(
        { error: 'Last.fm: User not found (code 6)' },
        { status: 502 },
      ),
    );

    await expect(
      apiCall({ method: 'user.getinfo', user: 'bob' }, deps),
    ).rejects.toThrow('Last.fm: User not found (code 6)');
    expect(urls).toHaveLength(3);
  });

  it('retries network failures', async () => {
    let calls = 0;
    const { deps } = fakeDeps(() => {
      if (++calls === 1) throw new TypeError('Failed to fetch');
      return Response.json({ ok: 1 });
    });

    await expect(
      apiCall({ method: 'user.getinfo', user: 'bob' }, deps),
    ).resolves.toEqual({
      ok: 1,
    });
  });

  it('does not retry a 400, since the same request will fail again', async () => {
    const { deps, urls } = fakeDeps(() =>
      Response.json(
        { error: 'user must be a valid Last.fm username' },
        { status: 400 },
      ),
    );

    await expect(
      apiCall({ method: 'user.getinfo', user: 'bob' }, deps),
    ).rejects.toThrow('user must be a valid Last.fm username');
    expect(urls).toHaveLength(1);
  });

  it('falls back to the HTTP status when the error body is not JSON', async () => {
    const { deps } = fakeDeps(() => new Response('nope', { status: 503 }));

    await expect(
      apiCall({ method: 'user.getinfo', user: 'bob' }, deps),
    ).rejects.toThrow('Request failed (HTTP 503)');
  });
  it('defaults to the global fetch and real timers', async () => {
    jest.useFakeTimers();
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(Response.json({ error: 'busy' }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ ok: 1 }));

    const result = apiCall({ method: 'user.getinfo', user: 'bob' });
    await jest.advanceTimersByTimeAsync(400);

    await expect(result).resolves.toEqual({ ok: 1 });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/lastfm?method=user.getinfo&user=bob',
    );
    fetchSpy.mockRestore();
    jest.useRealTimers();
  });
});

describe('fetchPeriod', () => {
  it('requests one period and returns plays per artist', async () => {
    const { deps, urls } = fakeDeps(() =>
      chart([
        { name: 'A', playcount: '12' },
        { name: 'B', playcount: '3' },
      ]),
    );

    const counts = await fetchPeriod('bob', 100, 200, deps);

    expect([...counts]).toEqual([
      ['A', 12],
      ['B', 3],
    ]);
    expect(urls[0]!.searchParams.get('method')).toBe(
      'user.getweeklyartistchart',
    );
    expect(urls[0]!.searchParams.get('from')).toBe('100');
    expect(urls[0]!.searchParams.get('to')).toBe('200');
  });

  it('accepts a single artist sent as an object', async () => {
    const { deps } = fakeDeps(() => chart({ name: 'Solo', playcount: '5' }));
    expect([...(await fetchPeriod('bob', 1, 2, deps))]).toEqual([['Solo', 5]]);
  });

  it('merges duplicate names and skips nameless or unparseable entries', async () => {
    const { deps } = fakeDeps(() =>
      chart([
        { name: 'A', playcount: '2' },
        { name: '', playcount: '9' },
        { name: 'A', playcount: '3' },
        { name: 'B', playcount: 'lots' },
      ]),
    );
    expect([...(await fetchPeriod('bob', 1, 2, deps))]).toEqual([
      ['A', 5],
      ['B', 0],
    ]);
  });

  it('returns an empty map for a week with no plays', async () => {
    const { deps } = fakeDeps(() => Response.json({ weeklyartistchart: {} }));
    expect((await fetchPeriod('bob', 1, 2, deps)).size).toBe(0);
  });
});

describe('getAccount', () => {
  it('returns the race start and total plays', async () => {
    const reg = Date.UTC(2015, 0, 1) / 1000;
    const { deps } = fakeDeps(() =>
      Response.json({
        user: {
          name: 'bob',
          playcount: '1234',
          registered: { unixtime: String(reg) },
        },
      }),
    );

    await expect(getAccount('bob', deps)).resolves.toEqual({
      startSec: reg,
      playcount: 1234,
    });
  });

  it('falls back to the start year when registration is missing', async () => {
    const { deps } = fakeDeps(() =>
      Response.json({ user: { name: 'bob', playcount: 'x' } }),
    );

    await expect(getAccount('bob', deps)).resolves.toEqual({
      startSec: Date.UTC(START_YEAR, 0, 1) / 1000,
      playcount: 0,
    });
  });
});

describe('fetchCounts', () => {
  const echoFrom: Handler = (url) =>
    chart([{ name: `from-${url.searchParams.get('from')}`, playcount: '1' }]);

  it('fetches every period, one STEP long, keeping results in order', async () => {
    const { deps, urls } = fakeDeps(echoFrom);
    const starts = [0, STEP, 2 * STEP];

    const counts = await fetchCounts('bob', starts, () => {}, deps);

    expect(counts.map((m) => [...m.keys()][0])).toEqual([
      'from-0',
      `from-${STEP}`,
      `from-${2 * STEP}`,
    ]);
    expect(urls.map((u) => Number(u.searchParams.get('to')))).toEqual(
      expect.arrayContaining([STEP, 2 * STEP, 3 * STEP]),
    );
  });

  it('reports progress after each period', async () => {
    const { deps } = fakeDeps(echoFrom);
    const progress: [number, number][] = [];

    await fetchCounts(
      'bob',
      [0, STEP, 2 * STEP],
      (d, t) => progress.push([d, t]),
      deps,
    );

    expect(progress).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('runs at most 5 requests at once', async () => {
    let inFlight = 0;
    let peak = 0;
    const { deps } = fakeDeps(async (url) => {
      peak = Math.max(peak, ++inFlight);
      await new Promise((r) => setTimeout(r, 1));
      inFlight--;
      return echoFrom(url);
    });

    await fetchCounts(
      'bob',
      Array.from({ length: 12 }, (_, i) => i * STEP),
      () => {},
      deps,
    );

    expect(peak).toBe(5);
  });

  it('returns nothing for no periods', async () => {
    const { deps, urls } = fakeDeps(echoFrom);
    await expect(fetchCounts('bob', [], () => {}, deps)).resolves.toEqual([]);
    expect(urls).toHaveLength(0);
  });
});

describe('refreshCounts', () => {
  const fresh: Handler = (url) =>
    chart([{ name: `new-${url.searchParams.get('from')}`, playcount: '1' }]);
  const old = (name: string) => new Map([[name, 1]]);

  it('keeps finished periods and re-fetches the last one plus any new ones', async () => {
    const { deps, urls } = fakeDeps(fresh);
    const starts = [0, STEP, 2 * STEP, 3 * STEP];

    const counts = await refreshCounts(
      'bob',
      [old('p0'), old('p1'), old('p2')],
      starts,
      () => {},
      deps,
    );

    expect(counts.map((m) => [...m.keys()][0])).toEqual([
      'p0',
      'p1',
      `new-${2 * STEP}`,
      `new-${3 * STEP}`,
    ]);
    expect(urls).toHaveLength(2);
  });

  it('re-fetches everything when nothing is cached', async () => {
    const { deps, urls } = fakeDeps(fresh);
    await refreshCounts('bob', [], [0, STEP], () => {}, deps);
    expect(urls).toHaveLength(2);
  });

  it('drops cached periods beyond the current range', async () => {
    const { deps } = fakeDeps(fresh);
    const counts = await refreshCounts(
      'bob',
      [old('p0'), old('p1'), old('p2')],
      [0],
      () => {},
      deps,
    );
    expect(counts.map((m) => [...m.keys()][0])).toEqual(['p0']);
  });
});
