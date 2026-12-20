import {
  SPD_FAST,
  SPD_SLOW,
  monthsPerSecond,
  sliderToSpeed,
  speedToSlider,
} from './speed';

describe('sliderToSpeed', () => {
  it("maps the slider's ends to the slowest and fastest step times", () => {
    expect(sliderToSpeed(0)).toBe(SPD_SLOW);
    expect(sliderToSpeed(100)).toBe(SPD_FAST);
  });

  it('is linear between the ends', () => {
    expect(sliderToSpeed(50)).toBe((SPD_SLOW + SPD_FAST) / 2);
  });
});

describe('speedToSlider', () => {
  it('is the inverse of sliderToSpeed', () => {
    for (const v of [0, 12.5, 50, 91, 100]) {
      expect(speedToSlider(sliderToSpeed(v))).toBeCloseTo(v, 10);
    }
  });

  it('places the default 300ms step near the fast end', () => {
    expect(speedToSlider(300)).toBeCloseTo(93.48, 2);
  });
});

describe('monthsPerSecond', () => {
  it('formats months per second to one decimal place, at 4 steps per month', () => {
    expect(monthsPerSecond(250)).toBe('1.0');
    expect(monthsPerSecond(300)).toBe('0.8');
    expect(monthsPerSecond(SPD_FAST)).toBe('3.6');
  });
});
