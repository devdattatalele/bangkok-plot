// The page: what is drawn, what it says, and which part changes when.
import './style.css';
import { findByName, nearestStation, plannedWidth, streetsBeside } from './city.ts';
import { size as areaOf } from './cut.ts';
import { area, crossesItself, distance, parseCoordinate, type Pt, signedArea, thaiArea, toLocal } from './geo.ts';
import { FORECOURT, type Limit, LIMITS, TOWER_ROAD, type Use, WIDE_ROAD, ZONE } from './law.ts';
import { exact, fromLink, type Inputs, RANGE, type SideInput, toLink } from './link.ts';
import { type CityMap, STOREY } from './map.ts';
import type { Plot } from './overlay.ts';
import type { CityScene, View } from './scene.ts';
import { type Kind, parking, type Side, type Site, type Stop, study, type WhyNot } from './space.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const whole = (n: number) => Math.round(n).toLocaleString('en');
const m2 = (n: number) => `${whole(n)} m²`;

// A 40 by 40 m sample along Soi Sukhumvit 39. It is not a real plot. The road is 12 m wide today in the district
// office's street list, and 16 m in the city plan.
const neighbour: SideInput = { kind: 'neighbour' };
const SAMPLE: Inputs = {
  corners: [[93.28, -28.41], [102.671, 10.472], [141.553, 1.082], [132.162, -37.801]],
  sides: [{ kind: 'road', width: 12, planned: 16, joins: null }, neighbour, neighbour, neighbour],
  use: 'condo', station: null, storey: STOREY, show: 'tower', off: [],
};
const TOO_SMALL = 10; // m²

const WHY_NOT: Record<WhyNot, string> = {
  road: `No tower: it needs a road at least ${TOWER_ROAD.width} m wide today, along at least ${TOWER_ROAD.frontage} m of the plot.`,
  wayIn: `No tower: the way in from the road is narrower than the ${TOWER_ROAD.frontage} m it needs.`,
  noRoom: 'No building fits in what the rules leave of this plot.',
  tooLow: 'No tower: what fits here stays under 23 m and under 10,000 m², so it counts as a low building.',
  forecourt: `No building fits: behind a plot this far from the road it needs a way in ${FORECOURT.way} m wide.`,
};

/** What stops the building from being bigger. */
const STOPS: Record<Stop, string> = {
  class: 'More would make it a tower, with stricter rules.',
  towerRatio: 'A tower may have at most 10 times its plot.',
  widening: 'The land for the planned road stops it.',
  floorArea: 'The floor area limit of the zone stops it.',
  bigBuildingRoad: 'The road is too narrow for a bigger building in this zone.',
  openSpace: 'The open space rule stops it.',
  trees: 'The ground for trees stops it.',
  towerRoad: 'The road is too narrow for a bigger tower.',
  fireRoad: 'The fire road around the tower stops it.',
  slope: 'The height slope stops it.',
  front: 'The setback from the road stops it.',
  sides: 'The distance to the neighbours stops it.',
  forecourt: 'The space in front of the building stops it.',
  water: 'The distance to the water stops it.',
};

/** The reason no building can stand on this outline, or null. */
function problemWith({ corners, closed }: Plot): string | null {
  if (corners.length >= 3 && closed && crossesItself(corners)) return 'The outline crosses itself. Move a corner until no two sides cross.';
  if (closed && area(corners) < TOO_SMALL) return 'This plot is too small for a building. Move the corners apart.';
  return null;
}

/** Which way a side looks, in words. */
function looks(corners: Pt[], i: number): string {
  const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
  const out = Math.sign(signedArea(corners)) || 1;
  const turn = Math.atan2((b[1] - a[1]) * out, (a[0] - b[0]) * out); // from north, clockwise
  return ['North', 'North east', 'East', 'South east', 'South', 'South west', 'West', 'North west'][(Math.round(turn / (Math.PI / 4)) + 8) % 8];
}

// The panel waits for the map. If the map cannot start, its buttons stay off.
const allControls = () => document.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('#panel :is(button, input, select), #find :is(button, input)');

function failed(message: string) {
  for (const c of allControls()) c.disabled = true;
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

  const sampleLink = toLink(SAMPLE, map.place);
  const asked = location.hash.length > 1;
  const opened = fromLink(location.hash, map.place);
  let { corners, sides, ...facts } = opened ?? SAMPLE;
  let plot: Plot = { corners, sides, closed: true };
  let before = plot; // what Cancel goes back to
  let cursor: Pt | null = null;
  let pin: Pt | null = null;
  let streets: ReturnType<typeof streetsBeside> = []; // beside each side of the plot
  let picked: number | null = null; // the side the panel is pointing at

  const inputs = (): Inputs => ({ corners: plot.corners, sides: plot.sides, ...facts });

  let scene: CityScene;
  try {
    scene = createScene(stage, map, () => {
      paint(scene, plot, problemWith(plot) !== null, cursor, pin, picked);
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

  /** The first side whose width still has to be typed, or -1. */
  const missing = () => plot.sides.findIndex((s) => s.kind !== 'neighbour' && s.width === null);

  /** Everything the calculation needs, or the one question still open. */
  function siteNow(station: boolean): Site | string {
    const i = missing();
    if (i >= 0) {
      const name = streets[i]?.en ?? streets[i]?.th;
      const what = plot.sides[i].kind === 'road' ? (name ?? 'the road') : 'the water';
      return `How wide is ${what} today, on the ${looks(plot.corners, i).toLowerCase()} side? Our map does not say.`;
    }
    if (!plot.sides.some((s) => s.kind === 'road')) return 'Which side faces a road? Pick it below. Without a road nothing can be built here.';
    return { corners: plot.corners, sides: plot.sides as Side[], zone: ZONE, use: facts.use, station, storey: facts.storey };
  }

  function update() {
    const { closed } = plot;
    const problem = problemWith(plot);
    const ok = closed && !problem;
    const size = area(plot.corners);
    const near = ok ? nearestStation(map, plot.corners) : null;
    const measured = near !== null && near.metres <= 500;
    if (ok) streets = streetsBeside(map, plot.corners);
    const site = ok ? siteNow(facts.station ?? measured) : null;
    const result = site && typeof site !== 'string' ? study(site, new Set(facts.off)) : null;
    const removed = scene.setSpace(ok ? plot.corners : null, result?.given ?? [], result?.[facts.show] ?? null);
    const sample = toLink(inputs(), map.place) === sampleLink;

    $('draw').textContent = closed ? 'Draw your own plot' : 'Cancel';
    $('draw').classList.toggle('main', closed);
    $('steps').textContent = !closed
      ? plot.corners.length < 3
        ? 'Click each corner of the plot on the map.'
        : 'Click the first corner again to finish.'
      : `${sample ? 'This is a sample outline, not a real plot. ' : ''}Drag a corner to move it. Drag the middle of a side to add one. Double click a corner to remove it.`;
    $('problem').hidden = !problem;
    $('problem').textContent = problem;
    $('plot').hidden = $('facts').hidden = $('copy').hidden = !ok;
    $('area').textContent = m2(size);
    $('thai').textContent = thaiArea(size);
    // Only the sample outline was looked up on the city's map (D1).
    $('zone').textContent = sample ? `${ZONE.name}, confirmed` : 'Not confirmed here';
    const given = result ? areaOf(result.given) : 0;
    $('lost').hidden = given < 0.5;
    $('given').textContent = m2(given);
    const outside = plot.corners.some((c) => Math.max(Math.abs(c[0]), Math.abs(c[1])) > map.half);
    $('notes').textContent = [
      ok && removed ? `${removed === 1 ? '1 building that stands' : `${removed} buildings that stand`} on the plot today ${removed === 1 ? 'is' : 'are'} hidden.` : '',
      outside ? 'Part of the plot is outside our map, so the city around it is missing.' : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (ok) {
      showSides();
      $('use').querySelector<HTMLOptionElement>(`[value=${facts.use}]`)!.selected = true;
      const station = $<HTMLSelectElement>('station');
      station.options[0].textContent = near ? `${measured ? 'Yes' : 'No'}, ${near.name} is ${whole(near.metres)} m away` : 'None on our map';
      station.value = facts.station === null ? 'map' : facts.station ? 'yes' : 'no';
      if (document.activeElement !== $('storey')) $<HTMLInputElement>('storey').value = String(facts.storey);
    }
    $('ask').hidden = typeof site !== 'string';
    $('question').textContent = typeof site === 'string' ? site : '';
    $('width').hidden = missing() < 0;
    $('result').hidden = $('rules').hidden = !result;
    $('short').textContent = !ok ? 'Draw a plot and see what the rules leave you.' : '';
    settle();
    if (!result) return;

    for (const b of $('kinds').querySelectorAll('button')) {
      const kind = b.dataset.kind as Kind;
      b.setAttribute('aria-pressed', String(kind === facts.show));
      b.querySelector('b')!.textContent = result[kind].most ? m2(result[kind].most.total) : 'Not possible';
    }
    const { most, whyNot } = result[facts.show];
    $('short').textContent = most ? `About ${most.floors.length} ${most.floors.length === 1 ? 'floor fits' : 'floors fit'}. ${most.stop ? STOPS[most.stop] : ''}` : WHY_NOT[whyNot!];
    const { low, tower } = result;
    if (facts.show === 'tower' && low.most && (low.most.total > (most?.total ?? 0) + 0.5)) $('short').append(tower.most ? ' A building under 23 m gives more floor area here.' : ' A building under 23 m fits.');
    $('numbers').hidden = !most;
    for (const row of $('limits').querySelectorAll('label')) {
      const limit = row.dataset.limit as Limit;
      row.hidden = !applies(limit);
      row.querySelector('input')!.checked = !facts.off.includes(limit);
    }
    if (!most) return;
    const park = parking(most.total, facts.use);
    $('total').textContent = m2(most.total);
    $('times').textContent = `${(most.total / (size - given)).toFixed(2)} of ${ZONE.floorRatio}`;
    $('count').textContent = String(most.floors.length);
    $('height').textContent = `${most.roof.toFixed(1)} m`;
    $('cover').textContent = m2(most.cover);
    $('open').textContent = m2(most.open);
    $('trees').textContent = m2(most.trees);
    $('parking').textContent = `${whole(park.spaces)} spaces, about ${m2(park.area)}`;
  }

  const applies = (limit: Limit) => {
    if (limit === 'widening') return plot.sides.some((s) => s.kind === 'road' && (s.planned ?? 0) > (s.width ?? Infinity));
    if (limit === 'towerRoad' || limit === 'fireRoad') return facts.show === 'tower';
    if (limit === 'bigBuildingRoad') return ZONE.steps[facts.use].length > 0;
    if (limit === 'water') return plot.sides.some((s) => s.kind === 'water');
    return true;
  };

  // What each rule takes needs a calculation of its own, so it waits until the plot stops moving.
  let resting = 0;
  function settle() {
    clearTimeout(resting);
    $('limits').classList.add('stale');
    resting = window.setTimeout(() => {
      const link = toLink(inputs(), map.place);
      if (plot.closed) history.replaceState(null, '', link === sampleLink ? location.pathname : link);
      const near = plot.closed ? nearestStation(map, plot.corners) : null;
      const site = plot.closed && !problemWith(plot) ? siteNow(facts.station ?? (near !== null && near.metres <= 500)) : null;
      if (!site || typeof site === 'string') return;
      const rows = [...$('limits').querySelectorAll('label')].filter((r) => !r.hidden);
      const total = (off: Limit[]) => study(site, new Set(off))[facts.show].most?.total ?? 0;
      const now = total(facts.off);
      const next = () => {
        const row = rows.shift();
        if (!row) return $('limits').classList.remove('stale');
        const limit = row.dataset.limit as Limit;
        const off = facts.off.includes(limit);
        const taken = Math.round(off ? now - total(facts.off.filter((l) => l !== limit)) : total([...facts.off, limit]) - now);
        const says = row.querySelector('output')!;
        says.textContent = taken > 0 ? m2(taken) : 'nothing here';
        says.className = taken > 0 ? 'takes' : '';
        resting = window.setTimeout(next); // one at a time, so the page never stops
      };
      next();
    }, 250);
  }

  // Dragging can send several moves per frame. Only the last one counts.
  let waiting = false;
  function refresh() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      update();
    });
  }
  function change(next: Plot) {
    const corners = next.closed ? next.corners.map(exact) : next.corners;
    // A new outline: look up which sides face a street. How wide it is, only the user can say.
    const sides = next.closed && !next.sides.length
      ? streetsBeside(map, corners).map((road): SideInput => (road ? { kind: 'road', width: null, planned: plannedWidth(road), joins: null } : neighbour))
      : next.sides;
    plot = { ...next, corners, sides };
    refresh();
  }

  // One row for each side of the plot.
  function showSides() {
    const list = $('sides');
    while (list.children.length > plot.sides.length) list.lastElementChild!.remove();
    while (list.children.length < plot.sides.length) list.append(sideRow(list.children.length));
    plot.sides.forEach((side, i) => {
      const row = list.children[i];
      const get = <T extends Element>(q: string) => row.querySelector<T>(q)!;
      const name = streets[i]?.en ?? streets[i]?.th;
      get('b').textContent = `${looks(plot.corners, i)}, ${distance(plot.corners[i], plot.corners[(i + 1) % plot.corners.length]).toFixed(1)} m`;
      get('small').textContent = name ? `by ${name}` : streets[i] ? 'by a street' : '';
      get<HTMLElement>('.planned').hidden = side.kind !== 'road';
      get<HTMLSelectElement>('.planned select').value = side.kind === 'road' ? String(side.planned ?? '') : '';
      get<HTMLSelectElement>('select').value = side.kind;
      get<HTMLElement>('.width').hidden = side.kind === 'neighbour';
      get<HTMLElement>('.joins').hidden = side.kind !== 'road';
      for (const [q, v] of [['.width input', side.kind === 'neighbour' ? null : side.width], ['.joins input', side.kind === 'road' ? side.joins : null]] as const) {
        const input = get<HTMLInputElement>(q);
        if (document.activeElement !== input) input.value = v === null ? '' : String(v);
      }
    });
  }
  function sideRow(i: number) {
    const row = document.createElement('li');
    row.innerHTML = `
      <label class="field"><span><b></b><small></small></span>
        <select><option value="neighbour">Neighbour</option><option value="road">Road</option><option value="water">Canal or river</option></select>
      </label>
      <label class="field width">How wide is it today?<span class="unit"><input type="number" min="1" max="200" step="0.1" inputmode="decimal" /> m</span></label>
      <label class="field planned">In the city plan
        <select><option value="">Not widened</option><option value="12">12 m</option><option value="16">16 m</option></select>
      </label>
      <label class="field joins">Where it meets the next road<span class="unit"><input type="number" min="1" max="200" step="0.1" inputmode="decimal" placeholder="?" /> m</span></label>`;
    const set = (side: SideInput) => {
      plot = { ...plot, sides: plot.sides.with(i, side) };
      refresh();
    };
    const [width, joins] = row.querySelectorAll('input');
    const [faces, planned] = row.querySelectorAll('select');
    planned.addEventListener('change', () => {
      const side = plot.sides[i];
      if (side.kind === 'road') set({ ...side, planned: planned.value ? (Number(planned.value) as 12 | 16) : null });
    });
    faces.addEventListener('change', (e) => {
      const kind = (e.target as HTMLSelectElement).value;
      set(kind === 'road' ? { kind, width: null, planned: plannedWidth(streets[i]), joins: null } : kind === 'water' ? { kind, width: null } : neighbour);
    });
    width.addEventListener('input', () => {
      const side = plot.sides[i];
      if (side.kind !== 'neighbour') set({ ...side, width: typed(width, RANGE.width) });
    });
    joins.addEventListener('input', () => {
      const side = plot.sides[i];
      if (side.kind === 'road') set({ ...side, joins: typed(joins, RANGE.width) });
    });
    const point = (at: number | null) => () => {
      picked = at;
      scene.redraw();
    };
    for (const [on, at] of [['pointerenter', i], ['focusin', i], ['pointerleave', null], ['focusout', null]] as const) row.addEventListener(on, point(at));
    return row;
  }
  /** A number from a box, to the centimetre, or null when it is empty or out of range. */
  function typed(input: HTMLInputElement, [least, most]: readonly [number, number]): number | null {
    const n = Math.round(input.valueAsNumber * 100) / 100;
    const good = n >= least && n <= most;
    input.setAttribute('aria-invalid', String(!good && input.value !== ''));
    return good ? n : null;
  }

  for (const [limit, name] of Object.entries(LIMITS)) {
    const row = document.createElement('label');
    row.dataset.limit = limit;
    row.innerHTML = '<input type="checkbox" checked /><span></span><output></output>';
    row.querySelector('span')!.textContent = name;
    row.querySelector('input')!.addEventListener('change', () => {
      const l = limit as Limit;
      facts.off = facts.off.includes(l) ? facts.off.filter((o) => o !== l) : [...facts.off, l];
      refresh();
    });
    $('limits').append(row);
  }
  $('basis').textContent = `Worked out with the numbers of zone ${ZONE.name}. Our readings: half of the open space is ground for trees, the strip inside a planned road no longer counts as plot, a planned road does not yet count as a road for a tower, a wall on the roof of 1.2 m, and 30 m² for each parking space with its share of the ramps. Where a road has no width at its far end, it is taken to stay at least as wide as the rule needs: ${Object.values(WIDE_ROAD).map((r) => r.joins).join(', ')} m. Rules that are not in this list have not been checked yet.`;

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
    $('copied').textContent = '';
    look('map');
    change({ corners: [], sides: [], closed: false });
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !plot.closed) cancel();
  });
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const box = $<HTMLInputElement>('answerwidth');
    const [i, width] = [missing(), typed(box, RANGE.width)];
    const side = plot.sides[i];
    if (width === null || !side || side.kind === 'neighbour') return;
    plot = { ...plot, sides: plot.sides.with(i, { ...side, width }) };
    box.value = '';
    refresh();
  });
  $('use').addEventListener('change', (e) => {
    facts.use = (e.target as HTMLSelectElement).value as Use;
    refresh();
  });
  $('station').addEventListener('change', (e) => {
    const said = (e.target as HTMLSelectElement).value;
    facts.station = said === 'map' ? null : said === 'yes';
    refresh();
  });
  $('storey').addEventListener('input', () => {
    const n = typed($<HTMLInputElement>('storey'), RANGE.storey);
    if (n === null) return;
    facts.storey = n;
    refresh();
  });
  $('kinds').addEventListener('click', (e) => {
    const kind = (e.target as HTMLElement).closest('button')?.dataset.kind as Kind | undefined;
    if (!kind) return;
    facts.show = kind;
    refresh();
  });
  $('north').addEventListener('click', () => scene.northUp());
  $('views').addEventListener('click', (e) => {
    const view = (e.target as HTMLElement).dataset.view as View | undefined;
    if (view) look(view);
  });

  $('copy').addEventListener('click', async () => {
    history.replaceState(null, '', toLink(inputs(), map.place));
    const copied = await navigator.clipboard?.writeText(location.href).then(() => true, () => false);
    $('copied').textContent = copied ? 'Copied. The link opens this plot with these numbers.' : 'The browser did not allow copying. Copy the address at the top of the window instead.';
  });

  const DAMAGED = 'That link is incomplete or damaged, so this is the example instead.';
  // A link pasted into a tab that is already open.
  addEventListener('hashchange', () => {
    const next = fromLink(location.hash, map.place);
    $('copied').textContent = next ? '' : DAMAGED;
    const { corners, sides, ...rest } = next ?? SAMPLE;
    facts = rest;
    cursor = null;
    change({ corners, sides, closed: true });
    centre(corners);
  });

  $('find').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $<HTMLInputElement>('where').value;
    const say = (s: string) => ($('found').textContent = s);
    const at = parseCoordinate(text);
    const named = at ? null : findByName(map, text);
    if (!at && !named)
      return say(
        /goo\.gl/.test(text)
          ? 'Short links hide the coordinate. Open the link, right click the spot and copy the numbers.'
          : 'Our map has no street or station by that name. In Google Maps, right click the spot and copy the numbers at the top.',
      );
    const p = named?.at ?? toLocal(map.origin, at!);
    if (Math.max(Math.abs(p[0]), Math.abs(p[1])) > map.half)
      return say(`That place is outside our map. It covers ${map.half * 2} by ${map.half * 2} m around ${map.place} station.`);
    pin = p;
    scene.goTo(p, 220);
    say(`${named?.name ?? 'That spot'} is marked on the map.`);
  });

  function centre(c: Pt[]) {
    const [xs, ys] = [c.map((p) => p[0]), c.map((p) => p[1])];
    const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    scene.goTo([Math.min(...xs) + w / 2, Math.min(...ys) + h / 2], Math.max(260, 2 * Math.max(w, h)));
  }

  $('loading').hidden = true;
  for (const id of ['views', 'north', 'corner', 'find']) $(id).hidden = false;
  if (asked && !opened) $('copied').textContent = DAMAGED;
  update();
  for (const c of allControls()) c.disabled = false;
  centre(plot.corners);
}

start().catch((error) => {
  console.error(error);
  failed('The map could not be loaded. Check the connection and reload the page.');
});
