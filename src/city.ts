// Questions about the city around a plot, answered from the map file alone.
import { contains, distance, meet, type Pt, signedArea } from './geo.ts';
import { PLANNED_ROADS } from './law.ts';
import type { CityMap, Road } from './map.ts';

/** Streets the public drives on, from big to small, with how far their middle can be from a plot that faces them. */
const PUBLIC: Record<string, number> = { primary: 24, tertiary: 13, residential: 10 };

const nearestOn = ([x, y]: Pt, [ax, ay]: Pt, [bx, by]: Pt): Pt => {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
  return [ax + t * (bx - ax), ay + t * (by - ay)];
};

/** The shortest distance between two outlines, 0 when they touch or overlap. */
export function gap(a: Pt[], b: Pt[]): number {
  const sides = (r: Pt[]) => r.map((p, i): [Pt, Pt] => [p, r[(i + 1) % r.length]]);
  if (contains(a, b[0]) || contains(b, a[0])) return 0;
  let least = Infinity;
  for (const [p, q] of sides(a))
    for (const [r, s] of sides(b)) {
      if (meet(p, q, r, s)) return 0;
      least = Math.min(least, distance(p, nearestOn(p, r, s)), distance(r, nearestOn(r, p, q)));
    }
  return least;
}

/** The nearest station, measured from the edge of its platform as plan clause 37 asks. */
export function nearestStation(map: CityMap, plot: Pt[]): { name: string; metres: number } | null {
  const all = map.stations.map((s) => ({ name: s.en, metres: Math.min(...s.platforms.map((p) => gap(p, plot))) }));
  return all.sort((a, b) => a.metres - b.metres)[0] ?? null;
}

/** The public street that each side of a plot faces, if any. The map has no road widths, so it says which, not how wide. */
export function streetsBeside(map: CityMap, corners: Pt[]): (Road | null)[] {
  const out = Math.sign(signedArea(corners));
  return corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const long = distance(a, b);
    if (long < 2) return null;
    const [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const normal: Pt = [uy * out, -ux * out];
    const spots = [0.25, 0.5, 0.75].map((t): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    let best: { road: Road; metres: number } | null = null;
    for (const road of map.roads) {
      const most = PUBLIC[road.kind];
      if (!most) continue;
      const hits = spots.flatMap((p) => {
        let least = Infinity;
        for (let k = 1; k < road.line.length; k++) {
          const [r, s] = [road.line[k - 1], road.line[k]];
          const q = nearestOn(p, r, s);
          const d = distance(p, q);
          const level = Math.abs(((s[0] - r[0]) * ux + (s[1] - r[1]) * uy) / (distance(r, s) || 1));
          if (level > 0.85 && (q[0] - p[0]) * normal[0] + (q[1] - p[1]) * normal[1] > 0.7 * d) least = Math.min(least, d);
        }
        return least <= most ? [least] : [];
      });
      if (hits.length < 2) continue;
      const metres = Math.min(...hits);
      if (!best || metres < best.metres) best = { road, metres };
    }
    return best?.road ?? null;
  });
}

/** The width the city plan gives a street, when it is in the plan's list of roads to widen. */
export const plannedWidth = (road: Road | null) => PLANNED_ROADS[road?.th ?? ''] ?? null;

const words = (s: string) => s.toLowerCase().normalize('NFC').split(/[\s,.()]+/).filter(Boolean);

/** A street or station by name, in English or Thai. Numbers must match in full, so 3 does not find 31. */
export function findByName(map: CityMap, typed: string): { name: string; at: Pt } | null {
  const want = words(typed);
  if (!want.length) return null;
  const score = (name?: string) => {
    if (!name) return 0;
    const have = words(name);
    const hit = want.every((w) => have.some((h) => (/\d/.test(w) ? h === w : h.includes(w))));
    return hit ? want.join('').length / have.join('').length : 0;
  };
  const places = [
    ...map.stations.map((s) => ({ name: `${s.en} station`, at: s.at, score: Math.max(score(s.en), score(s.th), score(`${s.en} station`)), long: 0 })),
    ...map.roads.map((r) => ({
      name: r.en ?? r.th ?? '',
      at: r.line[r.line.length >> 1],
      score: Math.max(score(r.en), score(r.th)),
      long: r.line.slice(1).reduce((s, p, i) => s + distance(r.line[i], p), 0),
    })),
  ].filter((p) => p.score > 0);
  return places.sort((a, b) => b.score - a.score || b.long - a.long)[0] ?? null;
}
