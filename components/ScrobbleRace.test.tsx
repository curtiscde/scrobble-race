/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { type CacheStorage, saveCache, toCache } from '@/lib/cache';
import { STEP } from '@/lib/race/constants';
import { ScrobbleRace, type ScrobbleRaceDeps } from './ScrobbleRace';

const REGISTERED = Date.UTC(2020, 0, 1) / 1000;
// Four periods since registration.
const NOW = REGISTERED + 3 * STEP + 60;

function memoryStorage(initial: Record<string, string> = {}): CacheStorage & {
  items: Map<string, string>;
} {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
    removeItem: (k) => void items.delete(k),
  };
}

/** Just enough of a Response for the client. */
const reply = (status: number, body: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

function fakeLastfm(artist: (from: number) => unknown) {
  const calls: URL[] = [];
  const fetch = async (input: string) => {
    const url = new URL(input, 'http://app');
    calls.push(url);
    if (url.searchParams.get('method') === 'user.getinfo') {
      return reply(200, {
        user: { playcount: '42', registered: { unixtime: String(REGISTERED) } },
      });
    }
    const from = Number(url.searchParams.get('from'));
    return reply(200, { weeklyartistchart: { artist: artist(from) } });
  };
  return { fetch, calls };
}

function renderApp(deps: ScrobbleRaceDeps) {
  return render(
    <ScrobbleRace
      deps={{ now: () => NOW, client: { sleep: async () => {} }, ...deps }}
    />,
  );
}

async function startAs(user: string) {
  fireEvent.change(await screen.findByLabelText('Last.fm username'), {
    target: { value: user },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Start the race' }));
}

describe('ScrobbleRace', () => {
  it('starts at setup when no username is stored', async () => {
    renderApp({ storage: memoryStorage() });
    expect(await screen.findByText('Connect your Last.fm')).toBeTruthy();
    expect(screen.getByText('Setup')).toBeTruthy();
  });

  it('fetches, caches and plays the race for a new username', async () => {
    const storage = memoryStorage();
    const { calls, fetch } = fakeLastfm(() => [
      { name: 'Air', playcount: '3' },
      { name: 'Bjork', playcount: '1' },
    ]);
    renderApp({ storage, client: { fetch, sleep: async () => {} } });

    await startAs('bob');

    expect(
      await screen.findByRole('slider', { name: 'Timeline' }),
    ).toBeTruthy();
    expect(screen.getByText('bob · 2020 – 2020')).toBeTruthy();
    expect(calls).toHaveLength(1 + 4);
    expect(calls.every((u) => u.pathname === '/api/lastfm')).toBe(true);
    expect(storage.items.get('scrobbleRace:user')).toBe('bob');
    expect([...storage.items.keys()]).toContain('scrobbleRace:data:bob:v4');
  });

  it('plays straight from the cache without calling Last.fm', async () => {
    const storage = memoryStorage({ 'scrobbleRace:user': 'bob' });
    saveCache(
      storage,
      toCache({
        user: 'bob',
        startSec: REGISTERED,
        playcount: 4,
        starts: [REGISTERED],
        counts: [new Map([['Air', 4]])],
        nowSec: NOW,
      }),
    );
    const { calls, fetch } = fakeLastfm(() => []);
    renderApp({ storage, client: { fetch } });

    expect(
      await screen.findByRole('slider', { name: 'Timeline' }),
    ).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it('shows the error, then lets you change the username', async () => {
    const storage = memoryStorage({ 'scrobbleRace:user': 'bob' });
    const fetch = async () =>
      reply(502, { error: 'Last.fm: User not found (code 6)' });
    renderApp({ storage, client: { fetch, sleep: async () => {} } });

    expect(
      await screen.findByText('Last.fm: User not found (code 6)'),
    ).toBeTruthy();
    expect(screen.getByText('bob · error')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Change username' }));
    const input = screen.getByLabelText('Last.fm username') as HTMLInputElement;
    expect(input.value).toBe('bob');
  });

  it('says so when the user has no scrobbles', async () => {
    const { fetch } = fakeLastfm(() => []);
    renderApp({ storage: memoryStorage(), client: { fetch } });

    await startAs('bob');

    expect(await screen.findByText('No scrobbles found')).toBeTruthy();
  });

  it('clears the cache and fetches again only after you confirm', async () => {
    const storage = memoryStorage();
    const { calls, fetch } = fakeLastfm(() => [
      { name: 'Air', playcount: '1' },
    ]);
    const confirm = jest.fn().mockReturnValueOnce(false).mockReturnValue(true);
    renderApp({ storage, confirm, client: { fetch } });
    await startAs('bob');
    await screen.findByRole('slider', { name: 'Timeline' });
    calls.length = 0;

    fireEvent.click(screen.getByRole('button', { name: /Clear cache/ }));
    expect(calls).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: /Clear cache/ }));
    await screen.findByRole('slider', { name: 'Timeline' });
    expect(calls).toHaveLength(1 + 4);
  });
});
