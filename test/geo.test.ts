import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { area, contains, crossesItself, distance, parseCoordinate, type Pt, signedArea, thaiArea, toLatLon, toLocal } from '../src/geo.ts';
import type { CityMap } from '../src/map.ts';

const origin = { lat: 13.7306, lon: 100.5697 };
const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);
const L: Pt[] = [[0, 0], [40, 0], [40, 20], [20, 20], [20, 40], [0, 40]];

test('catches degrees used as metres, or longitude not narrowed for latitude', () => {
  // One degree at 13.73 north on the WGS84 ellipsoid, worked out by hand: 110,637 m up and 108,159 m across.
  near(toLocal(origin, { lat: origin.lat + 0.001, lon: origin.lon })[1], 110.637, 0.01);
  near(toLocal(origin, { lat: origin.lat, lon: origin.lon + 0.001 })[0], 108.159, 0.01);
});

test('catches a pasted coordinate landing somewhere other than where it came from', () => {
  const back = toLatLon(origin, toLocal(origin, { lat: 13.7279, lon: 100.5731 }));
  near(back.lat, 13.7279, 1e-9);
  near(back.lon, 100.5731, 1e-9);
});

test('catches an area that depends on the direction or the angle the plot is drawn at', () => {
  assert.equal(area(L), 1200);
  assert.equal(area([...L].reverse()), 1200);
  assert.equal(signedArea(L), -signedArea([...L].reverse()));
  const turned = L.map(([x, y]): Pt => [x * Math.cos(0.7) - y * Math.sin(0.7) + 300, x * Math.sin(0.7) + y * Math.cos(0.7) - 200]);
  near(area(turned), 1200, 1e-6);
});

test('catches an outline that crosses itself being taken as a plot', () => {
  assert.equal(crossesItself([[0, 0], [40, 40], [40, 0], [0, 40]]), true, 'bow tie');
  assert.equal(crossesItself([[0, 0], [40, 0], [40, 40], [20, 0], [0, 40]]), true, 'a corner touching the far edge');
  assert.equal(crossesItself([[0, 0], [40, 0], [20, 0], [20, 30]]), true, 'an edge folded back on itself');
});

test('catches honest shapes being refused', () => {
  assert.equal(crossesItself(L), false, 'L shape');
  assert.equal(crossesItself([[0, 0], [20, 0], [40, 0], [40, 40], [0, 40]]), false, 'a corner in the middle of a straight side');
  assert.equal(crossesItself([[0, 0], [4, 0], [4, 30], [34, 30], [34, 60], [0, 60]]), false, 'flag plot');
  assert.equal(crossesItself([[0, 0], [60, 0], [30, 20]]), false, 'triangle');
});

test('catches the notch of an L shape, or the land beside it, counted as inside the plot', () => {
  assert.equal(contains(L, [10, 30]), true);
  assert.equal(contains(L, [30, 30]), false);
  assert.equal(contains(L, [-10, 10]), false, 'looking east from here crosses the plot twice');
});

test('catches a Google Maps coordinate being misread', () => {
  const want = { lat: 13.7306, lon: 100.5697 };
  assert.deepEqual(parseCoordinate('13.7306, 100.5697'), want);
  assert.deepEqual(parseCoordinate(' (13.7306,100.5697) '), want);
  assert.deepEqual(parseCoordinate('https://www.google.com/maps/@13.7306,100.5697,17z'), want);
  assert.deepEqual(parseCoordinate('https://www.google.com/maps?q=13.7306,100.5697'), want);
  // A place link holds two pairs: where the screen is centred, and where the pin is. The pin is the place.
  assert.deepEqual(parseCoordinate('https://www.google.com/maps/place/X/@13.9,100.9,17z/data=!3m1!8m2!3d13.7306!4d100.5697'), want);
  const dms = parseCoordinate(`13°43'50.2"N 100°34'10.9"E`)!;
  near(dms.lat, 13.730611, 1e-6);
  near(dms.lon, 100.569694, 1e-6);
});

test('catches junk being read as a place', () => {
  for (const junk of ['', 'Sukhumvit 39', '13.7306', '113.7, 100.5', '13.7, 200.5', 'https://maps.app.goo.gl/abc123'])
    assert.equal(parseCoordinate(junk), null, junk);
});

test('catches a wrong Thai land unit', () => {
  assert.equal(thaiArea(1600), '1 rai 0 ngan 0 sq wah');
  assert.equal(thaiArea(2612), '1 rai 2 ngan 53 sq wah');
});

test('catches a map file that lost its station, its heights, or its scale', () => {
  const map: CityMap = JSON.parse(readFileSync('public/map/phromphong.json', 'utf8'));
  assert.equal(map.buildings.filter((b) => b.from === 'known').length, 54);
  assert.equal(map.stations[0].en, 'Phrom Phong');
  // A BTS platform is about 150 m long. If the scale were wrong, this would be too.
  const [p] = map.stations[0].platforms;
  near(Math.max(...p.flatMap((a) => p.map((b) => distance(a, b)))), 150, 6);
  for (const { line } of map.roads) for (const [x, y] of line) assert.ok(Math.abs(x) <= 450 && Math.abs(y) <= 450, 'road outside the map');
});
