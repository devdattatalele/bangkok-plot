import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findByName, gap, nearestStation, streetsBeside } from '../src/city.ts';
import type { Pt } from '../src/geo.ts';
import type { CityMap } from '../src/map.ts';

const map = JSON.parse(readFileSync('public/map/phromphong.json', 'utf8')) as CityMap;
const box = (x: number, y: number, w: number, d: number): Pt[] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];

test('catches a station measured from its middle, or from a corner, and not from edge to edge', () => {
  near(gap(box(0, 0, 100, 10), box(40, 15, 5, 5)), 5);
  near(gap(box(0, 0, 10, 10), box(13, 14, 5, 5)), 5);
  assert.equal(gap(box(0, 0, 10, 10), box(5, 5, 20, 20)), 0);
  assert.equal(gap(box(0, 0, 50, 50), box(20, 20, 5, 5)), 0, 'a plot around a station');
  const one = { ...map, stations: [{ ...map.stations[0], platforms: [box(-100, -5, 200, 10)] }] };
  near(nearestStation(one, box(600, -5, 20, 20))!.metres, 500);
});

test('catches a road missed beside a plot, or found where there is none', () => {
  const street = { kind: 'residential', en: 'Soi Test', line: [[-50, -5], [100, -5]] as Pt[] };
  const lane = { kind: 'footway', en: 'A path', line: [[45, -50], [45, 100]] as Pt[] };
  const city = { ...map, roads: [street, lane] };
  const names = (c: Pt[]) => streetsBeside(city, c).map((r) => r?.en ?? null);
  assert.deepEqual(names(box(0, 0, 40, 40)), ['Soi Test', null, null, null]);
  assert.deepEqual(names(box(0, 0, 40, 40).toReversed()), [null, null, 'Soi Test', null], 'listed the other way round');
  assert.deepEqual(names(box(0, 8, 40, 40)), [null, null, null, null], 'too far to face it');
  // On a thin plot the back is near the street too, but it looks the other way.
  assert.deepEqual(streetsBeside({ ...map, roads: [{ ...street, kind: 'tertiary' }] }, box(0, 0, 40, 6)).map(Boolean), [true, false, false, false]);
  // The sample plot on the real map.
  const sample: Pt[] = [[93.28, -28.41], [102.671, 10.472], [141.553, 1.082], [132.162, -37.801]];
  assert.equal(streetsBeside(map, sample)[0]?.en, 'Soi Sukhumvit 39');
});

test('catches a street name that finds nothing, or the wrong street', () => {
  const found = (s: string) => findByName(map, s)?.name ?? null;
  assert.equal(found('Sukhumvit 39'), 'Soi Sukhumvit 39');
  assert.equal(found('  soi SUKHUMVIT   39 '), 'Soi Sukhumvit 39');
  assert.equal(found('Phrom Phong'), 'Phrom Phong station');
  assert.equal(found('พร้อมพงษ์'), 'Phrom Phong station');
  const thai = map.roads.find((r) => r.en === 'Soi Sukhumvit 39' && r.th)!.th!;
  assert.equal(found(thai), 'Soi Sukhumvit 39');
  assert.equal(found('Sukhumvit 3'), null, '3 is not 39');
  for (const nothing of ['', '  ', 'Oxford Street', '99999']) assert.equal(found(nothing), null, nothing);
});

function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
}
