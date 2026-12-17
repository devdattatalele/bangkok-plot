// Drawing and editing the outline with a mouse, a finger or a pen.
import type { Pt } from './geo.ts';
import type { Plot } from './overlay.ts';
import type { CityScene } from './scene.ts';

type Hooks = { plot: () => Plot; change: (plot: Plot) => void; hover: (cursor: Pt | null) => void };

export function listen(scene: CityScene, { plot, change, hover }: Hooks) {
  const el = scene.canvas;
  let dragging: { corner: number; dx: number; dy: number } | null = null;
  let down: { x: number; y: number } | null = null;
  const fingers = new Set<number>();
  let finished = -Infinity;

  const local = (e: PointerEvent | MouseEvent) => {
    const box = el.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const nearest = (e: PointerEvent | MouseEvent, points: Pt[], reach: number) => {
    const [x, y] = local(e);
    let best = -1;
    let least = reach;
    points.forEach((p, i) => {
      const at = scene.project(p);
      const d = at ? Math.hypot(at[0] - x, at[1] - y) : Infinity;
      if (d < least) [best, least] = [i, d];
    });
    return best;
  };
  const reachOf = (e: PointerEvent) => (e.pointerType === 'mouse' ? 12 : 24);
  const middles = (c: Pt[]) => c.map((p, i): Pt => [(p[0] + c[(i + 1) % c.length][0]) / 2, (p[1] + c[(i + 1) % c.length][1]) / 2]);

  // Runs before the camera controls, so that a drag on a corner never moves the map as well.
  el.addEventListener(
    'pointerdown',
    (e) => {
      fingers.add(e.pointerId);
      down = fingers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
      const { corners, sides, closed } = plot();
      if (!closed || !down) return;
      let corner = nearest(e, corners, reachOf(e));
      if (corner < 0) {
        const side = nearest(e, middles(corners), reachOf(e) * 0.8);
        if (side < 0) return;
        corner = side + 1;
        // Both halves of a side face what the whole side faced.
        change({ corners: corners.toSpliced(corner, 0, middles(corners)[side]), sides: sides.toSpliced(corner, 0, sides[side]), closed });
      }
      const at = scene.ground(e.clientX, e.clientY);
      if (!at) return;
      const c = plot().corners[corner];
      dragging = { corner, dx: c[0] - at[0], dy: c[1] - at[1] };
      el.setPointerCapture(e.pointerId);
      e.stopImmediatePropagation();
    },
    { capture: true },
  );

  el.addEventListener('pointermove', (e) => {
    const { corners, sides, closed } = plot();
    const at = scene.ground(e.clientX, e.clientY);
    if (dragging) {
      if (at) change({ corners: corners.with(dragging.corner, [at[0] + dragging.dx, at[1] + dragging.dy]), sides, closed });
      return;
    }
    if (!closed) hover(e.pointerType === 'mouse' ? at : null);
    el.style.cursor = !closed ? 'crosshair' : nearest(e, corners, 12) >= 0 || nearest(e, middles(corners), 10) >= 0 ? 'move' : '';
  });

  const end = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    const still = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6;
    const wasDragging = dragging;
    [down, dragging] = [null, null];
    if (wasDragging || !still || e.type === 'pointercancel') return;
    const { corners, closed } = plot();
    if (closed) return;
    const at = scene.ground(e.clientX, e.clientY);
    if (!at) return;
    // Clicking the first corner, or the last one again, finishes the outline.
    const again = nearest(e, corners, reachOf(e));
    if (again >= 0) {
      if (corners.length >= 3 && (again === 0 || again === corners.length - 1)) finish();
      return;
    }
    change({ corners: [...corners, at], sides: [], closed });
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  el.addEventListener('dblclick', (e) => {
    if (e.timeStamp - finished < 600) return; // the double click that finished the outline must not also remove a corner
    const { corners, sides, closed } = plot();
    const corner = closed ? nearest(e, corners, 12) : -1;
    if (corner < 0 || corners.length <= 3) return;
    // The two sides at this corner become one. If either faced a road, the new one does.
    const before = (corner - 1 + sides.length) % sides.length;
    const joined = [sides[before], sides[corner]].find((s) => s.kind === 'road') ?? sides[before];
    change({ corners: corners.toSpliced(corner, 1), sides: sides.with(before, joined).toSpliced(corner, 1), closed });
  });

  addEventListener('keydown', (e) => {
    const { corners, closed } = plot();
    if (closed || e.target instanceof HTMLInputElement) return;
    if (e.key === 'Enter') finish();
    if (e.key === 'Backspace') change({ corners: corners.slice(0, -1), sides: [], closed });
  });

  function finish() {
    const { corners } = plot();
    if (corners.length < 3) return;
    finished = performance.now();
    hover(null);
    change({ corners, sides: [], closed: true });
  }
  return { finish };
}
