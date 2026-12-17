// Cutting shapes, in metres. Clipper2 does the work, on whole tenths of a millimetre.
import { ClipType, Clipper, EndType, FillRule, JoinType } from 'clipper2-ts';
import { type Pt, signedArea } from './geo.ts';

/** Rings of one or more pieces. Outlines run anticlockwise and holes clockwise. */
export type Shape = Pt[][];

const UNIT = 1e4;
const FINE = 10; // round corners stay within 1 mm of a true circle

const into = (s: Shape) => s.map((ring) => ring.map(([x, y]) => ({ x: Math.round(x * UNIT), y: Math.round(y * UNIT) })));
const out = (paths: { x: number; y: number }[][]): Shape => paths.map((path) => path.map(({ x, y }): Pt => [x / UNIT, y / UNIT]));
const cut = (type: ClipType, a: Shape, b: Shape) => out(Clipper.booleanOp(type, into(a), into(b), FillRule.NonZero));

/** What is left of a shape when others are taken away. */
export const take = (from: Shape, ...away: Shape[]): Shape => cut(ClipType.Difference, from, away.flat());
/** The part that two shapes share. */
export const share = (a: Shape, b: Shape): Shape => cut(ClipType.Intersection, a, b);

/** Everything within a distance of a line, with round ends. */
export const strip = (line: Pt[], reach: number): Shape =>
  out(Clipper.inflatePaths(into([line]), reach * UNIT, JoinType.Round, EndType.Round, 2, FINE));

/** A shape grown by a distance with square corners, or shrunk when the distance is negative. */
export const grow = (shape: Shape, by: number): Shape =>
  out(Clipper.inflatePaths(into(shape), by * UNIT, JoinType.Miter, EndType.Polygon, 2));

export const size = (shape: Shape): number => shape.reduce((sum, ring) => sum + signedArea(ring), 0);

const outlineFirst = (s: Shape) => s.toSorted((a, b) => signedArea(b) - signedArea(a));

/** The separate pieces of a shape, largest first. Each starts with its outline, and its holes follow. */
export function pieces(shape: Shape): Shape[] {
  const outlines = shape.filter((r) => signedArea(r) > 0);
  if (outlines.length < 2) return shape.length ? [outlineFirst(shape)] : [];
  return outlines.map((o) => outlineFirst(share(shape, [o]))).sort((a, b) => size(b) - size(a));
}
