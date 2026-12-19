/** Milliseconds per animation step at the slider's slow (0) and fast (100) ends. */
export const SPD_SLOW = 3600;
export const SPD_FAST = 70;

/** Periods are sampled four times a month. */
const STEPS_PER_MONTH = 4;

/** Maps the speed slider (0..100) to milliseconds per step. */
export function sliderToSpeed(slider: number): number {
  return SPD_SLOW - (slider / 100) * (SPD_SLOW - SPD_FAST);
}

/** Maps milliseconds per step back to the speed slider (0..100). */
export function speedToSlider(msPerStep: number): number {
  return ((SPD_SLOW - msPerStep) / (SPD_SLOW - SPD_FAST)) * 100;
}

/** Playback rate for the hint text, e.g. "0.8" months/sec. */
export function monthsPerSecond(msPerStep: number): string {
  return (1000 / msPerStep / STEPS_PER_MONTH).toFixed(1);
}
