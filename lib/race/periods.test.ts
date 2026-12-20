import { START_YEAR, STEP } from './constants';
import { accountStart, makeBuckets, periodStarts } from './periods';

const utc = (y: number, m: number, d: number) => Date.UTC(y, m, d) / 1000;

describe('accountStart', () => {
  it('uses the registration time when it is after the start year', () => {
    expect(accountStart(utc(2015, 5, 3))).toBe(utc(2015, 5, 3));
  });

  it('clamps older accounts to the start of START_YEAR', () => {
    expect(accountStart(utc(2006, 1, 1))).toBe(utc(START_YEAR, 0, 1));
  });

  it('falls back to the start of START_YEAR when registration is unknown', () => {
    expect(accountStart(undefined)).toBe(utc(START_YEAR, 0, 1));
    expect(accountStart(Number.NaN)).toBe(utc(START_YEAR, 0, 1));
  });
});

describe('periodStarts', () => {
  it('steps from the start in STEP increments, stopping before now', () => {
    expect(periodStarts(1000, 1000 + 3 * STEP)).toEqual([
      1000,
      1000 + STEP,
      1000 + 2 * STEP,
    ]);
  });

  it('includes a final partial period', () => {
    expect(periodStarts(0, STEP + 1)).toEqual([0, STEP]);
  });

  it('is empty when the start is not before now', () => {
    expect(periodStarts(500, 500)).toEqual([]);
  });
});

describe('makeBuckets', () => {
  it('spans one STEP per bucket', () => {
    const [b] = makeBuckets([utc(2012, 2, 1)]);
    expect(b).toMatchObject({
      from: utc(2012, 2, 1),
      to: utc(2012, 2, 1) + STEP,
    });
  });

  it('labels each bucket with the UTC year and month of its midpoint', () => {
    const [jan, straddle, newYear] = makeBuckets([
      utc(2011, 0, 1),
      utc(2011, 0, 29), // midpoint falls on 1 Feb
      utc(2011, 11, 29), // midpoint falls in January of the next year
    ]);
    expect(jan).toMatchObject({ y: 2011, mo: 0 });
    expect(straddle).toMatchObject({ y: 2011, mo: 1 });
    expect(newYear).toMatchObject({ y: 2012, mo: 0 });
  });
});
