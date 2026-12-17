// Breaks the code on purpose, one line at a time, in a copy, and checks that the named test fails.
// Run: npm run break
import { spawnSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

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
];

const root = resolve('.');

/** Names of the failing tests after one break, or with nothing broken. */
function failing(b?: Break): string[] {
  const copy = mkdtempSync(join(tmpdir(), 'break-'));
  for (const part of ['src', 'test', 'public', 'package.json']) cpSync(join(root, part), join(copy, part), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
  if (b) {
    const text = readFileSync(join(copy, b.file), 'utf8');
    if (!text.includes(b.from)) throw new Error(`Nothing to break: "${b.from}" is not in ${b.file}`);
    writeFileSync(join(copy, b.file), text.replace(b.from, b.to));
  }
  const tests = globSync('test/*.test.ts', { cwd: copy });
  const run = spawnSync('node', ['--test', '--test-reporter=tap', ...tests], { cwd: copy, encoding: 'utf8' });
  if (!/^ok \d+ - /m.test(run.stdout)) throw new Error(`No test passed or the output was not read:\n${run.stdout}${run.stderr}`);
  return [...run.stdout.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1]);
}

const before = failing();
if (before.length) throw new Error(`Tests already fail with nothing broken: ${before.join(' | ')}`);

let missed = 0;
for (const b of BREAKS) {
  const failed = failing(b);
  const caught = failed.some((name) => name.includes(b.caughtBy));
  if (!caught) missed++;
  console.log(`${caught ? 'caught' : 'MISSED'}  ${b.from}  ->  ${b.to || '(removed)'}\n        failing: ${failed.join(' | ') || 'none'}`);
}
console.log(missed ? `${missed} of ${BREAKS.length} breaks were not caught` : `All ${BREAKS.length} breaks were caught by the test that names them`);
process.exit(missed ? 1 : 0);
