import assert from 'node:assert/strict';
import { test } from 'node:test';
import { share, size, take } from '../src/cut.ts';
import { area, contains, type Pt } from '../src/geo.ts';
import { frontSetback, type Limit, LIMITS, PARAPET, ZONES } from '../src/law.ts';
import { capOf, isTower, type Option, parking, study } from '../src/space.ts';
import { brute } from './brute.ts';
import { dice, neighbour, randomSite, road, site } from './sites.ts';

const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`);
const total = (o: Option) => o.most?.total ?? 0;
const L: Pt[] = [[0, 0], [50, 0], [50, 25], [25, 25], [25, 50], [0, 50]];

const many = (n: number, seed: number) => {
  const roll = dice(seed);
  const sites = Array.from({ length: n }, () => randomSite(roll));
  assert.equal(new Set(sites.map((s) => JSON.stringify(s.corners))).size, n, 'the random plots repeat');
  return sites;
};

// The worked case of PLAN.md: 40 by 40 m, 16 m road, condo, storeys of 3.2 m. Y.10 is the zone that ships.

test('catches a tower that differs from the hand worked case', () => {
  const { most, cap } = study(site()).tower;
  // 7.5 m from the road, 22.70 m wide, and as deep as the slope leaves it.
  const byHand = [...Array(14).fill(26.5), 25.4, 23.8, 22.2, 20.6, 19, 17.4, 15.8, 14.2, 12.6].map((deep) => deep * 22.6996);
  assert.equal(most!.floors.length, 23);
  byHand.forEach((want, i) => near(most!.floors[i].area, want, 0.1, `floor ${i + 1}:`));
  near(most!.total, 12303.2, 0.5);
  near(most!.open, 492.1, 0.05);
  near(most!.trees, 246.1, 0.05);
  // The way in through the garden is 12 m wide and 1.5 m long.
  near(most!.cover + size(most!.fireRoad) + size(most!.garden) + 12 * 1.5, 1600, 0.05, 'the ground must add up to the plot:');
  assert.deepEqual(cap, { limit: 'floorArea', area: 12800 });
  assert.ok(most!.total < cap.area, 'the slope decides, not the floor area limit');
  assert.equal(parking(most!.total, 'condo').spaces, 103);
});

test('catches a planned road that takes no land, or distances measured from the old road line', () => {
  // 12 m today, 16 m in the plan: 2 m of the plot go, and what is left is 40 by 38 m on a 16 m road.
  const r = study(site({ sides: [road(12, 12, 16), neighbour, neighbour, neighbour] }));
  near(r.plot, 1600, 0.001);
  near(size(r.given), 80, 0.01);
  near(r.tower.cap.area, 8 * 1520, 0.1);
  const byHand = [...Array(13).fill(26), 25, 23.4, 21.8, 20.2, 18.6, 17, 15.4, 13.8, 12.2].map((deep) => deep * 22);
  assert.equal(r.tower.most!.floors.length, 22);
  byHand.forEach((want, i) => near(r.tower.most!.floors[i].area, want, 0.1, `floor ${i + 1}:`));
  near(r.tower.most!.total, 11118.8, 0.5);
  near(r.low.most!.total, 7 * 0.7 * 1520, 0.1);
  // A plan that asks for no more than the road already has changes nothing.
  assert.deepEqual(study(site({ sides: [road(16, 16, 16), neighbour, neighbour, neighbour] })), study(site()));
});

test('catches a tower allowed on a road that is only wide enough in the plan', () => {
  // The far end is left unknown, so only the width itself can refuse the tower.
  const narrow = (today: number) => study(site({ sides: [road(today, null, 16), neighbour, neighbour, neighbour] })).tower;
  assert.equal(narrow(9.9).whyNot, 'road');
  assert.notEqual(narrow(10).most, null);
  // The size steps of the zone do count the planned width. Plan clause 36 says so.
  const office = (planned: 16 | null) => capOf(site({ use: 'office', station: false, sides: [road(11, 11, planned), neighbour, neighbour, neighbour] }), 'tower', new Set());
  assert.deepEqual(office(null), { limit: 'bigBuildingRoad', area: 10000 });
  assert.equal(office(16).limit, 'floorArea');
});

// The same case in P.3, worked by hand first. It keeps the zone a matter of data.

test('catches a P.3 tower that differs from the hand worked case, with a station', () => {
  const { most, cap } = study(site({ zone: ZONES.P3 })).tower;
  const byHand = [...Array(13).fill(607.6), 585.9, 551.2, 516.5, 481.7, 447.0, 412.3, 306.6];
  assert.equal(most!.floors.length, byHand.length);
  byHand.forEach((want, i) => near(most!.floors[i].area, want, 0.1, `floor ${i + 1}:`));
  near(most!.total, 11200, 0.05);
  near(most!.open, 504, 0.01);
  near(size(most!.fireRoad), 740.4, 0.1);
  near(size(most!.garden), 252, 0.1);
  assert.equal(cap.limit, 'floorArea');
});

test('catches a P.3 tower that differs from the hand worked case, without a station', () => {
  const { most, cap } = study(site({ zone: ZONES.P3, station: false })).tower;
  assert.deepEqual(cap, { limit: 'bigBuildingRoad', area: 10000 });
  near(most!.floors[0].area, 616, 0.05);
  near(most!.total, 10000, 0.05);
  assert.equal(most!.floors.length, 17);
});

test('catches a low building that differs from the hand worked case', () => {
  for (const zone of [ZONES.P3, ZONES.Y10]) {
    const { most, legal } = study(site({ zone })).low;
    near(most!.total, 7840, 0.05);
    assert.equal(most!.floors.length, 7);
    near(legal[0].area, 34 * 35, 0.01, 'sides 3 m, front 2 m by clause 55, not 1.6 m:');
    assert.equal(parking(most!.total, 'condo').spaces, 66);
  }
});

test('catches a station that does nothing in Y.10, or that changes a condo there', () => {
  const at = (use: 'condo' | 'office', station: boolean, width: number) => total(study(site({ zone: ZONES.Y10, use, station, width })).tower);
  near(at('office', false, 10), 10000, 0.05);
  // 10,425 m² is the best of every rectangle, from test/brute.ts in 25 cm steps.
  near(at('office', true, 10), 10425, 30, 'an office on a 10 m road, with a station:');
  assert.equal(at('office', false, 12), at('office', true, 12), 'a 12 m road does the same as a station');
  assert.equal(at('condo', false, 10), at('condo', true, 10));
});

test('catches a building on the wrong side of 23 m or 10,000 m²', () => {
  assert.equal(isTower(22.9, 9999), false);
  assert.equal(isTower(23, 9999), true);
  assert.equal(isTower(22.9, 10000), true);
  assert.equal(isTower(22.9, 10001), true);
  // Seven storeys to 22.9 m stay low. Seven storeys to 23 m do not, so one storey goes.
  assert.equal(study(site({ storey: 22.9 / 7 })).low.most!.floors.length, 7);
  assert.equal(study(site({ storey: 23 / 7 })).low.most!.floors.length, 6);
  assert.ok(total(study(site({ size: [70, 70], width: 30 })).low) < 10000, 'a low building never reaches 10,000');
  // A condo of exactly 10,000 m² is allowed on a 16 m road. One more is not.
  assert.equal(capOf(site({ zone: ZONES.P3, station: false }), 'tower', new Set()).area, 10000);
});

test('catches a road or a frontage counted when it is just too small', () => {
  assert.equal(study(site({ width: 9.9 })).tower.whyNot, 'road');
  assert.notEqual(study(site({ width: 10 })).tower.most, null);
  near(frontSetback(9.9), 1.05, 1e-9);
  near(frontSetback(10), 1, 1e-9);
  assert.equal(capOf(site({ zone: ZONES.P3, station: false, width: 15.9 }), 'tower', new Set()).area, 5000);
  assert.equal(capOf(site({ zone: ZONES.P3, station: false, width: 16 }), 'tower', new Set()).area, 10000);
  // A wide plot that narrows to its road: 11.9 m or 12 m of frontage.
  const funnel = (front: number): Pt[] => [[-front / 2, 0], [front / 2, 0], [25, 12], [25, 60], [-25, 60], [-25, 12]];
  assert.equal(study(site({ corners: funnel(11.9) })).tower.whyNot, 'road');
  assert.notEqual(study(site({ corners: funnel(12) })).tower.most, null);
});

test('catches a road that counts as wide although it narrows before the next road', () => {
  assert.equal(capOf(site({ zone: ZONES.P3, station: false, sides: [road(16, 12), neighbour, neighbour, neighbour] }), 'tower', new Set()).area, 10000);
  assert.equal(capOf(site({ zone: ZONES.P3, station: false, sides: [road(16, 11.9), neighbour, neighbour, neighbour] }), 'tower', new Set()).area, 5000);
  assert.equal(study(site({ sides: [road(16, 9), neighbour, neighbour, neighbour] })).tower.whyNot, 'road');
});

test('catches height taken from the narrow road when the law gives the wide one', () => {
  const depth = (sides: Parameters<typeof site>[0]) => study(site({ size: [40, 40], ...sides })).tower.legal.length;
  const wideOnly = depth({ width: 30 });
  assert.equal(depth({ sides: [road(30), road(10), neighbour, neighbour] }), wideOnly, 'corner plot');
  assert.equal(depth({ sides: [road(30), neighbour, road(10), neighbour] }), wideOnly, 'plot between two roads');
  assert.ok(depth({ size: [40, 70], sides: [road(30), road(10), neighbour, neighbour] }) < depth({ size: [40, 70], width: 30 }), 'too long on the narrow road');
});

test('catches a tower reached by a strip narrower than 12 m, or a building with no way in', () => {
  const flag = (pole: number): Pt[] => [[0, 0], [pole, 0], [pole, 20], [50, 20], [50, 70], [0, 70]];
  assert.notEqual(study(site({ corners: flag(12.5) })).tower.most, null);
  // The road side is wide enough, but the way narrows behind it.
  const neck: Pt[] = [[0, 0], [20, 0], [20, 5], [10, 5], [10, 20], [50, 20], [50, 70], [0, 70]];
  assert.equal(study(site({ corners: neck })).tower.whyNot, 'wayIn');
  // Behind a 5 m strip there is no room for the 6 m road that a forecourt needs, so housing stays at 3 storeys.
  assert.equal(study(site({ corners: flag(5) })).low.most!.floors.length, 3);
  assert.equal(study(site({ corners: flag(5), use: 'office' })).low.most, null);
});

test('catches a building at the back of a flag plot without its 12 m forecourt', () => {
  const corners: Pt[] = [[0, 0], [8, 0], [8, 25], [50, 25], [50, 75], [0, 75]];
  const { most } = study(site({ corners })).low;
  assert.equal(most!.besideRoad, false);
  const front = Math.min(...most!.floors[0].shape.flat().filter(([x]) => x > 11).map(([, y]) => y));
  assert.ok(front >= 37 - 0.01, `the wall stands ${front - 25} m behind the front line`);
});

test('catches the wrong rule named as the one that stops the building', () => {
  const stop = (o: Parameters<typeof site>[0], kind: 'low' | 'tower' = 'tower', off: Limit[] = []) => study(site(o), new Set(off))[kind].most?.stop;
  assert.equal(stop({}), 'slope');
  assert.equal(stop({}, 'low'), 'class');
  assert.equal(stop({ zone: ZONES.P3 }), 'floorArea');
  assert.equal(stop({ zone: ZONES.P3, station: false }), 'bigBuildingRoad');
  assert.equal(stop({}, 'tower', ['slope']), 'floorArea');
  assert.equal(stop({ size: [26.5, 26.5] }, 'tower', ['slope', 'floorArea']), 'trees', '126 m² of garden serves 6,312 m², under 10 times the plot');
  assert.equal(stop({ size: [27, 27] }, 'tower', ['slope', 'floorArea']), 'towerRatio', '153 m² of garden serves 7,650 m², over 10 times the plot');
  // Whatever is named must give more space when it is switched off.
  for (const s of many(40, 21)) {
    const { most } = study(s).tower;
    if (!most?.stop || most.stop === 'class' || most.stop === 'towerRatio') continue;
    const without = study(s, new Set([most.stop])).tower.most!;
    assert.ok(without.total > most.total + 0.5, `${most.stop} is named, but without it the total stays ${most.total}`);
  }
});

test('catches a search that misses a bigger building, against every rectangle tried one by one', () => {
  const plots = [[26, 28, 16], [26, 30, 10], [30, 42, 16], [40, 40, 10], [40, 40, 12], [40, 40, 16], [40, 38, 16], [40, 35, 16], [40, 30, 20], [40, 25, 30], [30, 45, 12], [55, 35, 10], [40, 60, 10]];
  for (const zone of [ZONES.Y10, ZONES.P3]) for (const [w, d, width] of plots) {
    const found = total(study(site({ zone, size: [w, d], width })).tower);
    const tried = brute(w, d, width, zone, 'condo');
    assert.ok(found >= tried * 0.997, `${w} by ${d} m on a ${width} m road: found ${found.toFixed(0)}, but a rectangle gives ${tried.toFixed(0)}`);
    assert.ok(found <= tried * 1.03, `${w} by ${d} m on a ${width} m road: found ${found.toFixed(0)}, far more than any rectangle, ${tried.toFixed(0)}`);
  }
});

// The rest runs on many random plots, so it does not depend on the one shape we worked out by hand.

const toSide = ([x, y]: Pt, [ax, ay]: Pt, [bx, by]: Pt) => {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
};
/** The shortest distance between two shapes that do not overlap. */
const apart = (a: Pt[][], b: Pt[][]) => {
  const from = (p: Pt[][], q: Pt[][]) => p.flat().flatMap((c) => q.flatMap((ring) => ring.map((d, i) => toSide(c, d, ring[(i + 1) % ring.length]))));
  return Math.min(Infinity, ...from(a, b), ...from(b, a));
};

test('catches trees planted on the fire road, or ground counted twice', () => {
  let towers = 0;
  for (const s of many(250, 5)) {
    const r = study(s);
    for (const o of [r.low, r.tower]) {
      if (!o.most) continue;
      const { garden, fireRoad, floors, trees, open, cover } = o.most;
      if (o === r.tower) {
        towers++;
        // Measured from the garden to the wall, not read from the fire road the code says it left.
        const gap = apart(garden, o.most.base);
        assert.ok(gap >= 6 - 0.005, `trees ${gap.toFixed(2)} m from the wall of a tower`);
      }
      near(size(share(garden, fireRoad)), 0, 0.01, 'trees on the fire road:');
      near(size(share(garden, floors[0].shape)), 0, 0.01, 'trees under the building:');
      assert.ok(size(garden) >= trees - 0.05, `${size(garden)} m² of garden for ${trees} m² of trees`);
      assert.ok(area(s.corners) - cover >= open - 0.05);
      near(size(share(garden, r.given)), 0, 0.01, 'trees on the planned road:');
      assert.ok(size(garden) + size(fireRoad) + cover + size(r.given) <= area(s.corners) + 0.05);
    }
  }
  assert.ok(towers > 40, `only ${towers} towers were checked`);
});

test('catches a floor outside the plot or the legal space, and totals that do not add up', () => {
  for (const s of many(250, 6)) {
    const r = study(s);
    for (const [kind, o] of [['low', r.low], ['tower', r.tower]] as const) {
      if (!o.most) continue;
      near(o.most.floors.reduce((sum, f) => sum + size(f.shape), 0), o.most.total, 0.01, 'floors against total:');
      assert.ok(o.most.total <= capOf(s, kind, new Set()).area + 0.01);
      o.most.floors.forEach((f, i) => {
        near(size(take(f.shape, [s.corners])), 0, 0.01, 'outside the plot:');
        near(size(share(f.shape, r.given)), 0, 0.01, 'on the planned road:');
        near(size(take(f.shape, o.legal[i].shape)), 0, 0.01, 'outside the legal floor:');
      });
      assert.equal(isTower(o.most.roof, o.most.total), kind === 'tower');
    }
  }
});

test('catches a legal floor that is too close to a side or above the slope, measured without cutting', () => {
  const roll = dice(7);
  let [inside, outside] = [0, 0];
  for (let i = 0; i < 400; i++) {
    const [w, d, width] = [20 + roll() * 40, 20 + roll() * 50, 10 + roll() * 25];
    const s = site({ corners: [[0, 0], [w, 0], [w + roll() * 10, d], [-roll() * 10, d]], width });
    const { legal } = study(s).tower;
    for (let k = 0; k < 20 && legal.length; k++) {
      const floor = Math.floor(roll() * (legal.length + 3));
      const p: Pt = [roll() * (w + 20) - 10, roll() * (d + 5)];
      const clear = Math.min(...s.corners.map((a, j) => toSide(p, a, s.corners[(j + 1) % 4])));
      const height = (floor + 1) * 3.2 + PARAPET;
      const allowed = 2 * (width + p[1]); // the road runs along y = 0
      if (Math.abs(clear - 6) < 0.01 || Math.abs(height - allowed) < 0.02) continue; // on the line itself
      const want = contains(s.corners, p) && clear > 6 && height < allowed;
      const got = (legal[floor]?.shape ?? []).filter((ring) => contains(ring, p)).length % 2 === 1;
      assert.equal(got, want, `point ${p} on floor ${floor + 1}: ${clear.toFixed(2)} m clear, ${height.toFixed(1)} m high, ${allowed.toFixed(1)} m allowed`);
      want ? inside++ : outside++;
    }
  }
  assert.ok(inside > 300 && outside > 300, `${inside} points inside and ${outside} outside`);
});

test('catches a limit that adds space when it is switched on', () => {
  const roll = dice(8);
  const all = Object.keys(LIMITS) as Limit[];
  for (const s of many(60, 9)) {
    const others = all.filter(() => roll() < 0.25);
    for (const limit of all) {
      const on = study(s, new Set(others.filter((l) => l !== limit)));
      const off = study(s, new Set([...others, limit]));
      for (const kind of ['low', 'tower'] as const) {
        assert.ok(total(off[kind]) >= total(on[kind]) - 0.5, `${limit}, ${kind}: ${total(on[kind])} with it, ${total(off[kind])} without it, others off: ${others}`);
      }
    }
  }
});

test('catches an area that changes when the plot is turned, moved, or listed the other way round', () => {
  const roll = dice(10);
  for (const s of [...many(60, 11), site(), site({ corners: L })]) {
    const n = s.corners.length;
    const want = study(s);
    const a = roll() * 7;
    const turned = { ...s, corners: s.corners.map(([x, y]): Pt => [x * Math.cos(a) - y * Math.sin(a) + 40, x * Math.sin(a) + y * Math.cos(a) - 70]) };
    const reversed = { ...s, corners: s.corners.toReversed(), sides: s.sides.map((_, i) => s.sides[(2 * n - 2 - i) % n]) };
    const started = { ...s, corners: [...s.corners.slice(1), s.corners[0]], sides: [...s.sides.slice(1), s.sides[0]] };
    for (const [how, other] of [['turned', turned], ['reversed', reversed], ['from another corner', started]] as const) {
      const got = study(other);
      near(got.plot, want.plot, 0.001, how);
      for (const kind of ['low', 'tower'] as const) {
        near(total(got[kind]), total(want[kind]), 0.5, `${how}, ${kind}:`);
        assert.equal(got[kind].whyNot, want[kind].whyNot, `${how}, ${kind}`);
      }
    }
  }
});
