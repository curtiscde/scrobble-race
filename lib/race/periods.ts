import { START_YEAR, STEP } from "./constants";

/** One sampling period, labelled by the UTC month/year of its midpoint. */
export interface Bucket {
  from: number;
  to: number;
  y: number;
  mo: number;
}

const startOfStartYear = Date.UTC(START_YEAR, 0, 1) / 1000;

/**
 * Where the race begins: the account's registration time, but no earlier
 * than the start of START_YEAR. Unknown registration falls back to that too.
 */
export function accountStart(registeredUnix: number | undefined): number {
  const reg =
    registeredUnix === undefined || Number.isNaN(registeredUnix)
      ? startOfStartYear
      : registeredUnix;
  return Math.floor(Math.max(reg, startOfStartYear));
}

/** Start times (unix seconds) of every period from `startSec` up to, not including, `nowSec`. */
export function periodStarts(startSec: number, nowSec: number): number[] {
  const starts: number[] = [];
  for (let f = startSec; f < nowSec; f += STEP) starts.push(f);
  return starts;
}

export function makeBuckets(starts: number[]): Bucket[] {
  return starts.map((from) => {
    const to = from + STEP;
    const mid = new Date(((from + to) / 2) * 1000);
    return { from, to, y: mid.getUTCFullYear(), mo: mid.getUTCMonth() };
  });
}
