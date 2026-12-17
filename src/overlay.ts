// Everything flat on top of the 3D picture: street and station names, the outline, its corners and lengths.
import { distance, type Pt } from './geo.ts';
import type { SideInput } from './link.ts';
import type { CityMap, Road } from './map.ts';
import type { CityScene, Screen } from './scene.ts';

/** Side i runs from corner i to corner i + 1. An outline that is still open has no sides yet. */
export type Plot = { corners: Pt[]; sides: SideInput[]; closed: boolean };

const FONT = 'system-ui, -apple-system, "Segoe UI", "Noto Sans Thai", Thonburi, sans-serif';
const INK = '#1d232c';
const QUIET = '#59616d';
const FAIL = '#c8102e';
const PICKED = '#1f6fd1';
const RANK = ['primary', 'tertiary', 'residential'];

type Walk = { text: string; rank: number; length: number; at: (s: number) => Pt };

/** A named street as a distance along it, so a name can be set anywhere on it. */
function walk(road: Road): Walk {
  const ends = [0];
  for (let i = 1; i < road.line.length; i++) ends.push(ends[i - 1] + distance(road.line[i - 1], road.line[i]));
  return {
    text: road.en ?? road.th!,
    rank: RANK.includes(road.kind) ? RANK.indexOf(road.kind) : RANK.length,
    length: ends.at(-1)!,
    at(s) {
      const i = Math.max(1, ends.findIndex((e) => e >= s));
      const t = (s - ends[i - 1]) / (ends[i] - ends[i - 1] || 1);
      const [a, b] = [road.line[i - 1], road.line[i]];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    },
  };
}

export function createOverlay(host: HTMLElement, map: CityMap) {
  const canvas = host.appendChild(document.createElement('canvas'));
  canvas.className = 'overlay';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  const streets = map.roads
    .filter((r) => r.en ?? r.th)
    .map(walk)
    .sort((a, b) => a.rank - b.rank || b.length - a.length);

  return function paint(scene: CityScene, plot: Plot, broken: boolean, cursor: Pt | null, pin: Pt | null, picked: number | null) {
    const [w, h] = [host.clientWidth, host.clientHeight];
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    // Space already used by text, as circles.
    const taken: { x: number; y: number; r: number }[] = [];
    const free = (x: number, y: number, r: number) => taken.every((t) => Math.hypot(t.x - x, t.y - y) > t.r + r);
    const text = (s: string, x: number, y: number, colour: string, angle = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeText(s, 0, 0);
      ctx.fillStyle = colour;
      ctx.fillText(s, 0, 0);
      ctx.restore();
    };

    for (const s of map.stations) {
      const p = scene.project(s.at);
      if (!p) continue;
      ctx.font = `700 14px ${FONT}`;
      text(s.en, p[0], p[1] - 9, INK);
      ctx.font = `500 12px ${FONT}`;
      text(s.th, p[0], p[1] + 8, INK);
      for (const dx of [-34, 0, 34]) taken.push({ x: p[0] + dx, y: p[1], r: 20 });
    }

    // The outline, its corners and its lengths come first, so street names stay off them.
    const corners = plot.closed || !cursor ? plot.corners : [...plot.corners, cursor];
    const points = corners.map(scene.project);
    const ps = points.every((p) => p !== null) ? points : [];
    const centre = [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];
    const sides = ps.slice(0, plot.closed ? ps.length : -1).map((a, i) => {
      const b = ps[(i + 1) % ps.length];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; // the cursor can sit exactly on a corner
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let n = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      if (n[0] * (mid[0] - centre[0]) + n[1] * (mid[1] - centre[1]) < 0) n = [-n[0], -n[1]];
      for (let d = 0; d <= long; d += 12) taken.push({ x: a[0] + ((b[0] - a[0]) * d) / long, y: a[1] + ((b[1] - a[1]) * d) / long, r: 8 });
      const side = plot.sides[i];
      const faces = !side || side.kind === 'neighbour' ? '' : `${side.kind === 'road' ? 'road' : 'water'}${side.width ? ` ${side.width} m${side.kind === 'road' && (side.planned ?? 0) > side.width ? `, ${side.planned} m planned` : ''}` : ', how wide?'}`;
      ctx.font = `600 12px ${FONT}`;
      const half = ctx.measureText(faces || '00.0 m').width / 2;
      const label: Screen = [mid[0] + n[0] * (half + 12), mid[1] + n[1] * (faces ? 26 : 18)];
      const metres = distance(corners[i], corners[(i + 1) % corners.length]);
      if (long >= 46) taken.push({ x: label[0], y: label[1], r: half + 4 });
      return { mid, label, metres, faces, shown: long >= 46 };
    });

    const used: { text: string; x: number; y: number }[] = [];
    const perPixel = scene.metresPerPixel;
    for (const street of streets) {
      ctx.font = `${street.rank < 2 ? 600 : 500} ${street.rank < 2 ? 13 : 11.5}px ${FONT}`;
      const wide = ctx.measureText(street.text).width;
      const half = (wide / 2) * perPixel;
      for (let s = half; s <= street.length - half; s += 40) {
        const on = [street.at(s - half), street.at(s), street.at(s + half)];
        const [a, m, b] = on.map(scene.project);
        if (!a || !m || !b) continue;
        if (m[0] < 10 || m[1] < 10 || m[0] > w - 10 || m[1] > h - 10) continue;
        const chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (chord < wide * 0.85) continue;
        if (Math.hypot((a[0] + b[0]) / 2 - m[0], (a[1] + b[1]) / 2 - m[1]) > 5) continue; // too curved to read
        if (on.some(scene.covered)) continue;
        if (used.some((u) => u.text === street.text && Math.hypot(u.x - m[0], u.y - m[1]) < 280)) continue;
        let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (angle > Math.PI / 2 || angle <= -Math.PI / 2) angle += Math.PI;
        const spots = Array.from({ length: Math.ceil(wide / 16) + 1 }, (_, i, n = Math.ceil(wide / 16)) => (i / n - 0.5) * wide);
        const circles = spots.map((d) => ({ x: m[0] + d * Math.cos(angle), y: m[1] + d * Math.sin(angle), r: 9 }));
        if (!circles.every((c) => free(c.x, c.y, c.r))) continue;
        taken.push(...circles);
        used.push({ text: street.text, x: m[0], y: m[1] });
        text(street.text, m[0], m[1], street.rank < 2 ? INK : QUIET, angle);
      }
    }

    if (pin) {
      const p = scene.project(pin);
      if (p) {
        ctx.beginPath();
        ctx.arc(p[0], p[1], 7, 0, 2 * Math.PI);
        ctx.moveTo(p[0] - 13, p[1]);
        ctx.lineTo(p[0] + 13, p[1]);
        ctx.moveTo(p[0], p[1] - 13);
        ctx.lineTo(p[0], p[1] + 13);
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }

    if (!ps.length) return;
    const colour = broken ? FAIL : INK;
    ctx.beginPath();
    ps.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (plot.closed) ctx.closePath();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.stroke();
    ctx.lineWidth = 2.25;
    ctx.strokeStyle = colour;
    ctx.stroke();

    if (picked !== null && plot.closed && ps[picked]) {
      const [a, b] = [ps[picked], ps[(picked + 1) % ps.length]];
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineWidth = 6;
      ctx.strokeStyle = PICKED;
      ctx.stroke();
    }

    ctx.font = `600 12px ${FONT}`;
    for (const { mid, label, metres, faces, shown } of sides) {
      if (!shown) continue;
      text(`${metres.toFixed(1)} m`, label[0], label[1] - (faces ? 8 : 0), colour);
      if (faces) text(faces, label[0], label[1] + 8, colour);
      if (plot.closed) dot(mid[0], mid[1], 3.5, colour);
    }
    plot.corners.forEach((_, i) => dot(ps[i][0], ps[i][1], 6.5, colour));
  };

  function dot(x: number, y: number, r: number, colour: string) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
}
