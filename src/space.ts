// What the law leaves on a plot. One calculation, read by the 3D view, the numbers and the checklist.
//
// The order follows the law. Choose the class (low or tower). For every storey, take the real outline, remove a
// strip along each side, then the part that breaks the road slope at the top of that storey: the legal floor.
// Then look at the ground. The building, its fire road, its way in and the trees must all fit on it at once.
// If they do not, the building gives up land on one side until they do.
import { grow, pieces, type Shape, share, size, strip, take } from './cut.ts';
import { distance, type Pt, signedArea } from './geo.ts';
import {
  aroundSetback, FIRE_ROAD, FORECOURT, frontSetback, LEAST_DEPTH, type Limit, PARAPET, PARKING_SPACE, SLOPE, TOWER, TOWER_FLOOR_RATIO,
  TOWER_ROAD, TREES_OF_OPEN, TWO_ROADS, type Use, USES, VERY_WIDE_ROAD, waterSetback, WIDE_ROAD, windowSetback, type Zone,
} from './law.ts';

export type Side =
  | { kind: 'neighbour' }
  /** `joins` is the width of the road at its far end, or null when nobody has checked it. */
  | { kind: 'road'; width: number; joins: number | null }
  | { kind: 'water'; width: number };

/** Side i runs from corner i to corner i + 1. */
export type Site = { corners: Pt[]; sides: Side[]; zone: Zone; use: Use; station: boolean; storey: number };
export type Off = ReadonlySet<Limit>;
export type Kind = 'low' | 'tower';

export type Floor = { shape: Shape; area: number; top: number };
export type Building = {
  floors: Floor[];
  total: number;
  /** The ground the building stands on, and its area. */
  base: Shape;
  cover: number;
  /** Open space and ground for trees the law asks for at this size. */
  open: number;
  trees: number;
  /** Ground left for trees once the building, the fire road and the way in are placed. */
  garden: Shape;
  fireRoad: Shape;
  /** To the roof deck, which decides the class. The slope is measured 1.2 m higher. */
  roof: number;
  besideRoad: boolean;
};
export type WhyNot = 'road' | 'wayIn' | 'noRoom' | 'tooLow' | 'forecourt';
export type Option = {
  /** Every storey before the ground is looked at. */
  legal: Floor[];
  /** The most floor area the rules allow, as one building. */
  most: Building | null;
  whyNot: WhyNot | null;
  /** The largest total the law allows here, and the rule that says so. */
  cap: Cap;
};
export type Cap = { limit: Limit | 'class'; area: number };
export type Study = { plot: number; low: Option; tower: Option };

const FAR = 1500; // metres, well past any plot
const HIGHEST = 120; // storeys, only reached with the slope switched off
/** Distances from the road to try for the front wall, besides the nearest one allowed. */
const STEP_BACK = [0, 7.5, 9, 10.5, 12, 14, 17, 20];

type Road = { width: number; joins: number | null; frontage: number; line: Pt[]; beyond: Pt[] };

const along = (a: Pt, b: Pt, d: number): Pt => {
  const long = distance(a, b) || 1;
  return [a[0] + ((b[0] - a[0]) * d) / long, a[1] + ((b[1] - a[1]) * d) / long];
};
const turn = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/** Corners anticlockwise, with each side still matched to its corners. */
function upright({ corners, sides }: Site): { corners: Pt[]; sides: Side[] } {
  if (signedArea(corners) > 0) return { corners, sides };
  const n = corners.length;
  return { corners: corners.toReversed(), sides: sides.map((_, i) => sides[(2 * n - 2 - i) % n]) };
}

/** Sides that face the same road, joined. A sharp bend starts another road. */
function roadsOf(corners: Pt[], sides: Side[]): Road[] {
  const n = corners.length;
  const at = (i: number) => corners[((i % n) + n) % n];
  const follows = (i: number) => {
    const [a, b] = [sides[(i - 1 + n) % n], sides[i]];
    if (a.kind !== 'road' || b.kind !== 'road' || a.width !== b.width) return false;
    const [p, q, r] = [at(i - 1), at(i), at(i + 1)];
    return Math.abs(turn(p, q, r)) < Math.SQRT1_2 * distance(p, q) * distance(q, r) && (q[0] - p[0]) * (r[0] - q[0]) + (q[1] - p[1]) * (r[1] - q[1]) > 0;
  };
  const roads: Road[] = [];
  for (let i = 0; i < n; i++) {
    const side = sides[i];
    if (side.kind !== 'road' || follows(i)) continue;
    let end = i + 1;
    while (end - i < n && follows(end % n)) end++;
    const line = Array.from({ length: end - i + 1 }, (_, k) => at(i + k));
    // The road goes on past the plot, so a part of the plot behind a neighbour still faces it.
    const beyond = [...line];
    if (turn(at(i - 1), at(i), at(i + 1)) > 0) beyond.unshift(along(line[0], line[1], -FAR));
    if (turn(at(end - 1), at(end), at(end + 1)) > 0) beyond.push(along(line.at(-1)!, line.at(-2)!, -FAR));
    const frontage = line.slice(1).reduce((s, p, k) => s + distance(line[k], p), 0);
    roads.push({ width: side.width, joins: side.joins, frontage, line, beyond });
  }
  return roads;
}

const joins = (road: Road, width: number) => road.joins === null || road.joins >= width;

/** The roads the height is measured from. */
function slopeRoads(roads: Road[]): Road[] {
  const widest = roads.reduce((a, b) => (b.width > a.width ? b : a), roads[0]);
  if (roads.length < 2) return roads;
  if (widest.width >= VERY_WIDE_ROAD.width && widest.frontage >= VERY_WIDE_ROAD.frontage) return [widest];
  if (roads.length > 2 || roads[0].width === roads[1].width) return roads;
  const narrow = roads[0] === widest ? roads[1] : roads[0];
  const corner = narrow.line.some((p) => widest.line.some((q) => distance(p, q) < 0.001));
  if (corner) return narrow.frontage <= TWO_ROADS ? [widest] : roads;
  const [a, b] = [widest.line[0], widest.line.at(-1)!];
  const apart = Math.max(...narrow.line.map((p) => Math.abs(turn(a, b, p)) / distance(a, b)));
  return apart <= TWO_ROADS && widest.frontage <= TWO_ROADS ? [widest] : roads;
}

/** Reg. 33 clause 1: 23 m to the roof deck, or 10,000 m². Reaching either one is enough. */
export const isTower = (roof: number, total: number) => roof >= TOWER.roof - 1e-6 || total >= TOWER.floorArea - 0.05;

/** The largest total the law allows before looking at the space. */
export function capOf(site: Site, kind: Kind, off: Off): Cap {
  const { corners, sides } = upright(site);
  const plot = signedArea(corners);
  const roads = roadsOf(corners, sides);
  const caps: Cap[] = [];
  if (!off.has('floorArea')) caps.push({ limit: 'floorArea', area: site.zone.floorRatio * plot });
  if (!off.has('bigBuildingRoad') && !site.station) {
    const step = site.zone.steps[site.use].find(({ road }) => {
      const rule = WIDE_ROAD[road];
      return !roads.some((r) => r.width >= road && r.frontage >= rule.frontage && joins(r, rule.joins));
    });
    if (step) caps.push({ limit: 'bigBuildingRoad', area: step.over });
  }
  if (kind === 'low') caps.push({ limit: 'class', area: TOWER.floorArea - 1 });
  else {
    if (!off.has('towerRoad') && !roads.some((r) => r.width >= TOWER_ROAD.bigWidth && r.frontage >= TOWER_ROAD.frontage && joins(r, TOWER_ROAD.bigWidth)))
      caps.push({ limit: 'towerRoad', area: TOWER_ROAD.bigOver });
    caps.push({ limit: 'class', area: TOWER_FLOOR_RATIO * plot });
  }
  return caps.reduce((a, b) => (b.area < a.area ? b : a));
}

export function study(site: Site, off: Off = new Set()): Study {
  return { plot: Math.abs(signedArea(site.corners)), low: low(site, off), tower: tower(site, off) };
}

function tower(site: Site, off: Off): Option {
  const cap = capOf(site, 'tower', off);
  const roads = roadsOf(...sidesOf(site));
  const none = (whyNot: WhyNot, legal: Floor[] = []): Option => ({ legal, most: null, whyNot, cap });
  if (!off.has('towerRoad') && !roads.some((r) => r.width >= TOWER_ROAD.width && r.frontage >= TOWER_ROAD.frontage && joins(r, TOWER_ROAD.width)))
    return none('road');
  const { legal, most, whyNot } = fill(site, 'tower', HIGHEST, cap.area, off);
  if (!most) return none(whyNot ?? 'noRoom', legal);
  // A building that stays under both lines is not a tower, so the low rules are the ones that apply.
  if (!isTower(most.roof, most.total)) return none('tooLow', legal);
  return { legal, most, whyNot: null, cap };
}

function low(site: Site, off: Off): Option {
  const cap = capOf(site, 'low', off);
  const upTo = (metres: number) => Math.floor(metres / site.storey + 1e-9);
  const underTower = Array.from({ length: HIGHEST }, (_, i) => i).findLast((n) => !isTower(n * site.storey, 0)) ?? 0;
  // A lower building may stand closer to its neighbours, so each height step is tried.
  const heights = new Set([upTo(9), upTo(15), underTower].map((n) => Math.min(n, underTower)));
  if (USES[site.use].housing) heights.add(Math.min(3, underTower)); // housing this low needs no forecourt
  let best: Filled = { legal: [], most: null, whyNot: 'noRoom' };
  const footprint = Math.abs(signedArea(site.corners)) * (off.has('openSpace') ? 1 : 1 - USES[site.use].openOfPlot);
  for (const n of [...heights].filter((n) => n > 0).sort((a, b) => b - a)) {
    if (best.most && n * footprint <= best.most.total) break; // even a full footprint would be smaller
    const next = fill(site, 'low', n, cap.area, off);
    if (!best.most || (next.most && next.most.total > best.most.total + 0.5)) best = next;
  }
  return { legal: best.legal, most: best.most, whyNot: best.most ? null : best.whyNot, cap };
}

const sidesOf = (site: Site): [Pt[], Side[]] => {
  const { corners, sides } = upright(site);
  return [corners, sides];
};

type Filled = { legal: Floor[]; most: Building | null; whyNot: WhyNot | null };

function fill(site: Site, kind: Kind, storeys: number, cap: number, off: Off, forecourt = 0): Filled {
  const [corners, sides] = sidesOf(site);
  const n = corners.length;
  const plot: Shape = [corners];
  const area = size(plot);
  const roads = roadsOf(corners, sides);
  const { housing, openOfPlot } = USES[site.use];
  const tall = kind === 'tower';
  const roof = storeys * site.storey;
  const on = (l: Limit) => !off.has(l);
  const clear = tall && on('fireRoad') ? FIRE_ROAD : 0;
  const around = on('sides') ? (tall ? aroundSetback(TOWER.roof) : aroundSetback(roof)) : 0;

  // Setbacks for this class.
  const away: Shape[] = [];
  const back = (line: Pt[], by: number) => by > 0 && away.push(strip(line, by));
  for (const r of roads) back(r.beyond, Math.max(clear, around, on('front') ? frontSetback(r.width) : 0));
  const facing = roads.map((r) => unit(r.line[0], r.line.at(-1)!));
  sides.forEach((side, i) => {
    const line = [corners[i], corners[(i + 1) % n]];
    if (side.kind === 'neighbour') {
      back(line, Math.max(clear, around, !tall && on('sides') ? windowSetback(roof) : 0));
      // A side that looks the same way as the road is the front of a plot set back from it.
      const way = unit(line[0], line[1]);
      if (forecourt && facing.some((f) => f[0] * way[0] + f[1] * way[1] > 0.7)) back(line, forecourt);
    }
    if (side.kind === 'water') back(line, Math.max(clear, around, on('water') ? waterSetback(side.width) : 0));
  });
  let ground = take(plot, ...away);

  // The way in must be wide enough all the way from the road to the building.
  const wayIn = Math.max(tall && on('towerRoad') ? TOWER_ROAD.frontage : 0, forecourt ? FORECOURT.way : 0);
  if (wayIn) {
    const open = take(plot, ...sides.flatMap((s, i) => (s.kind === 'road' ? [] : [strip([corners[i], corners[(i + 1) % n]], wayIn / 2 - 0.005)])));
    const reached = pieces(open).filter((p) => roads.some((r) => r.frontage >= wayIn - 0.01 && size(share(p, strip(r.line, 0.05))) > 0.0001));
    const before = ground;
    ground = reached.flatMap((p) => share(ground, p));
    if (!ground.length && before.length) return { legal: [], most: null, whyNot: 'wayIn' };
  }

  // Storey by storey, cut by the slope of the roads that count.
  const measured = on('slope') ? slopeRoads(roads) : [];
  const legal: Floor[] = [];
  for (let k = 1; k <= storeys; k++) {
    const top = k * site.storey;
    const cuts = measured.flatMap((r) => {
      const d = (top + PARAPET) / SLOPE - r.width;
      return d > 0 ? [strip(r.beyond, d)] : [];
    });
    const shape = cuts.length ? take(ground, ...cuts) : ground;
    if (size(shape) < 1) break;
    legal.push({ shape, area: size(shape), top });
  }

  // One building, on the piece of ground, with the garden side and the step back from the road that give the most floor area.
  const least = LEAST_DEPTH[kind];
  const wide = (s: Shape) => s.length > 0 && grow(s, -least / 2 + 0.005).length > 0;
  const enough = Math.ceil((TOWER.roof - 1e-6) / site.storey); // storeys that make a tower
  const mustBeTall = tall && cap < TOWER.floorArea && legal.length >= enough;

  type Try = { base: Shape; floors: Floor[]; sum: number; total: number };
  const build = (base: Shape): Try => {
    const floors: Floor[] = [];
    let sum = 0;
    let uncut: Shape | null = null;
    let floor = { shape: [] as Shape, area: 0 };
    for (const f of legal) {
      if (uncut !== f.shape) {
        const shape = share(f.shape, base); // storeys below the slope are all alike, so they are cut once
        floor = { shape, area: size(shape) };
        uncut = f.shape;
      }
      if (floor.area < 1) break;
      floors.push({ ...floor, top: f.top });
      sum += floor.area;
      if (sum >= cap) break;
    }
    // Floors only get smaller going up, so the last one that is wide enough can be found by halving.
    let [ok, thin] = [0, floors.length];
    if (thin && wide(floors[thin - 1].shape)) ok = thin;
    while (thin - ok > 1) {
      const mid = (ok + thin) >> 1;
      if (wide(floors[mid - 1].shape)) ok = mid;
      else thin = mid;
    }
    for (const f of floors.splice(ok)) sum -= f.area;
    return { base, floors, sum, total: Math.min(sum, cap) };
  };
  const onGround = (base: Shape) => {
    const ring = clear ? grow(base, clear) : base;
    return { ring, garden: take(plot, ring, ...wayToRoad(base, roads, clear)) };
  };
  /** What is left over, in m², of whichever need on the ground is tightest. Negative when something does not fit. */
  const spare = (base: Shape, garden: number, total: number) => {
    const open = Math.max(openOfPlot * area, site.zone.openOfFloor * total);
    return Math.min(on('openSpace') ? area - size(base) - open : Infinity, on('trees') ? garden - TREES_OF_OPEN * open : Infinity);
  };
  const check = (base: Shape): { left: number; built: Try | null } => {
    const garden = on('trees') ? size(onGround(base).garden) : 0;
    const left = spare(base, garden, 0);
    if (left < 0) return { left, built: null };
    const built = build(base);
    // Under 10,000 m² only the height makes it a tower, so a real floor must be left for the storey that reaches 23 m.
    const slim = mustBeTall ? cap - least * least - built.floors.slice(0, enough - 1).reduce((s, f) => s + f.area, 0) : Infinity;
    return { left: Math.min(spare(base, garden, built.total), slim), built };
  };

  let best: (Try & { way: Pt }) | null = null;
  const better = (t: Try) => {
    if (!t.floors.length) return false;
    if (!best || t.total > best.total + 0.5) return true;
    if (t.total < best.total - 0.5) return false;
    return t.floors.length < best.floors.length || (t.floors.length === best.floors.length && t.sum > best.sum + 0.5);
  };
  const main = slopeRoads(roads)[0] as Road | undefined;
  const ways = waysToGiveUpLand(corners);
  const inside = pieces(ground).filter(wide);
  for (const back of STEP_BACK) {
    // Standing further from the road only helps while the slope keeps the total under the limit.
    if (back && (!main || (best as Try | null)?.total === cap)) break;
    for (const whole of inside) {
      const piece = back ? (pieces(share(whole, farFrom(main!, back)))[0] ?? []) : whole;
      if (!wide(piece) || (back && size(piece) === size(whole))) continue;
      const all = check(piece);
      if (all.left >= 0) {
        if (better(all.built!)) best = { ...all.built!, way: ways[0] };
        continue; // everything fits, so no side has to give
      }
      for (const way of ways) {
        const reach = piece.flat().map((p) => p[0] * way[0] + p[1] * way[1]);
        // Give up no more land than needed: the shortest cut after which everything fits.
        let [few, most] = [{ t: Math.max(...reach), left: all.left }, { t: Math.min(...reach), left: NaN }];
        let found: Try | null = null;
        for (let i = 0; i < 60 && few.t - most.t > 0.0002; i++) {
          // Aim where the leftover should reach zero. Halve now and then, in case it does not run straight.
          const aim = i % 3 < 2 && most.left > 0 ? few.t - ((few.t - most.t) * few.left) / (few.left - most.left) : (few.t + most.t) / 2;
          const t = Math.min(few.t - 0.0001, Math.max(most.t + 0.0001, aim - 0.00005));
          const base = pieces(share(piece, halfPlane(way, t)))[0] ?? [];
          if (!wide(base)) {
            most = { t, left: NaN }; // too thin to be a building
            continue;
          }
          const { left, built } = check(base);
          if (left >= 0) [most, found] = [{ t, left }, built];
          else few = { t, left };
          if (found && left >= 0 && left < 0.01) break;
        }
        if (found && better(found)) best = { ...found, way };
      }
    }
  }
  if (!best) return { legal, most: null, whyNot: 'noRoom' };

  const { base, way } = best as Try & { way: Pt };
  const floors = trimTop((best as Try).floors, cap, way);
  const total = floors.reduce((s, f) => s + f.area, 0);
  const besideRoad = besideTheRoad(base, roads);
  if (on('forecourt') && !besideRoad && !forecourt && !(housing && floors.length <= 3)) {
    const deeper = fill(site, kind, storeys, cap, off, floors.length > 3 ? FORECOURT.high : FORECOURT.low);
    return deeper.most ? deeper : { ...deeper, whyNot: deeper.whyNot === 'wayIn' ? 'forecourt' : deeper.whyNot };
  }
  const { ring, garden } = onGround(base);
  const open = Math.max(openOfPlot * area, site.zone.openOfFloor * total);
  const most: Building = {
    floors, total, base, cover: size(base), open, trees: TREES_OF_OPEN * open, garden,
    fireRoad: clear ? take(share(ring, plot), base) : [], roof: floors.length * site.storey, besideRoad,
  };
  return { legal, most, whyNot: null };
}

/** Cuts the last floor back so that the floors add up to the limit exactly. */
function trimTop(floors: Floor[], cap: number, way: Pt): Floor[] {
  const below = floors.slice(0, -1);
  const last = floors.at(-1)!;
  const room = cap - below.reduce((s, f) => s + f.area, 0);
  if (last.area <= room) return floors;
  const reach = last.shape.flat().map((p) => p[0] * way[0] + p[1] * way[1]);
  let [small, big] = [Math.min(...reach), Math.max(...reach)];
  let shape: Shape = [];
  while (big - small > 0.0002) {
    const mid = (small + big) / 2;
    const s = share(last.shape, halfPlane(way, mid));
    if (size(s) <= room) [small, shape] = [mid, s];
    else big = mid;
  }
  return shape.length ? [...below, { shape, area: size(shape), top: last.top }] : below;
}

const unit = (a: Pt, b: Pt): Pt => {
  const long = distance(a, b) || 1;
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};

/** Everything on the near side of a line across the plot. */
function halfPlane([x, y]: Pt, t: number): Shape {
  const at = (along: number, across: number): Pt => [x * along - y * across, y * along + x * across];
  return [[at(t - 2 * FAR, -FAR), at(t, -FAR), at(t, FAR), at(t - 2 * FAR, FAR)]];
}

/** The land at least this far from the road. */
function farFrom(road: Road, by: number): Shape {
  const [dx, dy] = unit(road.line[0], road.line.at(-1)!);
  const [x, y] = road.line[0];
  return halfPlane([dy, -dx], x * dy - y * dx - by);
}

/** The directions in which a garden can be laid along one side of the plot. */
function waysToGiveUpLand(corners: Pt[]): Pt[] {
  const ways: Pt[] = [];
  corners.forEach((a, i) => {
    const [dx, dy] = unit(a, corners[(i + 1) % corners.length]);
    if (!ways.some((w) => w[0] * dy - w[1] * dx > 0.9998)) ways.push([dy, -dx]);
  });
  return ways;
}

/** The strip kept clear for fire engines when the fire road does not reach the public road by itself. */
function wayToRoad(base: Shape, roads: Road[], clear: number): Shape[] {
  if (!clear) return [];
  const road = roads.reduce<Road | null>((a, b) => (b.width >= TOWER_ROAD.width && b.frontage > (a?.frontage ?? 0) ? b : a), null) ?? roads[0];
  if (!road) return [];
  const [a, b] = [road.line[0], road.line.at(-1)!];
  const [dx, dy] = unit(a, b);
  const off = (p: Pt) => (p[0] - a[0]) * -dy + (p[1] - a[1]) * dx;
  const gap = Math.min(...base.flat().map(off));
  if (gap <= clear + 0.05) return [];
  const points = base[0];
  const middle = points.reduce((s, p) => s + (p[0] - a[0]) * dx + (p[1] - a[1]) * dy, 0) / points.length;
  const half = TOWER_ROAD.frontage / 2;
  const s = Math.min(Math.max(middle, half), Math.max(half, distance(a, b) - half));
  const at = (u: number, v: number): Pt => [a[0] + dx * u - dy * v, a[1] + dy * u + dx * v];
  return [[[at(s - half, -1), at(s + half, -1), at(s + half, gap), at(s - half, gap)]]];
}

/** Ordinance clause 53: the wall facing the road is longer than an eighth of the outline, and within 20 m of it. */
export function besideTheRoad(base: Shape, roads: Road[]): boolean {
  const outline = base[0] ?? [];
  const round = outline.reduce((s, p, i) => s + distance(p, outline[(i + 1) % outline.length]), 0);
  return roads.some((r) => {
    const near = strip(r.line, FORECOURT.within);
    const [fx, fy] = unit(r.line[0], r.line.at(-1)!);
    const front = outline.reduce((s, p, i) => {
      const q = outline[(i + 1) % outline.length];
      const [x, y] = unit(p, q);
      const mid: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const spot: Shape = [[[mid[0] - 0.01, mid[1] - 0.01], [mid[0] + 0.01, mid[1] - 0.01], [mid[0] + 0.01, mid[1] + 0.01], [mid[0] - 0.01, mid[1] + 0.01]]];
      return x * fx + y * fy > 0.7 && share(spot, near).length ? s + distance(p, q) : s;
    }, 0);
    return front > round * FORECOURT.frontShare;
  });
}

/** Parking the floor area asks for, and the floor area it takes by our assumption of 30 m² a space. */
export function parking(total: number, use: Use): { spaces: number; area: number } {
  const spaces = Math.ceil(total / USES[use].parkingPer - 1e-9);
  return { spaces, area: spaces * PARKING_SPACE };
}
