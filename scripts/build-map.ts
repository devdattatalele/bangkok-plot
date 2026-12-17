// Turns the saved Overture files and satellite heights into the one small file the page loads.
// Run: npm run map
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { type LatLon, type Pt, toLocal } from '../src/geo.ts';
import { type Building, type CityMap, type Road, STOREY } from '../src/map.ts';

const AREAS: Record<string, { place: string; origin: LatLon }> = {
  phromphong: { place: 'Phrom Phong', origin: { lat: 13.7306, lon: 100.5697 } },
};
const HALF = 450;
const GUESS = 4 * STOREY; // the flat guess measured in NOTES.md

const area = process.argv[2];
const { place, origin } = AREAS[area];
const read = (layer: string) => JSON.parse(readFileSync(`data/overture/${area}_${layer}.geojson`, 'utf8')).features;
const satellite: Record<string, number> = JSON.parse(readFileSync(`data/heights/${area}.json`, 'utf8'));

const local = ([lon, lat]: number[]): Pt => toLocal(origin, { lat, lon });
const round = (p: Pt): Pt => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const ring = (coords: number[][]) => coords.slice(1).map((c) => round(local(c)));

/** The parts of a line inside the square the map covers. */
function clip(line: Pt[]): Pt[][] {
  const parts: Pt[][] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    let [t0, t1] = [0, 1];
    for (const k of [0, 1]) {
      const d = b[k] - a[k];
      if (d === 0) {
        if (Math.abs(a[k]) > HALF) t1 = -1;
        continue;
      }
      const t = [(-HALF - a[k]) / d, (HALF - a[k]) / d].sort((p, q) => p - q);
      t0 = Math.max(t0, t[0]);
      t1 = Math.min(t1, t[1]);
    }
    if (t0 >= t1) continue;
    const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (t0 > 0 || parts.length === 0) parts.push([at(t0)]);
    parts.at(-1)!.push(at(t1));
  }
  return parts.map((p) => p.map(round));
}

const tidy = (s?: string) => s?.replace(/[​-‍]/g, '');
const names = (p: any) => ({ en: tidy(new Map<string, string>(p.names?.common ?? []).get('en')), th: tidy(p.names?.primary) });

const buildings: Building[] = read('building').map((f: any) => {
  const { height, num_floors } = f.properties;
  const known = height ?? (num_floors ? num_floors * STOREY : 0);
  const seen = satellite[f.id] ?? 0;
  return {
    ring: ring(f.geometry.coordinates[0]),
    height: Math.round((known || (seen >= 2 ? seen : GUESS)) * 10) / 10,
    from: known ? 'known' : seen >= 2 ? 'satellite' : 'guess',
  };
});

const segments = read('segment');
const roads: Road[] = segments
  .filter((f: any) => f.properties.subtype === 'road')
  .flatMap((f: any) => clip(f.geometry.coordinates.map(local)).map((line) => ({ line, kind: f.properties.class, ...names(f.properties) })));
const rail = segments.filter((f: any) => f.properties.subtype === 'rail').flatMap((f: any) => clip(f.geometry.coordinates.map(local)));

const things = read('infrastructure');
const platforms = things.filter((f: any) => f.properties.class === 'platform').map((f: any) => ring(f.geometry.coordinates[0]));
const stations = things
  .filter((f: any) => f.properties.class === 'subway_station')
  .map((f: any) => ({ at: round(local(f.geometry.coordinates)), ...names(f.properties), platforms }));
if (stations.length !== 1) throw new Error(`Expected one station to own the platforms, found ${stations.length}`);

const map: CityMap = { place, origin, half: HALF, buildings, roads, rail, stations, release: '2026-12-16.0' };
const out = `public/map/${area}.json`;
writeFileSync(out, JSON.stringify(map));

const count = (from: string) => buildings.filter((b) => b.from === from).length;
console.log(`${out}: ${Math.round(statSync(out).size / 1024)} KB`);
console.log(`${buildings.length} buildings: ${count('known')} known, ${count('satellite')} from satellite, ${count('guess')} guessed`);
console.log(`${roads.length} road pieces, ${rail.length} rail pieces, stations: ${stations.map((s: any) => s.en).join(', ')}`);
