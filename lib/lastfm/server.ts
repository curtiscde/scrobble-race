import type { LastfmQuery } from './types';

const ENDPOINT = 'https://ws.audioscrobbler.com/2.0/';
const DAY = 86400;

export const NO_STORE = 'no-store';

/** The Last.fm request for a validated query. Server-only: it contains the key. */
export function upstreamUrl(query: LastfmQuery, apiKey: string): string {
  const params = new URLSearchParams({
    method: query.method,
    user: query.user,
    api_key: apiKey,
    format: 'json',
  });
  if (query.method === 'user.getweeklyartistchart') {
    params.set('from', String(query.from));
    params.set('to', String(query.to));
  }
  return `${ENDPOINT}?${params}`;
}

/**
 * Weekly periods that ended over a day ago never change, so the CDN can keep
 * them for a year. Everything else is cached briefly.
 */
export function cacheControlFor(query: LastfmQuery, nowSec: number): string {
  if (query.method === 'user.getweeklyartistchart' && query.to < nowSec - DAY) {
    return 'public, s-maxage=31536000, immutable';
  }
  return 'public, s-maxage=300';
}
