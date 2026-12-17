// Breaks the code on purpose, one line at a time, in a copy, and checks that the named test fails.
// Run: npm run break
import { execFile } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

type Break = { file: string; from: string; to: string; caughtBy: string };
const BREAKS: Break[] = [
  { file: 'src/geo.ts', from: '(A / Math.sqrt(w)) * Math.cos(rad)', to: '(A / Math.sqrt(w))', caughtBy: 'degrees used as metres' },
  { file: 'src/geo.ts', from: 'origin.lat + p[1] / m.lat', to: 'origin.lat + p[1] / m.lon', caughtBy: 'landing somewhere other' },
  { file: 'src/geo.ts', from: 'Math.abs(signedArea(ring))', to: 'signedArea(ring)', caughtBy: 'depends on the direction' },
  { file: 'src/geo.ts', from: 's1 * s2 < 0 && s3 * s4 < 0', to: 'false', caughtBy: 'crosses itself being taken' },
  { file: 'src/geo.ts', from: 'if (i === 0 && j === n - 1) continue;', to: '', caughtBy: 'honest shapes being refused' },
  { file: 'src/geo.ts', from: 'inside = !inside', to: 'inside = true', caughtBy: 'notch of an L shape' },
  { file: 'src/geo.ts', from: 'new RegExp(`!3d${num}!4d${num}`),', to: '', caughtBy: 'coordinate being misread' },
  { file: 'src/geo.ts', from: 'Math.abs(lat) <= 90 &&', to: '', caughtBy: 'junk being read' },
  { file: 'src/geo.ts', from: 'Math.round(m2 / 4)', to: 'Math.round(m2)', caughtBy: 'Thai land unit' },
  { file: 'public/map/phromphong.json', from: '"known"', to: '"guess"', caughtBy: 'map file that lost' },
  { file: 'src/law.ts', from: 'PARAPET = 1.2', to: 'PARAPET = 0', caughtBy: 'tower that differs from the hand worked case' },
  { file: 'src/space.ts', from: "has('bigBuildingRoad') && !site.station", to: "has('bigBuildingRoad') && false", caughtBy: 'P.3 tower that differs from the hand worked case, without' },
  { file: 'src/law.ts', from: 'openOfFloor: 0.045', to: 'openOfFloor: 0.04', caughtBy: 'P.3 tower that differs from the hand worked case, with a' },
  { file: 'src/space.ts', from: 'across: r.wide, wide: r.wide', to: 'across: r.today, wide: r.wide', caughtBy: 'distances measured from the old road line' },
  { file: 'src/space.ts', from: '!roads.some((r) => r.today >= TOWER_ROAD.width', to: '!roads.some((r) => r.wide >= TOWER_ROAD.width', caughtBy: 'only wide enough in the plan' },
  { file: 'src/space.ts', from: "!whole ? need", to: "whole ? need", caughtBy: 'wrong rule named' },
  { file: 'src/law.ts', from: 'roof > 15 ? 2 : 1', to: '1', caughtBy: 'low building that differs' },
  { file: 'src/law.ts', from: 'office: [{ over: 10000, road: 12 }]', to: 'office: [{ over: 10000, road: 16 }]', caughtBy: 'station that does nothing in Y.10' },
  { file: 'src/space.ts', from: 'roof >= TOWER.roof - 1e-6', to: 'roof > TOWER.roof + 1e-6', caughtBy: 'wrong side of 23 m' },
  { file: 'src/law.ts', from: 'TOWER_ROAD = { width: 10, frontage: 12', to: 'TOWER_ROAD = { width: 9.9, frontage: 11.9', caughtBy: 'just too small' },
  { file: 'src/space.ts', from: 'road.joins === null || road.joins >= width', to: 'true || width', caughtBy: 'narrows before the next road' },
  { file: 'src/space.ts', from: 'return narrow.frontage <= TWO_ROADS ? [widest] : roads', to: 'return roads', caughtBy: 'height taken from the narrow road' },
  { file: 'src/space.ts', from: "tall && on('towerRoad') ? TOWER_ROAD.frontage : 0", to: '0', caughtBy: 'strip narrower than 12 m' },
  { file: 'src/space.ts', from: 'FORECOURT.high : FORECOURT.low', to: 'FORECOURT.low : FORECOURT.low', caughtBy: '12 m forecourt' },
  { file: 'src/space.ts', from: 'STEP_BACK = [0, 7.5, 9, 10.5, 12, 14, 17, 20]', to: 'STEP_BACK = [0]', caughtBy: 'misses a bigger building' },
  { file: 'src/space.ts', from: 'if (wide(thin)) fit(thin, way);', to: '', caughtBy: 'misses a bigger building' },
  { file: 'src/space.ts', from: 'const ring = clear ? grow(base, clear) : base', to: 'const ring = base', caughtBy: 'trees planted on the fire road' },
  { file: 'src/space.ts', from: 'const shape = share(f.shape, base);', to: 'const shape = base;', caughtBy: 'floor outside the plot or the legal space' },
  { file: 'src/space.ts', from: '[strip(r.beyond, d)]', to: '[strip(r.beyond, d - 0.5)]', caughtBy: 'above the slope, measured without cutting' },
  { file: 'src/space.ts', from: "on('openSpace') ? area - size(base) : Infinity", to: "!on('openSpace') ? area - size(base) : Infinity", caughtBy: 'limit that adds space' },
  { file: 'src/space.ts', from: 'site.sides[(2 * n - 2 - i) % n]', to: 'site.sides[i]', caughtBy: 'listed the other way round' },
  { file: 'src/link.ts', from: 'Math.round(x * 1000) / 1000', to: 'Math.round(x * 1000 + 1) / 1000', caughtBy: 'opens a different plot' },
  { file: 'src/link.ts', from: 'Object.hasOwn(USES, get(\'use\'))', to: '(get(\'use\') in USES)', caughtBy: 'damaged link being used' },
  { file: 'src/city.ts', from: 'least = Math.min(least, distance(p, nearestOn(p, r, s)), distance(r, nearestOn(r, p, q)))', to: 'least = Math.min(least, distance(p, r))', caughtBy: 'measured from its middle' },
  { file: 'src/city.ts', from: '> 0.7 * d', to: '> -2 * d', caughtBy: 'road missed beside a plot' },
  { file: 'src/city.ts', from: 'h === w', to: 'h.includes(w)', caughtBy: 'finds nothing, or the wrong street' },
];

const root = resolve('.');

/** Names of the failing tests after one break. Only the test that should catch it is run. */
async function failing(b?: Break): Promise<string[]> {
  const copy = mkdtempSync(join(tmpdir(), 'break-'));
  for (const part of ['src', 'test', 'public', 'package.json']) cpSync(join(root, part), join(copy, part), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
  if (b) {
    const text = readFileSync(join(copy, b.file), 'utf8');
    if (!text.includes(b.from)) throw new Error(`Nothing to break: "${b.from}" is not in ${b.file}`);
    writeFileSync(join(copy, b.file), text.replace(b.from, b.to));
  }
  const only = b ? [`--test-name-pattern=${b.caughtBy.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`] : [];
  const run = promisify(execFile)('node', ['--test', '--test-reporter=tap', ...only, ...globSync('test/*.test.ts', { cwd: copy })], { cwd: copy, maxBuffer: 1e8 });
  const { stdout } = await run.catch((e) => e as { stdout: string });
  rmSync(copy, { recursive: true });
  const ran = [...stdout.matchAll(/^(not )?ok \d+ - (?!.*# SKIP)(.*)$/gm)];
  if (!ran.length) throw new Error(`No test ran${b ? ` for "${b.caughtBy}"` : ''}:\n${stdout}`);
  return ran.filter((m) => m[1]).map((m) => m[2]);
}

const before = await failing();
if (before.length) throw new Error(`Tests already fail with nothing broken: ${before.join(' | ')}`);

const names = [...globSync('test/*.test.ts')].flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/^test\('(.*)',/gm)].map((m) => m[1]));
let missed = 0;
const proven = new Set<string>();
for (let i = 0; i < BREAKS.length; i += 6) {
  const batch = BREAKS.slice(i, i + 6);
  const results = await Promise.all(batch.map(failing));
  batch.forEach((b, k) => {
    const caught = results[k].some((name) => name.includes(b.caughtBy));
    if (caught) names.filter((name) => name.includes(b.caughtBy)).forEach((name) => proven.add(name));
    else missed++;
    console.log(`${caught ? 'caught' : 'MISSED'}  ${b.from}  ->  ${b.to || '(removed)'}\n        by: ${results[k].join(' | ') || 'no test'}`);
  });
}
const unproven = names.filter((name) => !proven.has(name));
for (const name of unproven) console.log(`NOT PROVEN  ${name}`);
console.log(`${BREAKS.length - missed} of ${BREAKS.length} breaks caught, ${names.length - unproven.length} of ${names.length} tests proven`);
process.exit(missed || unproven.length ? 1 : 0);
