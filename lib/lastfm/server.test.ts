import { cacheControlFor, upstreamUrl } from './server';

const DAY = 86400;
const NOW = 1_800_000_000;

describe('upstreamUrl', () => {
  it('builds a Last.fm URL with the key, JSON format and query', () => {
    const url = new URL(
      upstreamUrl(
        { method: 'user.getweeklyartistchart', user: 'bob', from: 1, to: 2 },
        'KEY',
      ),
    );
    expect(url.origin + url.pathname).toBe(
      'https://ws.audioscrobbler.com/2.0/',
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      method: 'user.getweeklyartistchart',
      user: 'bob',
      api_key: 'KEY',
      format: 'json',
      from: '1',
      to: '2',
    });
  });

  it('omits from/to when absent', () => {
    const url = new URL(
      upstreamUrl({ method: 'user.getinfo', user: 'bob' }, 'K'),
    );
    expect(url.searchParams.has('from')).toBe(false);
    expect(url.searchParams.has('to')).toBe(false);
  });
});

describe('cacheControlFor', () => {
  const chart = (to: number) => ({
    method: 'user.getweeklyartistchart' as const,
    user: 'bob',
    from: to - 7 * DAY,
    to,
  });

  it('caches finished weekly periods for a year', () => {
    expect(cacheControlFor(chart(NOW - DAY - 1), NOW)).toBe(
      'public, s-maxage=31536000, immutable',
    );
  });

  it('caches recent or current periods for 5 minutes', () => {
    expect(cacheControlFor(chart(NOW - DAY), NOW)).toBe('public, s-maxage=300');
    expect(cacheControlFor(chart(NOW + DAY), NOW)).toBe('public, s-maxage=300');
  });

  it('caches user info for 5 minutes', () => {
    expect(cacheControlFor({ method: 'user.getinfo', user: 'bob' }, NOW)).toBe(
      'public, s-maxage=300',
    );
  });
});
