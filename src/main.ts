// The page: what is drawn, what it says, and which part changes when.
import './style.css';
import { area, crossesItself, parseCoordinate, type Pt, thaiArea, toLocal } from './geo.ts';
import { type CityMap, STOREY } from './map.ts';
import type { Plot } from './overlay.ts';
import type { CityScene, View } from './scene.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const m2 = (n: number) => `${Math.round(n).toLocaleString('en')} m²`;

// A 40 by 40 m sample along Soi Sukhumvit 39. It is not a real plot.
const SAMPLE: Pt[] = [[93.2800, -28.4100], [102.6705, 10.4721], [141.5526, 1.0816], [132.1621, -37.8005]];
const TOO_SMALL = 10; // m²

/** The reason no block can stand on this outline, or null. */
function problemWith({ corners, closed }: Plot): string | null {
  if (corners.length >= 3 && closed && crossesItself(corners)) return 'The outline crosses itself. Move a corner until no two sides cross.';
  if (closed && area(corners) < TOO_SMALL) return 'This plot is too small for a building. Move the corners apart.';
  return null;
}

// The panel waits for the map. If the map cannot start, its buttons stay off.
const controls = document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('#panel button, #panel input');

function failed(message: string) {
  for (const c of controls) c.disabled = true;
  const p = $('loading');
  p.hidden = false;
  p.className = 'stopped';
  p.setAttribute('role', 'alert');
  p.textContent = message;
}

async function start() {
  const [map, { createScene }, { createOverlay }, { listen }] = await Promise.all([
    fetch('/map/phromphong.json').then((r): Promise<CityMap> => (r.ok ? r.json() : Promise.reject(new Error(`Map file: ${r.status}`)))),
    import('./scene.ts'),
    import('./overlay.ts'),
    import('./draw.ts'),
  ]);

  let plot: Plot = { corners: SAMPLE, closed: true };
  let before = plot; // what Cancel goes back to
  let sample = true;
  let cursor: Pt | null = null;
  let pin: Pt | null = null;

  let scene: CityScene;
  try {
    scene = createScene(stage, map, () => {
      paint(scene, plot, problemWith(plot) !== null, cursor, pin);
      $('north').style.transform = `rotate(${scene.turn}rad)`;
      drawScale(scene.metresPerPixel);
    });
  } catch (error) {
    console.error(error);
    return failed('3D could not start, and the map needs it. Turn on hardware acceleration in your browser settings, or open this page in a current Chrome, Edge, Firefox or Safari.');
  }
  scene.canvas.addEventListener('webglcontextlost', () => failed('The browser stopped the 3D view. Reload the page to bring it back.'));
  const paint = createOverlay(stage, map);

  function drawScale(perPixel: number) {
    const most = 120 * perPixel;
    const step = 10 ** Math.floor(Math.log10(most));
    const metres = [5, 2, 1].map((k) => k * step).find((v) => v <= most)!;
    const bar = $('scale').firstElementChild as HTMLElement;
    bar.style.width = `${metres / perPixel}px`;
    bar.textContent = `${metres} m`;
    $('scale').hidden = scene.view !== 'map'; // one length only holds on a flat view
  }

  function update() {
    const { corners, closed } = plot;
    const problem = problemWith(plot);
    const ok = closed && !problem;
    const storeys = Number($<HTMLInputElement>('storeys').value);
    const size = area(corners);
    const removed = scene.setBlock(ok ? corners : null, storeys * STOREY);

    $('draw').textContent = closed ? 'Draw your own plot' : 'Cancel';
    $('draw').classList.toggle('main', closed);
    $('steps').textContent = !closed
      ? corners.length < 3
        ? 'Click each corner of the plot on the map.'
        : 'Click the first corner again to finish.'
      : `${sample ? 'This is a sample outline, not a real plot. ' : ''}Drag a corner to move it. Drag the middle of a side to add one. Double click a corner to remove it.`;
    $('problem').hidden = !problem;
    $('problem').textContent = problem;
    $('plot').hidden = $('block').hidden = !ok;
    $('area').textContent = m2(size);
    $('thai').textContent = thaiArea(size);
    const outside = corners.some((c) => Math.max(Math.abs(c[0]), Math.abs(c[1])) > map.half);
    $('notes').textContent = [
      ok && removed ? `${removed === 1 ? '1 building that stands' : `${removed} buildings that stand`} on the plot today ${removed === 1 ? 'is' : 'are'} hidden.` : '',
      outside ? 'Part of the plot is outside our map, so the city around it is missing.' : '',
    ]
      .filter(Boolean)
      .join(' ');
    $('count').textContent = String(storeys);
    $('height').textContent = `${(storeys * STOREY).toFixed(1)} m`;
    $('floor').textContent = m2(size * storeys);
    $('times').textContent = storeys.toFixed(1);
  }

  // Dragging can send several moves per frame. Only the last one counts.
  let waiting = false;
  function change(next: Plot) {
    if (next.corners !== plot.corners) sample = false;
    plot = next;
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      update();
    });
  }

  listen(scene, {
    plot: () => plot,
    change,
    hover(at) {
      cursor = at;
      scene.redraw();
    },
  });

  function look(view: View) {
    if (scene.view === view) return;
    scene.show(view);
    for (const b of $('views').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  }

  function cancel() {
    cursor = null;
    change(before);
  }
  $('draw').addEventListener('click', () => {
    if (!plot.closed) return cancel();
    before = plot;
    look('map');
    change({ corners: [], closed: false });
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !plot.closed) cancel();
  });
  $('storeys').addEventListener('input', update);
  $('north').addEventListener('click', () => scene.northUp());
  $('views').addEventListener('click', (e) => {
    const view = (e.target as HTMLElement).dataset.view as View | undefined;
    if (view) look(view);
  });

  $('find').addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = $<HTMLInputElement>('where').value;
    const at = parseCoordinate(typed);
    const say = (s: string) => ($('found').textContent = s);
    if (!at)
      return say(
        /goo\.gl/.test(typed)
          ? 'Short links hide the coordinate. Open the link, right click the spot and copy the numbers.'
          : 'No coordinate found in that. In Google Maps, right click the spot and copy the numbers at the top.',
      );
    const p = toLocal(map.origin, at);
    if (Math.max(Math.abs(p[0]), Math.abs(p[1])) > map.half)
      return say(`That place is outside our map. It covers ${map.half * 2} by ${map.half * 2} m around ${map.place} station.`);
    pin = p;
    scene.goTo(p, 220);
    say('Marked on the map.');
  });

  $('loading').hidden = true;
  for (const c of controls) c.disabled = false;
  for (const id of ['views', 'north', 'corner']) $(id).hidden = false;
  update();
  scene.goTo([117, -14], 260);
}

start().catch((error) => {
  console.error(error);
  failed('The map could not be loaded. Check the connection and reload the page.');
});
