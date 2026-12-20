import { GET } from './route';

const KEY = 'secret-key-0123456789abcdef';
const fetchMock = jest.spyOn(global, 'fetch');

const call = (qs: string) => GET(new Request(`http://test/api/lastfm?${qs}`));
const upstreamReturns = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));

async function expectNoKey(res: Response) {
  const headers = JSON.stringify([...res.headers.entries()]);
  const body = await res.clone().text();
  expect(headers).not.toContain(KEY);
  expect(body).not.toContain(KEY);
  expect(body).not.toContain('api_key');
}

beforeEach(() => {
  fetchMock.mockReset();
  process.env.LASTFM_API_KEY = KEY;
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterAll(() => {
  delete process.env.LASTFM_API_KEY;
});

describe('GET /api/lastfm', () => {
  it('forwards a valid request with the key and returns Last.fm JSON', async () => {
    const body = { user: { name: 'bob', playcount: '42' } };
    upstreamReturns(body);

    const res = await call('method=user.getinfo&user=bob');

    expect(res.status).toBe(200);
    expect(await res.clone().json()).toEqual(body);
    expect(res.headers.get('cache-control')).toBe('public, s-maxage=300');
    const sent = new URL(String(fetchMock.mock.calls[0]![0]));
    expect(sent.searchParams.get('api_key')).toBe(KEY);
    expect(sent.searchParams.get('user')).toBe('bob');
    await expectNoKey(res);
  });

  it('caches finished weekly periods for a year', async () => {
    upstreamReturns({ weeklyartistchart: { artist: [] } });
    const res = await call(
      'method=user.getweeklyartistchart&user=bob&from=100&to=200',
    );
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=31536000, immutable',
    );
  });

  it('rejects invalid input with 400 without calling Last.fm', async () => {
    const res = await call('method=user.getlovedtracks&user=bob');

    expect(res.status).toBe(400);
    expect(await res.clone().json()).toEqual({
      error: 'method must be user.getinfo or user.getweeklyartistchart',
    });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 500 when the key is not configured', async () => {
    delete process.env.LASTFM_API_KEY;

    const res = await call('method=user.getinfo&user=bob');

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Server is not configured' });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('LASTFM_API_KEY'),
    );
  });

  it('passes Last.fm errors through as 502', async () => {
    upstreamReturns({ error: 6, message: 'User not found' }, 404);

    const res = await call('method=user.getinfo&user=nobody');

    expect(res.status).toBe(502);
    expect(await res.clone().json()).toEqual({
      error: 'Last.fm: User not found (code 6)',
    });
    expect(res.headers.get('cache-control')).toBe('no-store');
    await expectNoKey(res);
  });

  it('redacts the key if Last.fm ever echoes it in an error', async () => {
    upstreamReturns({ error: 10, message: `Invalid API key ${KEY}` });

    const res = await call('method=user.getinfo&user=bob');

    expect(res.status).toBe(502);
    await expectNoKey(res);
  });

  it('returns 502 when Last.fm cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));

    const res = await call('method=user.getinfo&user=bob');

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "Couldn't reach Last.fm" });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('returns 502 when Last.fm replies with something other than JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('<html>Bad gateway</html>', { status: 503 }),
    );

    const res = await call('method=user.getinfo&user=bob');

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "Couldn't reach Last.fm" });
  });
});
