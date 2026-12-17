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
  /**
   * `width` is the road as it is today. `planned` is the width the city plan gives it, or null.
   * `joins` is the width of the road at its far end, or null when nobody has checked it.
   */
  | { kind: 'road'; width: number; planned: 12 | 16 | null; joins: number | null }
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
  /** The rule that stops it from being bigger. */
  stop: Stop | null;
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
/** Two lines that are not zone limits: 10,000 m² makes a building a tower, and a tower has at most 10 times its plot. */
export type Stop = Limit | 'class' | 'towerRatio';
export type Cap = { limit: Stop; area: number };
/** `given` is the strip of the plot that lies inside the planned road. */
export type Study = { plot: number; given: Shape; low: Option; tower: Option };

const FAR = 1500; // metres, well past any plot
const HIGHEST = 120; // storeys, only reached with the slope switched off
/** Distances from the road to try for the front wall, besides the nearest one allowed. */
const STEP_BACK = [0, 7.5, 9, 10.5, 12, 14, 17, 20];

/**
 * A road has three widths. `across` runs from the plot to the far side and feeds every distance.
 * `wide` feeds the size steps of the zone. `today` is what a fire engine can drive on now.
 */
type Widths = { across: number; wide: number; today: number; joins: number | null };
type Road = Widths & { frontage: number; line: Pt[]; beyond: Pt[] };
type NetSide = Exclude<Side, { kind: 'road' }> | ({ kind: 'road' } & Widths);
/** The plot that is left after the planned road has taken its strip, corners anticlockwise. */
type Net = Omit<Site, 'sides'> & { sides: NetSide[]; given: Shape };

const along = (a: Pt, b: Pt, d: number): Pt => {
  const long = distance(a, b) || 1;
  return [a[0] + ((b[0] - a[0]) * d) / long, a[1] + ((b[1] - a[1]) * d) / long];
};
const turn = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/**
 * Plan clause 45: land inside a planned road may only serve transport and the public, so the plot loses it.
 * Clause 36, last paragraph: for an existing road that the plan widens, the planned line is the road line for
 * every distance in the building rules, and the planned width counts for the size steps.
 * The widening is taken half on each side, and the lost strip no longer counts as plot (D26).
 */
function netOf(site: Site, off: Off): Net {
  const n = site.corners.length;
  const flip = signedArea(site.corners) < 0;
  const corners = flip ? site.corners.toReversed() : site.corners;
  const before = flip ? site.sides.map((_, i) => site.sides[(2 * n - 2 - i) % n]) : site.sides;
  const strips: { by: number; line: Pt[]; side: NetSide }[] = [];
  const sides = before.map((side): NetSide => {
    if (side.kind !== 'road') return side;
    const { width: today, joins } = side;
    const wide = Math.max(today, side.planned ?? 0);
    // With the widening switched off the land comes back, and the far side of the road stays where the plan puts it.
    return { kind: 'road', across: (today + wide) / 2, wide, today, joins };
  });
  if (!off.has('widening'))
    for (const r of roadsOf(corners, sides)) {
      const by = (r.wide - r.today) / 2;
      if (by > 0) strips.push({ by, line: r.beyond, side: { kind: 'road', across: r.wide, wide: r.wide, today: r.today, joins: r.joins } });
    }
  if (!strips.length) return { ...site, corners, sides, given: [] };
  const left = pieces(take([corners], ...strips.map((s) => strip(s.line, s.by))))[0]?.[0] ?? [];
  // Every side of what is left either lies on an old side, or is the new edge of the road.
  const from = ([x, y]: Pt, a: Pt, b: Pt) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (distance(a, b) ** 2 || 1)));
    return Math.hypot(x - a[0] - t * (b[0] - a[0]), y - a[1] - t * (b[1] - a[1]));
  };
  const named = left.map((a, i): NetSide => {
    const b = left[(i + 1) % left.length];
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const old = sides.findIndex((_, k) => from(mid, corners[k], corners[(k + 1) % n]) < 0.001);
    if (old >= 0) return sides[old];
    const near = (s: (typeof strips)[number]) => Math.abs(Math.min(...s.line.slice(1).map((p, k) => from(mid, s.line[k], p))) - s.by);
    return strips.reduce((x, y) => (near(y) < near(x) ? y : x)).side;
  });
  return { ...site, corners: left, sides: named, given: take([corners], [left]) };
}

/** Sides that face the same road, joined. A sharp bend starts another road. */
function roadsOf(corners: Pt[], sides: NetSide[]): Road[] {
  const n = corners.length;
  const at = (i: number) => corners[((i % n) + n) % n];
  const follows = (i: number) => {
    const [a, b] = [sides[(i - 1 + n) % n], sides[i]];
    if (a.kind !== 'road' || b.kind !== 'road' || a.wide !== b.wide || a.today !== b.today) return false;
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
    roads.push({ across: side.across, wide: side.wide, today: side.today, joins: side.joins, frontage, line, beyond });
  }
  return roads;
}

const joins = (road: Road, width: number) => road.joins === null || road.joins >= width;

/** The roads the height is measured from. */
function slopeRoads(roads: Road[]): Road[] {
  const widest = roads.reduce((a, b) => (b.across > a.across ? b : a), roads[0]);
  if (roads.length < 2) return roads;
  if (widest.across >= VERY_WIDE_ROAD.width && widest.frontage >= VERY_WIDE_ROAD.frontage) return [widest];
  if (roads.length > 2 || roads[0].across === roads[1].across) return roads;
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
export const capOf = (site: Site, kind: Kind, off: Off): Cap => cap(netOf(site, off), kind, off);

function cap(site: Net, kind: Kind, off: Off): Cap {
  const { corners, sides } = site;
  const plot = signedArea(corners);
  const roads = roadsOf(corners, sides);
  const caps: Cap[] = [];
  if (!off.has('floorArea')) caps.push({ limit: 'floorArea', area: site.zone.floorRatio * plot });
  if (!off.has('bigBuildingRoad') && !site.station) {
    const step = site.zone.steps[site.use].find(({ road }) => {
      const rule = WIDE_ROAD[road];
      return !roads.some((r) => r.wide >= road && r.frontage >= rule.frontage && joins(r, rule.joins));
    });
    if (step) caps.push({ limit: 'bigBuildingRoad', area: step.over });
  }
  if (kind === 'low') caps.push({ limit: 'class', area: TOWER.floorArea - 1 });
  else {
    if (!off.has('towerRoad') && !roads.some((r) => r.today >= TOWER_ROAD.bigWidth && r.frontage >= TOWER_ROAD.frontage && joins(r, TOWER_ROAD.bigWidth)))
      caps.push({ limit: 'towerRoad', area: TOWER_ROAD.bigOver });
    caps.push({ limit: 'towerRatio', area: TOWER_FLOOR_RATIO * plot });
  }
  return caps.reduce((a, b) => (b.area < a.area ? b : a));
}

export function study(site: Site, off: Off = new Set()): Study {
  const net = netOf(site, off);
  const plot = Math.abs(signedArea(site.corners));
  const nothing: Option = { legal: [], most: null, whyNot: 'noRoom', cap: { limit: 'widening', area: 0 } };
  if (!net.corners.length) return { plot, given: net.given, low: nothing, tower: nothing };
  return { plot, given: net.given, low: low(net, off), tower: tower(net, off) };
}

function tower(site: Net, off: Off): Option {
  const limit = cap(site, 'tower', off);
  const roads = roadsOf(site.corners, site.sides);
  const none = (whyNot: WhyNot, legal: Floor[] = []): Option => ({ legal, most: null, whyNot, cap: limit });
  // The law is silent on a road that is still to be widened, so only the width of today counts here (D26).
  if (!off.has('towerRoad') && !roads.some((r) => r.today >= TOWER_ROAD.width && r.frontage >= TOWER_ROAD.frontage && joins(r, TOWER_ROAD.width)))
    return none('road');
  const { legal, most, whyNot } = fill(site, 'tower', HIGHEST, limit, off);
  if (!most) return none(whyNot ?? 'noRoom', legal);
  // A building that stays under both lines is not a tower, so the low rules are the ones that apply.
  if (!isTower(most.roof, most.total)) return none('tooLow', legal);
  return { legal, most, whyNot: null, cap: limit };
}

function low(site: Net, off: Off): Option {
  const most = cap(site, 'low', off);
  const upTo = (metres: number) => Math.floor(metres / site.storey + 1e-9);
  const underTower = Array.from({ length: HIGHEST }, (_, i) => i).findLast((n) => !isTower(n * site.storey, 0)) ?? 0;
  // A lower building may stand closer to its neighbours, so each height step is tried.
  const heights = new Set([upTo(9), upTo(15), underTower].map((n) => Math.min(n, underTower)));
  if (USES[site.use].housing) heights.add(Math.min(3, underTower)); // housing this low needs no forecourt
  let best: Filled = { legal: [], most: null, whyNot: 'noRoom' };
  const footprint = Math.abs(signedArea(site.corners)) * (off.has('openSpace') ? 1 : 1 - USES[site.use].openOfPlot);
  for (const n of [...heights].filter((n) => n > 0).sort((a, b) => b - a)) {
    if (best.most && n * footprint <= best.most.total) break; // even a full footprint would be smaller
    const next = fill(site, 'low', n, most, off);
    if (!best.most || (next.most && next.most.total > best.most.total + 0.5)) best = next;
  }
  return { legal: best.legal, most: best.most, whyNot: best.most ? null : best.whyNot, cap: most };
}

type Filled = { legal: Floor[]; most: Building | null; whyNot: WhyNot | null };

function fill(site: Net, kind: Kind, storeys: number, { area: cap, limit: capRule }: Cap, off: Off, forecourt = 0): Filled {
  const { corners, sides } = site;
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
  for (const r of roads) back(r.beyond, Math.max(clear, around, on('front') ? frontSetback(r.across) : 0));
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
      const d = (top + PARAPET) / SLOPE - r.across;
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

  /** `whole` means that every floor the space allows is used. */
  type Try = { base: Shape; floors: Floor[]; sum: number; total: number; whole: boolean };
  const build = (base: Shape, limit: number): Try => {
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
      if (sum >= limit) break;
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
    return { base, floors, sum, total: Math.min(sum, limit), whole: true };
  };
  /** The same building with no more floors than the total needs. */
  const upTo = (t: Try, limit: number): Try => {
    if (t.total <= limit) return t;
    let [sum, n] = [0, 0];
    while (sum < limit) sum += t.floors[n++].area;
    return { base: t.base, floors: t.floors.slice(0, n), sum, total: limit, whole: n === t.floors.length };
  };
  const onGround = (base: Shape) => {
    const ring = clear ? grow(base, clear) : base;
    return { ring, garden: take(plot, ring, ...wayToRoad(base, roads, clear)) };
  };
  /**
   * The best building on this base, and how far the ground is from being used up: negative when the floors ask for
   * more open space than there is. Such a building still stands, with fewer floors.
   */
  const check = (base: Shape): { left: number; built: Try | null; atMost: number } => {
    const { openOfFloor } = site.zone;
    const spaces = on('openSpace') ? area - size(base) : Infinity;
    const gardens = on('trees') ? size(onGround(base).garden) / TREES_OF_OPEN : Infinity;
    const open = Math.min(spaces, gardens);
    const bare = open - openOfPlot * area;
    const full = build(base, cap);
    const atMost = full.total; // no part of this base can hold more
    if (bare < 0) return { left: bare, built: null, atMost };
    const limit = Math.min(cap, open / openOfFloor);
    const built = upTo(full, limit);
    // Under 10,000 m² only the height makes it a tower, so a real floor must be left for the storey that reaches 23 m.
    const mustBeTall = tall && limit < TOWER.floorArea && legal.length >= enough;
    const slim = mustBeTall ? limit - least * least - built.floors.slice(0, enough - 1).reduce((s, f) => s + f.area, 0) : Infinity;
    return { left: Math.min(bare, slim, open - openOfFloor * atMost), built: slim < 0 ? null : built, atMost };
  };

  let best: (Try & { way: Pt }) | null = null;
  const better = (t: Try) => {
    if (!t.floors.length) return false;
    if (!best || t.total > best.total + 0.5) return true;
    if (t.total < best.total - 0.5) return false;
    return t.floors.length < best.floors.length || (t.floors.length === best.floors.length && t.sum > best.sum + 0.5);
  };
  const starts = STEP_BACK.flatMap((back): { back: number; from: Road | null }[] => (back ? slopeRoads(roads).map((from) => ({ back, from })) : [{ back, from: null }]));
  const ways = waysToGiveUpLand(corners);
  const inside = pieces(ground).filter(wide);
  // Giving up land only makes the building smaller, so a base that cannot beat the best one is left at once.
  const beaten = (atMost: number) => atMost < (best?.total ?? 0) - 0.5;

  /** Gives up land on one side until everything fits. On a very small plot the garden may need a second side. */
  const fit = (piece: Shape, second: Pt | null) => {
    const all = check(piece);
    if (all.built && better(all.built)) best = { ...all.built, way: second ?? ways[0] };
    if (all.left >= 0 || beaten(all.atMost)) return;
    for (const way of ways) {
      if (second && Math.abs(way[0] * second[0] + way[1] * second[1]) > 0.7) continue;
      const reach = piece.flat().map((p) => p[0] * way[0] + p[1] * way[1]);
      // Give up no more land than needed: the shortest cut after which everything fits.
      let [few, most] = [{ t: Math.max(...reach), left: all.left }, { t: Math.min(...reach), left: NaN }];
      for (let i = 0; i < 60 && few.t - most.t > 0.0002; i++) {
        // Aim where the leftover should reach zero. Halve now and then, in case it does not run straight.
        const aim = i % 3 < 2 && most.left > 0 ? few.t - ((few.t - most.t) * few.left) / (few.left - most.left) : (few.t + most.t) / 2;
        const t = Math.min(few.t - 0.0001, Math.max(most.t + 0.0001, aim - 0.00005));
        const base = pieces(share(piece, halfPlane(way, t)))[0] ?? [];
        if (!wide(base)) {
          most = { t, left: NaN }; // too thin to be a building
          continue;
        }
        const { left, built, atMost } = check(base);
        if (built && better(built)) best = { ...built, way };
        if (left >= 0) most = { t, left };
        else few = { t, left };
        if (left >= 0 ? left < 0.01 : beaten(atMost)) break;
      }
      // A second side only helps a building that is already close to the least width.
      if (second || (most.left >= 0 && most.t - Math.min(...reach) > least + 4)) continue;
      for (const extra of [0.01, 1, 2, 4]) {
        const thin = pieces(share(piece, halfPlane(way, Math.min(...reach) + least + extra)))[0] ?? [];
        if (wide(thin)) fit(thin, way);
      }
    }
  };
  let idle = 0; // distances in a row that gave nothing better
  for (const { back, from } of starts) {
    // Standing further from the road only helps while the slope keeps the total under the limit.
    if (from && ((best as Try | null)?.total === cap || idle >= 2 * slopeRoads(roads).length)) break;
    const before = (best as Try | null)?.total ?? 0;
    for (const whole of inside) {
      const piece = from ? (pieces(share(whole, farFrom(from, back)))[0] ?? []) : whole;
      if (wide(piece) && !(from && size(piece) === size(whole))) fit(piece, null);
    }
    idle = ((best as Try | null)?.total ?? 0) > before + 0.5 ? 0 : idle + 1;
  }
  if (!best) return { legal, most: null, whyNot: 'noRoom' };

  const { base, way } = best as Try & { way: Pt };
  const floors = trimTop((best as Try).floors, (best as Try).total, way);
  const total = floors.reduce((s, f) => s + f.area, 0);
  const besideRoad = besideTheRoad(base, roads);
  if (on('forecourt') && !besideRoad && !forecourt && !(housing && floors.length <= 3)) {
    const deeper = fill(site, kind, storeys, { area: cap, limit: capRule }, off, floors.length > 3 ? FORECOURT.high : FORECOURT.low);
    return deeper.most ? deeper : { ...deeper, whyNot: deeper.whyNot === 'wayIn' ? 'forecourt' : deeper.whyNot };
  }
  const { ring, garden } = onGround(base);
  const open = Math.max(openOfPlot * area, site.zone.openOfFloor * total);
  // The total is capped, or every floor is used, or the ground can serve no more floors.
  const { whole } = best as Try;
  const need = on('trees') && (!on('openSpace') || size(garden) / TREES_OF_OPEN < area - size(base)) ? 'trees' : 'openSpace';
  const stop = total >= cap - 0.5 ? capRule : !whole ? need : !tall ? 'class' : measured.length ? 'slope' : null;
  const most: Building = {
    floors, total, base, cover: size(base), open, trees: TREES_OF_OPEN * open, garden,
    fireRoad: clear ? take(share(ring, plot), base) : [], roof: floors.length * site.storey, besideRoad, stop,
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
  const usable = roads.filter((r) => r.today >= TOWER_ROAD.width && r.frontage >= TOWER_ROAD.frontage);
  const ways = (usable.length ? usable : roads).map((road) => {
    const [a, b] = [road.line[0], road.line.at(-1)!];
    const [dx, dy] = unit(a, b);
    const gap = Math.min(...base.flat().map((p) => (p[0] - a[0]) * -dy + (p[1] - a[1]) * dx));
    return { a, b, dx, dy, gap };
  });
  if (!ways.length || ways.some((w) => w.gap <= clear + 0.05)) return [];
  const { a, b, dx, dy, gap } = ways.reduce((x, y) => (y.gap < x.gap ? y : x)); // the shortest way out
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
