// Plots for the tests.
import { crossesItself, type Pt } from '../src/geo.ts';
import { ZONES } from '../src/law.ts';
import type { Side, Site } from '../src/space.ts';

export const neighbour: Side = { kind: 'neighbour' };
export const road = (width: number, joins: number | null = width, planned: 12 | 16 | null = null): Side => ({ kind: 'road', width, planned, joins });

/** A plot with its first side on the road. The worked case in PLAN.md unless told otherwise. */
export const site = (o: Partial<Site> & { size?: [number, number]; width?: number } = {}): Site => {
  const [w, d] = o.size ?? [40, 40];
  const corners: Pt[] = o.corners ?? [[0, 0], [w, 0], [w, d], [0, d]];
  return {
    corners,
    sides: o.sides ?? corners.map((_, i) => (i === 0 ? road(o.width ?? 16) : neighbour)),
    zone: o.zone ?? ZONES.Y10,
    use: o.use ?? 'condo',
    station: o.station ?? true,
    storey: o.storey ?? 3.2,
  };
};

/** The same numbers every run, so a failure can be found again. This is mulberry32, in whole 32 bit steps. */
export function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plots of every kind: boxes, dented shapes, corner plots, through plots, flags. */
export function randomSite(roll: () => number): Site {
  const widths = [3, 6, 9.9, 10, 12, 15.9, 16, 20, 30, 80];
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(roll() * xs.length) % xs.length];
  const angle = roll() * 7;
  const turned = (p: Pt): Pt => [p[0] * Math.cos(angle) - p[1] * Math.sin(angle) + 130, p[0] * Math.sin(angle) + p[1] * Math.cos(angle) - 90];
  for (;;) {
    let corners: Pt[];
    const kind = roll();
    if (kind < 0.35) {
      const [w, d] = [12 + roll() * 60, 12 + roll() * 70];
      corners = [[0, 0], [w, 0], [w, d], [0, d]];
    } else if (kind < 0.5) {
      const [pole, long, w, d] = [5 + roll() * 12, 8 + roll() * 25, 25 + roll() * 30, 20 + roll() * 40];
      corners = [[0, 0], [pole, 0], [pole, long], [w, long], [w, long + d], [0, long + d]];
    } else {
      const n = 3 + Math.floor(roll() * 6);
      const r = 18 + roll() * 45;
      corners = Array.from({ length: n }, (_, i): Pt => {
        const a = (i / n) * 2 * Math.PI;
        const k = r * (0.5 + roll() * 0.5);
        return [k * Math.cos(a), k * Math.sin(a)];
      });
    }
    corners = corners.map(turned);
    if (crossesItself(corners)) continue;
    const sides = corners.map(() => neighbour);
    const side = () => {
      const width = pick(widths);
      return road(width, width, pick([null, null, 12, 16] as const));
    };
    sides[0] = side();
    if (roll() < 0.4) sides[1 + Math.floor(roll() * (corners.length - 1))] = side();
    if (roll() < 0.1) sides[corners.length - 1] = { kind: 'water', width: pick([6, 20]) };
    return { corners, sides, zone: pick([ZONES.P3, ZONES.Y10]), use: pick(['condo', 'office'] as const), station: roll() < 0.5, storey: pick([2.8, 3.2, 4]) };
  }
}
