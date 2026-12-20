/** The Last.fm methods the app is allowed to call through /api/lastfm. */
export type LastfmMethod = 'user.getinfo' | 'user.getweeklyartistchart';

export type LastfmQuery =
  | { method: 'user.getinfo'; user: string }
  | {
      method: 'user.getweeklyartistchart';
      user: string;
      from: number;
      to: number;
    };

/** Last.fm's error body, sent with either a 200 or a 4xx status. */
export interface LastfmError {
  error: number;
  message: string;
}

export interface UserInfoResponse {
  user: {
    name: string;
    playcount: string;
    registered?: { unixtime: string };
  };
}

export interface LastfmChartArtist {
  name: string;
  playcount: string;
}

export interface WeeklyArtistChartResponse {
  weeklyartistchart?: {
    /** A single artist comes back as an object rather than a one-item array. */
    artist?: LastfmChartArtist[] | LastfmChartArtist;
  };
}

export function isLastfmError(body: unknown): body is LastfmError {
  return (
    typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof body.error === 'number'
  );
}
