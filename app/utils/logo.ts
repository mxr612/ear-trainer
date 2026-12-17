// The mark: sound spreading from a corner. do is a quarter disc, mi / sol / do′
// are quarter rings around it. Every shape has the same area and every gap the
// same width, so the rings thin out as they spread. Unit square, origin at the
// bottom-left corner.

export const LOGO_TONES = ["blue", "red", "yellow", "green"] as const;
export type LogoTone = (typeof LOGO_TONES)[number];

/** [inner, outer] radius of each shape, scaled so the last ring touches the edge. */
export function logoBands(core = 0.34, gap = 0.06, rings = 3): [number, number][] {
  const area = core * core; // a quarter ring between r and R has area ∝ R² − r²
  const bands: [number, number][] = [[0, core]];
  let outer = core;
  for (let k = 0; k < rings; k++) {
    const inner = outer + gap;
    outer = Math.sqrt(inner * inner + area);
    bands.push([inner, outer]);
  }
  return bands.map(([a, b]) => [a / outer, b / outer]);
}

const f = (v: number) => +v.toFixed(4);

/** SVG path of one band in a 1×1 viewBox (y grows downwards). */
export function bandPath([inner, outer]: [number, number]): string {
  const out = `M0 ${f(1 - outer)}A${f(outer)} ${f(outer)} 0 0 1 ${f(outer)} 1`;
  return inner === 0
    ? `${out}L0 1Z`
    : `${out}L${f(inner)} 1A${f(inner)} ${f(inner)} 0 0 0 0 ${f(1 - inner)}Z`;
}

/** Standalone SVG (for the favicon) with fixed colours. */
export function logoSvg(colors: Record<LogoTone, string>): string {
  const paths = logoBands()
    .map((b, i) => `<path fill="${colors[LOGO_TONES[i]!]}" d="${bandPath(b)}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">${paths}</svg>`;
}
