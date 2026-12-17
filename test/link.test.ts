import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exact, fromLink, type Inputs, type SideInput, toLink } from '../src/link.ts';
import { study } from '../src/space.ts';
import { dice, randomSite } from './sites.ts';

const PLACE = 'Phrom Phong';
const good: Inputs = {
  corners: [[93.28, -28.41], [102.671, 10.472], [141.553, 1.082], [132.162, -37.801]],
  sides: [{ kind: 'road', width: 15.9, planned: 16, joins: 12 }, { kind: 'neighbour' }, { kind: 'water', width: null }, { kind: 'road', width: null, planned: null, joins: null }],
  use: 'office', station: false, storey: 3.35, show: 'low', off: ['slope', 'trees'],
};

test('catches a link that opens a different plot or different totals', () => {
  assert.deepEqual(fromLink(toLink(good, PLACE), PLACE), good);
  const roll = dice(12);
  for (let i = 0; i < 100; i++) {
    const s = randomSite(roll);
    const saved: Inputs = { corners: s.corners.map(exact), sides: s.sides as SideInput[], use: s.use, station: s.station, storey: s.storey, show: 'tower', off: [] };
    const opened = fromLink(toLink(saved, PLACE), PLACE)!;
    assert.deepEqual(opened, saved);
    const totals = (x: Inputs) => {
      const r = study({ ...s, corners: x.corners, sides: x.sides as typeof s.sides });
      return [r.plot, r.low.most?.total, r.tower.most?.total];
    };
    if (i < 30) assert.deepEqual(totals(opened), totals(saved));
  }
});

test('catches a damaged link being used', () => {
  const link = toLink(good, PLACE);
  const swap = (from: string | RegExp, to: string) => {
    const changed = link.replace(from, to);
    assert.notEqual(changed, link, `nothing was damaged by ${from}`);
    return changed;
  };
  const damaged = {
    'nothing in it': '#',
    'another place': swap('phrom-phong', 'asok'),
    'cut off in the middle': link.slice(0, 60),
    'two corners': swap(/plot=[^&]*/, 'plot=1,2_3,4').replace(/sides=[^&]*/, 'sides=n_n'),
    'a corner with one number': swap('93.28,-28.41', '93.28'),
    'a corner with three numbers': swap('93.28,-28.41', '93.28,-28.41,5'),
    'a corner that is not a number': swap('93.28', 'NaN'),
    'a corner in another country': swap('93.28', '93280'),
    'a number written as 1e3': swap('93.28', '1e3'),
    'fewer sides than corners': swap('_r&', '&'),
    'a side of an unknown kind': swap('r15.9p16-12', 'x15.9p16-12'),
    'a road of 0 m': swap('r15.9p16-12', 'r0'),
    'a road of 900 m': swap('r15.9p16-12', 'r900'),
    'a planned width the plan does not have': swap('p16', 'p90'),
    'a road width that is not a number': swap('r15.9p16-12', 'r1.2.3'),
    'an unknown building type': swap('use=office', 'use=toString'),
    'an unknown station answer': swap('station=no', 'station=maybe'),
    'storeys of 60 m': swap('storey=3.35', 'storey=60'),
    'an unknown class': swap('show=low', 'show=high'),
    'an unknown rule': swap('off=slope', 'off=constructor'),
    'a script': swap('93.28', '<script>'),
  };
  for (const [what, hash] of Object.entries(damaged)) assert.equal(fromLink(hash, PLACE), null, what);
});
