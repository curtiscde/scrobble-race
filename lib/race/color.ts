import { PALETTE } from "./constants";

/**
 * Returns a lookup that gives each artist a palette colour on first sight
 * and keeps it for the lifetime of the map.
 */
export function createColorMap(
  palette: readonly string[] = PALETTE,
): (name: string) => string {
  const assigned = new Map<string, string>();
  return (name) => {
    let color = assigned.get(name);
    if (color === undefined) {
      color = palette[assigned.size % palette.length]!;
      assigned.set(name, color);
    }
    return color;
  };
}

/** Lightens (positive) or darkens (negative) a `#rrggbb` colour by `amt` per channel. */
export function shade(hex: string, amt: number): string {
  const c = hex.replace("#", "");
  return (
    "#" +
    [0, 2, 4]
      .map((i) => parseInt(c.slice(i, i + 2), 16) + amt)
      .map((v) => Math.max(0, Math.min(255, v)))
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}
