// The city, the block and the camera. Loaded on its own, after the page is already up.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pieces, type Shape } from './cut.ts';
import { contains, distance, meet, type Pt, signedArea } from './geo.ts';
import type { CityMap } from './map.ts';
import type { Floor, Option } from './space.ts';

export type View = 'map' | '3d';
export type Screen = [number, number];

// The map view is the same camera with a very narrow lens from very far up, so buildings do not lean
// over the plot, and the step into 3D is one continuous move.
const LENS: Record<View, number> = { map: 1, '3d': 35 };
const TILTS = [54, 46, 38].map(THREE.MathUtils.degToRad); // 3D view, measured from straight down, the best looking first
const ACROSS = { min: 25, max: 1150 }; // metres seen from top to bottom of the screen

const COLOUR = {
  outside: 0xf7f8f9,
  ground: 0xe9ebee,
  road: 0xffffff,
  path: 0xf4f5f7,
  rail: 0x8b93a0,
  known: 0xc5cbd3,
  knownEdge: 0x6b7480,
  estimated: 0xdfe2e6,
  estimatedEdge: 0xb9bfc7,
  plot: 0xffffff,
  fireRoad: 0xd3d8de,
  planned: 0x9aa3af,
  // The one colour on the page: what the law allows, and the largest building inside it.
  allowed: 0x1f6fd1,
  allowedEdge: 0x0f3f80,
};

// The map data has no road widths, so these only say which road is bigger. They feed no rule.
const DRAWN_WIDTH: Record<string, number> = { primary: 11, tertiary: 9, residential: 6, service: 3.5, unknown: 3.5 };

const rad = THREE.MathUtils.degToRad;
const lerp = THREE.MathUtils.lerp;

function prism(ring: Pt[], top: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: top, bevelEnabled: false });
  g.deleteAttribute('uv');
  return g;
}

/** Flat strips along each line, with round joints. */
function strips(lines: { line: Pt[]; width: number }[]): THREE.BufferGeometry {
  const at: number[] = [];
  for (const { line, width } of lines) {
    const r = width / 2;
    line.forEach(([x, y], i) => {
      for (let k = 0; k < 10; k++) {
        const [a, b] = [(k / 10) * 2 * Math.PI, ((k + 1) / 10) * 2 * Math.PI];
        at.push(x, y, 0, x + r * Math.cos(a), y + r * Math.sin(a), 0, x + r * Math.cos(b), y + r * Math.sin(b), 0);
      }
      if (i === 0) return;
      const [px, py] = line[i - 1];
      const len = Math.hypot(x - px, y - py) || 1;
      const [nx, ny] = [(-(y - py) / len) * r, ((x - px) / len) * r];
      at.push(px + nx, py + ny, 0, px - nx, py - ny, 0, x - nx, y - ny, 0);
      at.push(px + nx, py + ny, 0, x - nx, y - ny, 0, x + nx, y + ny, 0);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return g;
}

/** Storeys stacked into walls, roofs and lines. Storeys with the same shape share their walls. */
function stack(floors: Floor[]) {
  const at: number[] = [];
  const lines: number[] = [];
  let from = 0;
  floors.forEach(({ shape, top }, k) => {
    for (const ring of shape)
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        lines.push(...a, top, ...b, top);
      });
    if (floors[k + 1]?.shape === shape) return;
    for (const ring of shape)
      ring.forEach((a, i) => {
        const [z, b] = [ring.at(i - 1)!, ring[(i + 1) % ring.length]];
        at.push(...a, from, ...b, from, ...b, top, ...a, from, ...b, top, ...a, top);
        const bend = Math.atan2((a[0] - z[0]) * (b[1] - a[1]) - (a[1] - z[1]) * (b[0] - a[0]), (a[0] - z[0]) * (b[0] - a[0]) + (a[1] - z[1]) * (b[1] - a[1]));
        if (Math.abs(bend) > 0.35) lines.push(...a, from, ...a, top); // a round corner has no edge to draw
      });
    for (const piece of pieces(shape)) {
      const rings = piece.map((r) => r.map(([x, y]) => new THREE.Vector2(x, y)));
      const all = rings.flat();
      for (const face of THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1))) for (const i of face) at.push(all[i].x, all[i].y, top);
    }
    from = top;
  });
  const faces = new THREE.BufferGeometry();
  faces.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  faces.computeVertexNormals();
  const edges = new THREE.BufferGeometry();
  edges.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  return { faces, edges };
}

const flatShape = (shape: Shape) =>
  new THREE.ShapeGeometry(
    pieces(shape).map(([outer, ...holes]) => {
      const s = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
      s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
      return s;
    }),
  );

/** Many shapes in one mesh, any of which can be taken out and put back. */
function merged(parts: THREE.BufferGeometry[]) {
  const geometry = mergeGeometries(parts);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const all = position.array.slice();
  const starts: number[] = [];
  let next = 0;
  for (const p of parts) {
    starts.push(next);
    next += p.getAttribute('position').array.length;
    p.dispose();
  }
  return {
    geometry,
    show(i: number, visible: boolean) {
      const [from, to] = [starts[i], starts[i + 1] ?? next];
      if (visible) position.array.set(all.subarray(from, to), from);
      else position.array.fill(0, from, to);
      position.needsUpdate = true;
    },
  };
}

export function createScene(host: HTMLElement, map: CityMap, onFrame: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Map of the city around the plot');
  host.prepend(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOUR.outside);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9ced6, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-0.5, -0.8, 1.4);
  scene.add(sun);

  // Ground layers are stacked by draw order, not by height, so they never flicker against each other.
  const flat = (geometry: THREE.BufferGeometry, color: number, order: number) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const roads = map.roads.map((r) => ({ line: r.line, width: DRAWN_WIDTH[r.kind] ?? 1.5, big: r.kind in DRAWN_WIDTH }));
  flat(new THREE.PlaneGeometry(map.half * 2, map.half * 2), COLOUR.ground, -6);
  flat(strips(roads.filter((r) => !r.big)), COLOUR.path, -5);
  flat(strips(roads.filter((r) => r.big)), COLOUR.road, -4);
  flat(strips(map.rail.map((line) => ({ line, width: 2 }))), COLOUR.rail, -3);
  for (const s of map.stations)
    for (const p of s.platforms) flat(new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)))), COLOUR.rail, -2);
  const plotGround = flat(new THREE.BufferGeometry(), COLOUR.plot, -1);
  const fireRoad = flat(new THREE.BufferGeometry(), COLOUR.fireRoad, -0.5);
  const plannedRoad = flat(new THREE.BufferGeometry(), COLOUR.planned, -0.5);

  const groups = [true, false].map((known) => {
    const index = map.buildings.flatMap((b, i) => ((b.from === 'known') === known ? [i] : []));
    const faces = merged(index.map((i) => prism(map.buildings[i].ring, map.buildings[i].height)));
    const edges = merged(
      index.map((i) => {
        const solid = prism(map.buildings[i].ring, map.buildings[i].height);
        const e = new THREE.EdgesGeometry(solid, 25);
        solid.dispose();
        return e;
      }),
    );
    scene.add(
      new THREE.Mesh(
        faces.geometry,
        new THREE.MeshLambertMaterial({ color: known ? COLOUR.known : COLOUR.estimated, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      ),
      new THREE.LineSegments(edges.geometry, new THREE.LineBasicMaterial({ color: known ? COLOUR.knownEdge : COLOUR.estimatedEdge })),
    );
    return { index, faces, edges };
  });
  const middles = map.buildings.map(({ ring }): Pt => [
    ring.reduce((s, p) => s + p[0], 0) / ring.length,
    ring.reduce((s, p) => s + p[1], 0) / ring.length,
  ]);
  const radii = map.buildings.map(({ ring }, i) => Math.max(...ring.map((p) => distance(p, middles[i]))));
  let hidden = new Set<number>();
  let corners: Pt[] | null = null; // of the building, or of the plot when nothing can stand on it
  let roof = 0;
  let highest = 0; // of everything drawn on the plot

  const solid = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const building = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: COLOUR.allowed, side: THREE.DoubleSide, ...solid }));
  const buildingEdges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COLOUR.allowedEdge }));
  // Where the city stands in front of the building, it shows through faintly.
  const ghost = new THREE.Mesh(
    building.geometry,
    new THREE.MeshBasicMaterial({ color: COLOUR.allowed, transparent: true, opacity: 0.2, depthFunc: THREE.GreaterDepth, depthWrite: false }),
  );
  // Everything the rules leave open, storey by storey, as glass around the building.
  const allowed = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ color: COLOUR.allowed, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
  );
  const allowedEdges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: COLOUR.allowed, transparent: true, opacity: 0.35 }));
  scene.add(building, buildingEdges, ghost, allowed, allowedEdges);

  // Camera
  const camera = new THREE.PerspectiveCamera(LENS.map, 1, 1, 1000);
  camera.up.set(0, 0, 1);
  type Pose = { x: number; y: number; polar: number; azimuth: number; across: number; lens: number };
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = false;
  controls.maxPolarAngle = rad(85);
  controls.listenToKeyEvents(canvas);
  let view: View = 'map';
  let flight: { from: Pose; to: Pose; start: number; ms: number } | null = null;

  const reach = (across: number, lens: number) => across / 2 / Math.tan(rad(lens / 2));
  const pose = (): Pose => ({
    x: controls.target.x,
    y: controls.target.y,
    polar: controls.getPolarAngle(),
    azimuth: controls.getAzimuthalAngle(),
    across: 2 * controls.getDistance() * Math.tan(rad(camera.fov / 2)),
    lens: camera.fov,
  });

  function place(p: Pose) {
    const d = reach(p.across, p.lens);
    const polar = Math.max(p.polar, 1e-6); // straight down has no "up" on the screen
    controls.target.set(p.x, p.y, 0);
    camera.position.set(p.x + d * Math.sin(polar) * Math.sin(p.azimuth), p.y - d * Math.sin(polar) * Math.cos(p.azimuth), d * Math.cos(polar));
    camera.fov = p.lens;
    camera.lookAt(controls.target);
  }

  function settle() {
    const top = view === 'map';
    controls.enabled = true;
    controls.enableRotate = !top;
    controls.mouseButtons = { LEFT: top ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.touches = { ONE: top ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: top ? THREE.TOUCH.DOLLY_PAN : THREE.TOUCH.DOLLY_ROTATE };
    controls.minDistance = reach(ACROSS.min, camera.fov);
    controls.maxDistance = reach(ACROSS.max, camera.fov);
    controls.update();
  }

  function fly(change: Partial<Pose>, ms = 750) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = pose();
    // Turn the short way round.
    const azimuth = change.azimuth ?? from.azimuth;
    from.azimuth = azimuth + Math.atan2(Math.sin(from.azimuth - azimuth), Math.cos(from.azimuth - azimuth));
    controls.enabled = false;
    flight = { from, to: { ...from, ...change, azimuth }, start: performance.now(), ms: still ? 0 : ms };
    redraw();
  }

  function advance(now: number) {
    if (!flight) return;
    const t = flight.ms ? Math.min(1, Math.max(0, (now - flight.start) / flight.ms)) : 1;
    const k = t * t * (3 - 2 * t);
    const { from, to } = flight;
    place({
      x: lerp(from.x, to.x, k),
      y: lerp(from.y, to.y, k),
      polar: lerp(from.polar, to.polar, k),
      azimuth: lerp(from.azimuth, to.azimuth, k),
      across: Math.exp(lerp(Math.log(from.across), Math.log(to.across), k)),
      lens: lerp(from.lens, to.lens, k),
    });
    if (t < 1) redraw();
    else {
      flight = null;
      settle();
    }
  }

  /** Whether a building stands between a point and the eye. */
  function covered([x, y]: Pt, z: number, eye: { x: number; y: number; z: number }): boolean {
    return map.buildings.some(({ ring, height }, i) => {
      if (height <= z || hidden.has(i)) return false;
      const t = Math.min(1, (height - z) / (eye.z - z)); // above this the line of sight is over the roof
      const over: Pt = [x + (eye.x - x) * t, y + (eye.y - y) * t];
      const [near, r] = [middles[i], radii[i]];
      if (near[0] + r < Math.min(x, over[0]) || near[0] - r > Math.max(x, over[0])) return false;
      if (near[1] + r < Math.min(y, over[1]) || near[1] - r > Math.max(y, over[1])) return false;
      return contains(ring, [x, y]) || ring.some((c, k) => meet([x, y], over, c, ring[(k + 1) % ring.length]));
    });
  }

  /** The angle that shows the most of the building: its roof, and the walls that face the eye. */
  function clearest(ring: Pt[], top: number, x: number, y: number, across: number) {
    const d = reach(across, LENS['3d']);
    const turn = Math.sign(signedArea(ring));
    const walls = ring.map((a, i) => {
      const b = ring[(i + 1) % ring.length];
      return { mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Pt, out: [(b[1] - a[1]) * turn, (a[0] - b[0]) * turn] };
    });
    let best = { polar: TILTS[0], azimuth: 0, cost: Infinity };
    for (const polar of TILTS)
      for (let k = 0; k < 24; k++) {
        const azimuth = rad(-30 + k * 15);
        const eye = { x: x + d * Math.sin(polar) * Math.sin(azimuth), y: y - d * Math.sin(polar) * Math.cos(azimuth), z: d * Math.cos(polar) };
        // Walls seen at a glancing angle say little, so only count those turned well towards the eye.
        const facing = walls.filter(({ mid: [mx, my], out: [ox, oy] }) => (eye.x - mx) * ox + (eye.y - my) * oy > 0.35 * Math.hypot(eye.x - mx, eye.y - my) * Math.hypot(ox, oy));
        const seen = [
          ...[...ring, ...walls.map((w) => w.mid)].map((p) => covered(p, top, eye)),
          ...facing.flatMap(({ mid }) => [covered(mid, top / 2, eye), covered(mid, 1, eye)]),
        ];
        const flat = facing.length < 2 ? 0.15 : 0; // one wall alone looks like a sheet, not a building
        const cost = seen.filter(Boolean).length / seen.length + flat;
        if (cost < best.cost) best = { polar, azimuth, cost };
      }
    return { polar: best.polar, azimuth: best.azimuth };
  }

  // Frames are drawn only when something asks for one.
  let queued = false;
  let frames = 0;
  function redraw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  }
  function frame(now: number) {
    queued = false;
    frames++;
    if (flight) advance(now);
    else controls.update(); // asks for the next frame itself while the movement settles
    keepOnMap();
    const d = controls.getDistance();
    camera.near = Math.max(1, d - 1500);
    camera.far = d + 3000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    onFrame();
  }
  function keepOnMap() {
    const t = controls.target;
    const limit = (v: number) => Math.min(map.half, Math.max(-map.half, v));
    const [dx, dy] = [limit(t.x) - t.x, limit(t.y) - t.y];
    t.x += dx;
    t.y += dy;
    camera.position.x += dx;
    camera.position.y += dy;
  }
  controls.addEventListener('change', redraw);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    redraw();
  };
  new ResizeObserver(resize).observe(host);

  place({ x: 0, y: 0, polar: 0, azimuth: 0, across: 520, lens: LENS.map });
  settle();
  resize();

  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();

  return {
    canvas,
    redraw,
    get view() {
      return view;
    },
    get frames() {
      return frames;
    },
    /** How far the view is turned from north, in radians. */
    get turn() {
      return controls.getAzimuthalAngle();
    },
    get metresPerPixel() {
      return pose().across / host.clientHeight;
    },
    show(next: View) {
      view = next;
      if (next === 'map') return fly({ polar: 0, azimuth: 0, lens: LENS.map });
      let { x, y, across } = pose();
      let angle = { polar: TILTS[0], azimuth: rad(-30) };
      if (corners) {
        const box = new THREE.Box2().setFromPoints(corners.map((c) => new THREE.Vector2(...c)));
        ({ x, y } = box.getCenter(new THREE.Vector2()));
        across = Math.max(200, 2.5 * box.getSize(new THREE.Vector2()).length(), Math.min(450, 2.3 * highest));
        angle = clearest(corners, roof, x, y, across);
      }
      fly({ x, y, across, ...angle, lens: LENS['3d'] });
    },
    northUp: () => fly({ azimuth: 0 }),
    goTo: ([x, y]: Pt, across = pose().across) => fly({ x, y, across }),
    /** Whether the ground at this point is behind a building. */
    covered: (p: Pt) => view === '3d' && covered(p, 0, camera.position),
    /** The point on the ground under a place on the screen. */
    ground(clientX: number, clientY: number): Pt | null {
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), camera);
      return ray.ray.intersectPlane(floor, hit) ? [hit.x, hit.y] : null;
    },
    /** Where a point on the ground is on the screen, or null when it is behind the camera. */
    project([x, y]: Pt): Screen | null {
      const v = hit.set(x, y, 0).project(camera);
      return v.z < 1 && v.z > -1 ? [((v.x + 1) / 2) * host.clientWidth, ((1 - v.y) / 2) * host.clientHeight] : null;
    },
    /** Draws what is allowed on the plot and takes away the buildings it replaces. Returns how many. */
    setSpace(ring: Pt[] | null, given: Shape, option: Option | null): number {
      const most = option?.most ?? null;
      corners = most?.base[0] ?? ring;
      roof = most?.roof ?? 0;
      highest = option?.legal.at(-1)?.top ?? 0;
      for (const mesh of [building, buildingEdges, allowed, allowedEdges, plotGround, fireRoad, plannedRoad]) mesh.geometry.dispose();
      plotGround.geometry = ring ? flatShape([ring]) : new THREE.BufferGeometry();
      fireRoad.geometry = most ? flatShape(most.fireRoad) : new THREE.BufferGeometry();
      plannedRoad.geometry = flatShape(given);
      const inside = stack(most?.floors ?? []);
      [building.geometry, ghost.geometry, buildingEdges.geometry] = [inside.faces, inside.faces, inside.edges];
      const around = stack(option?.legal ?? []);
      [allowed.geometry, allowedEdges.geometry] = [around.faces, around.edges];
      const gone = new Set(ring ? middles.flatMap((m, i) => (contains(ring, m) ? [i] : [])) : []);
      for (const { index, faces, edges } of groups)
        index.forEach((building, i) => {
          if (gone.has(building) === hidden.has(building)) return;
          faces.show(i, !gone.has(building));
          edges.show(i, !gone.has(building));
        });
      hidden = gone;
      redraw();
      return gone.size;
    },
  };
}

export type CityScene = ReturnType<typeof createScene>;
