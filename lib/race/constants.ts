/** Earliest year the race starts from, regardless of account age. */
export const START_YEAR = 2011;

/** Periods sampled per year: roughly four a month. */
export const PERIODS_PER_YEAR = 48;

/** Length of one period in seconds (≈ 7.6 days). */
export const STEP = Math.round((365.25 / PERIODS_PER_YEAR) * 86400);

/** Periods in the rolling window: 48 periods ≈ 12 months. */
export const WINDOW = PERIODS_PER_YEAR;

/** Artists stored per period in the cache. */
export const CAP = 60;

/** Entries kept per frame. */
export const FRAME_ENTRIES = 40;

export const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export const PALETTE = [
  '#e8635a',
  '#f2a541',
  '#f6d35b',
  '#9bcf6b',
  '#4fbf9b',
  '#4bb4d8',
  '#6a8bd8',
  '#8f7bd8',
  '#c179c9',
  '#e57ba8',
  '#d98c5f',
  '#b7c95f',
  '#5fc9a8',
  '#5fa8c9',
  '#7f9cf2',
  '#a97bd8',
  '#d86fa0',
  '#e0a35f',
  '#cfd45f',
  '#6fd0b0',
  '#6fb8e0',
  '#9a8ce0',
  '#c98cd8',
  '#e08c8c',
] as const;
