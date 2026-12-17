// Plane geometry in metres, and the step from latitude and longitude into it.
// x is east and y is north, measured from the origin stored in the map file.

export type Pt = [number, number];
export type LatLon = { lat: number; lon: number };

const A = 6378137; // WGS84
const E2 = 0.00669437999014;

function metresPerDegree(lat: number): { lat: number; lon: number } {
  const rad = (lat * Math.PI) / 180;
  const w = 1 - E2 * Math.sin(rad) ** 2;
  return {
    lat: ((A * (1 - E2)) / w ** 1.5) * (Math.PI / 180),
    lon: (A / Math.sqrt(w)) * Math.cos(rad) * (Math.PI / 180),
  };
}

export function toLocal(origin: LatLon, at: LatLon): Pt {
  const m = metresPerDegree(origin.lat);
  return [(at.lon - origin.lon) * m.lon, (at.lat - origin.lat) * m.lat];
}

export function toLatLon(origin: LatLon, p: Pt): LatLon {
  const m = metresPerDegree(origin.lat);
  return { lat: origin.lat + p[1] / m.lat, lon: origin.lon + p[0] / m.lon };
}

export const distance = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Positive when the corners run anticlockwise. */
export function signedArea(ring: Pt[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    sum += ax * by - bx * ay;
  }
  return sum / 2;
}

export const area = (ring: Pt[]) => Math.abs(signedArea(ring));

export function contains(ring: Pt[], [x, y]: Pt): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

const side = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

const within = (a: Pt, b: Pt, p: Pt) =>
  p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);

/** Whether the line from a to b touches the line from c to d. */
export function meet(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const s1 = side(a, b, c);
  const s2 = side(a, b, d);
  const s3 = side(c, d, a);
  const s4 = side(c, d, b);
  if (s1 * s2 < 0 && s3 * s4 < 0) return true;
  return (s1 === 0 && within(a, b, c)) || (s2 === 0 && within(a, b, d)) || (s3 === 0 && within(c, d, a)) || (s4 === 0 && within(c, d, b));
}

/** True when the outline crosses or touches itself, so it has no clear inside. */
export function crossesItself(ring: Pt[]): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    const next = ring[(i + 2) % n];
    // Neighbouring edges share a corner. They only clash when one folds back along the other.
    if (side(a, b, next) === 0 && (a[0] - b[0]) * (next[0] - b[0]) + (a[1] - b[1]) * (next[1] - b[1]) > 0) return true;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (meet(a, b, ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** Reads what Google Maps gives: a decimal pair, a pair in degrees and minutes, or a full link. */
export function parseCoordinate(text: string): LatLon | null {
  const num = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
  const pair = [
    new RegExp(`!3d${num}!4d${num}`), // the pin in a place link, which beats the centre of the screen
    new RegExp(`[?&](?:q|query|ll)=${num}(?:,|%2C)\\s*${num}`),
    new RegExp(`@${num},${num}`),
    new RegExp(`^\\s*\\(?\\s*${num}\\s*[,\\s]\\s*${num}\\s*\\)?\\s*$`),
  ]
    .map((r) => text.match(r))
    .find(Boolean);
  if (pair) return checked(Number(pair[1]), Number(pair[2]));

  const dms = [...text.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:\.\d+)?)\s*(?:"|″|”|'')\s*([NSEW])/gi)];
  if (dms.length !== 2) return null;
  const value = (m: RegExpMatchArray) =>
    (Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600) * (/[SW]/i.test(m[4]) ? -1 : 1);
  return /[NS]/i.test(dms[0][4]) && /[EW]/i.test(dms[1][4]) ? checked(value(dms[0]), value(dms[1])) : null;
}

const checked = (lat: number, lon: number): LatLon | null =>
  Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;

/** Thai land units: 1 rai is 4 ngan, 1 ngan is 100 square wah, 1 square wah is 4 m². */
export function thaiArea(m2: number): string {
  const wah = Math.round(m2 / 4);
  return `${Math.floor(wah / 400)} rai ${Math.floor((wah % 400) / 100)} ngan ${wah % 100} sq wah`;
}
