import type { LastfmQuery } from './types';

export type ParseResult =
  { ok: true; query: LastfmQuery } | { ok: false; error: string };

/** Last.fm usernames: 2–15 characters, starting with a letter. */
const USERNAME = /^[A-Za-z][A-Za-z0-9_-]{1,14}$/;
const WHOLE_NUMBER = /^\d+$/;

export const isValidUsername = (user: string): boolean => USERNAME.test(user);

const fail = (error: string): ParseResult => ({ ok: false, error });

/** Validates /api/lastfm query parameters. Nothing invalid is ever forwarded. */
export function parseQuery(params: URLSearchParams): ParseResult {
  const method = params.get('method');
  const user = params.get('user') ?? '';
  const from = params.get('from');
  const to = params.get('to');

  if (method !== 'user.getinfo' && method !== 'user.getweeklyartistchart') {
    return fail('method must be user.getinfo or user.getweeklyartistchart');
  }
  if (!USERNAME.test(user)) {
    return fail('user must be a valid Last.fm username');
  }

  if (method === 'user.getinfo') {
    if (from !== null || to !== null) {
      return fail('from and to are only allowed for user.getweeklyartistchart');
    }
    return { ok: true, query: { method, user } };
  }

  if (
    from === null ||
    to === null ||
    !WHOLE_NUMBER.test(from) ||
    !WHOLE_NUMBER.test(to) ||
    Number(from) >= Number(to)
  ) {
    return fail('from and to must be whole numbers with from < to');
  }
  return {
    ok: true,
    query: { method, user, from: Number(from), to: Number(to) },
  };
}
