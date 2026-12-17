// A plot and everything the user set, written into the page address and read back.
// The address can be typed or damaged by anyone, so nothing from it is used until every part has been checked.
import type { Pt } from './geo.ts';
import { type Limit, LIMITS, type Use, USES } from './law.ts';
import type { Kind } from './space.ts';

/** A side as the user sees it. A width is null until it has been typed. */
export type SideInput = { kind: 'neighbour' } | { kind: 'road'; width: number | null; planned: 12 | 16 | null; joins: number | null } | { kind: 'water'; width: number | null };
export type Inputs = {
  corners: Pt[];
  sides: SideInput[];
  use: Use;
  /** Null means "as measured on our map". */
  station: boolean | null;
  storey: number;
  show: Kind;
  off: Limit[];
};

export const RANGE = { width: [1, 200], storey: [2.4, 6], corners: [3, 40], reach: 3000 } as const;

/** Corners are kept to the millimetre, so the address holds exactly what is on the screen. */
export const exact = ([x, y]: Pt): Pt => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];

const sideText = (s: SideInput) => (s.kind === 'neighbour' ? 'n' : s.kind === 'water' ? `w${s.width ?? ''}` : `r${s.width ?? ''}${s.planned ? `p${s.planned}` : ''}${s.joins === null ? '' : `-${s.joins}`}`);

export function toLink(i: Inputs, place: string): string {
  const parts = [
    ['in', place.replace(/\s/g, '-').toLowerCase()],
    ['plot', i.corners.map((c) => exact(c).join(',')).join('_')],
    ['sides', i.sides.map(sideText).join('_')],
    ['use', i.use],
    ['station', i.station === null ? 'map' : i.station ? 'yes' : 'no'],
    ['storey', i.storey],
    ['show', i.show],
    ...(i.off.length ? [['off', i.off.join('_')]] : []),
  ];
  return `#${parts.map(([k, v]) => `${k}=${v}`).join('&')}`;
}

/** The inputs in an address, or null when any part of it is missing, damaged or out of range. */
export function fromLink(hash: string, place: string): Inputs | null {
  const parts = new Map(hash.replace(/^#/, '').split('&').map((p): [string, string] => [p.split('=')[0], p.slice(p.indexOf('=') + 1)]));
  const get = (k: string) => parts.get(k) ?? '';
  const number = (s: string, [least, most]: readonly [number, number]) => {
    const n = /^-?\d{1,5}(\.\d{1,6})?$/.test(s) ? Number(s) : NaN;
    return n >= least && n <= most ? n : NaN;
  };
  if (get('in') !== place.replace(/\s/g, '-').toLowerCase()) return null;

  const corners = get('plot').split('_').map((c): Pt => {
    const [x, y, ...more] = c.split(',').map((v) => number(v, [-RANGE.reach, RANGE.reach]));
    return more.length ? [NaN, NaN] : [x, y ?? NaN];
  });
  if (corners.length < RANGE.corners[0] || corners.length > RANGE.corners[1] || corners.flat().some(Number.isNaN)) return null;

  const sides = get('sides').split('_').map((s): SideInput | null => {
    if (s === 'n') return { kind: 'neighbour' };
    const m = s.match(/^([rw])([\d.]*)(?:p(12|16))?(?:-([\d.]+))?$/);
    if (!m) return null;
    const width = m[2] ? number(m[2], RANGE.width) : null;
    const planned = m[3] ? (Number(m[3]) as 12 | 16) : null;
    const joins = m[4] ? number(m[4], RANGE.width) : null;
    if (Number.isNaN(width) || Number.isNaN(joins) || (m[1] === 'w' && (m[3] || m[4]))) return null;
    return m[1] === 'r' ? { kind: 'road', width, planned, joins } : { kind: 'water', width };
  });
  if (sides.length !== corners.length || sides.includes(null)) return null;

  const storey = number(get('storey'), RANGE.storey);
  const station = new Map([['map', null], ['yes', true], ['no', false]]).get(get('station'));
  const off = parts.has('off') ? get('off').split('_') : [];
  if (Number.isNaN(storey) || station === undefined || !Object.hasOwn(USES, get('use'))) return null;
  if (!['low', 'tower'].includes(get('show')) || !off.every((l) => Object.hasOwn(LIMITS, l))) return null;
  return { corners, sides: sides as SideInput[], use: get('use') as Use, station, storey, show: get('show') as Kind, off: [...new Set(off)] as Limit[] };
}
