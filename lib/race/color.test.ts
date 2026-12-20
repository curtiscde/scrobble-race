import { createColorMap, shade } from './color';
import { PALETTE } from './constants';

describe('createColorMap', () => {
  it('assigns palette colours in order of first appearance', () => {
    const colorFor = createColorMap();
    expect(colorFor('A')).toBe(PALETTE[0]);
    expect(colorFor('B')).toBe(PALETTE[1]);
  });

  it("keeps an artist's colour stable", () => {
    const colorFor = createColorMap();
    const first = colorFor('A');
    colorFor('B');
    expect(colorFor('A')).toBe(first);
  });

  it('wraps around when the palette runs out', () => {
    const colorFor = createColorMap(['#000001', '#000002']);
    colorFor('A');
    colorFor('B');
    expect(colorFor('C')).toBe('#000001');
  });

  it('gives each map its own assignments', () => {
    const one = createColorMap();
    const two = createColorMap();
    one('A');
    expect(two('B')).toBe(PALETTE[0]);
  });
});

describe('shade', () => {
  it('shifts each channel by the amount', () => {
    expect(shade('#808080', -14)).toBe('#727272');
    expect(shade('#102030', 16)).toBe('#203040');
  });

  it('clamps channels to 0..255', () => {
    expect(shade('#05fa10', -14)).toBe('#00ec02');
    expect(shade('#05fa10', 14)).toBe('#13ff1e');
  });
});
