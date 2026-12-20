import { NO_STORE, cacheControlFor, upstreamUrl } from '@/lib/lastfm/server';
import { isLastfmError } from '@/lib/lastfm/types';
import { parseQuery } from '@/lib/lastfm/validate';

const errorResponse = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { 'Cache-Control': NO_STORE } });

/**
 * Proxies the two Last.fm methods the app uses, adding the API key on the
 * server so it never reaches the browser.
 */
export async function GET(request: Request): Promise<Response> {
  const parsed = parseQuery(new URL(request.url).searchParams);
  if (!parsed.ok) return errorResponse(400, parsed.error);

  const apiKey = process.env.LASTFM_API_KEY;
  if (!apiKey) {
    console.error('LASTFM_API_KEY is not set');
    return errorResponse(500, 'Server is not configured');
  }

  let body: unknown;
  try {
    const upstream = await fetch(upstreamUrl(parsed.query, apiKey));
    body = await upstream.json();
  } catch {
    return errorResponse(502, "Couldn't reach Last.fm");
  }

  if (isLastfmError(body)) {
    const message = String(body.message).replaceAll(apiKey, '[redacted]');
    return errorResponse(502, `Last.fm: ${message} (code ${body.error})`);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  return Response.json(body, {
    headers: { 'Cache-Control': cacheControlFor(parsed.query, nowSec) },
  });
}
