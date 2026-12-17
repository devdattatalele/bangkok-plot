// Every rectangle on a W by D plot with its road along one side. Plain arithmetic, and nothing shared with
// src/space.ts except the zone's numbers, so the two can disagree.
import type { Use, Zone } from '../src/law.ts';

export function brute(W: number, D: number, road: number, zone: Zone, use: Use, least = 12, step = 0.5): number {
  const plot = W * D;
  const minimum = use === 'condo' ? 0.3 * plot : 0.1 * plot;
  let best = 0;
  for (let wide = least; wide <= W - 12 + 1e-9; wide += step)
    for (let back = 0; back <= D - 12 - least; back += step)
      for (let deep = least; deep <= D - 12 - back + 1e-9; deep += step) {
        // The building and its 6 m fire road stand against one side. If they stand back from the road,
        // a 12 m way in is kept clear. What is left can be planted.
        const free = plot - (wide + 12) * (deep + 12) - 12 * back;
        const open = plot - wide * deep;
        if (free < minimum / 2 || open < minimum) continue;
        const limit = Math.min(zone.floorRatio * plot, open / zone.openOfFloor, (2 * free) / zone.openOfFloor);
        let sum = 0;
        for (let k = 1; k < 200 && sum < limit; k++) {
          const front = Math.max(6 + back, (k * 3.2 + 1.2) / 2 - road);
          const depth = 6 + back + deep - front;
          if (depth < least - 1e-9) break;
          sum += wide * depth;
        }
        best = Math.max(best, Math.min(sum, limit));
      }
  return best;
}
