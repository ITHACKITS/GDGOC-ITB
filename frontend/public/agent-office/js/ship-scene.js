import * as THREE from 'three';
import { mat, GLOW, B, G, floorTex, floor, bookshelf } from './office-props.js';
import { PI, T, ROOMS } from './office-map.js';
import { buildVoyage } from './voyage.js';
import { buildScenery } from './scenery.js';
import { HULL, buildHullLoft, halfWidth, keel, sheer, skinAt, waterlineOutline } from './hull.js';

// The agent office dressed as the deck of a mail packet ship. Every spot, desk and
// route still comes from office-map.js, so the agents walk exactly where they always
// did: this module only decides what stands around them. Rooms along the back wall
// become the captain's cabin, the briefing deck, the galley and the crew rest; the
// glass offices become roped crew stations.

const P = {
  deck: '#C99B66', deck2: '#BE8F5A',
  // A galleon in warm orange timber with teal bands toward the water line.
  hull: '#C47A3D', hull2: '#B06A32', wale: '#7A4520', teal: '#3FA3B5', teal2: '#2C7F98',
  hullLow: '#2B6A80', boot: '#B5483B', rub: '#D9A066',
  rail: '#8A5530', railTop: '#C98A4E', wood: '#8A5A34', woodD: '#5E3D24', woodL: '#C49A68',
  brass: '#C9A14A', iron: '#33312F', rope: '#D6BD8E', canvas: '#EFE4CC', sail: '#F6EEDB',
  crate: '#B08850', paper: '#F5EEDC', red: '#C9463D', navy: '#1F3A5F', copper: '#B87333',
  brand: '#E0531F', gold: '#E8B84B',
};

// Sea, foam and lantern strength per Overseas time-of-day theme.
const SEA_THEMES = {
  morning: { water: '#3E92BC', foam: '#FFF7EA', lamps: 0.55, gulls: true, smoke: '#E9E4DC' },
  afternoon: { water: '#2585BD', foam: '#FFFFFF', lamps: 0.35, gulls: true, smoke: '#E4E4E4' },
  evening: { water: '#33467E', foam: '#F7D8D0', lamps: 1.15, gulls: true, smoke: '#B9A7B5' },
  night: { water: '#0F2A47', foam: '#A9C2E0', lamps: 1.6, gulls: false, smoke: '#59647A' },
};

const ZC = -4.5; // the ship's centre line
// The opening in the far-side rail where the crew walks aboard from the pier.
export const GANGWAY_X = 14;
const GANGWAY_W = 3.4;
const HB = HULL.hb; // half the beam
const STERN = HULL.stern;
const TIP = HULL.tip;
const WATER_Y = -16; // the deck stands tall above the water: a big ship

// ---------------------------------------------------------------------------
// Small builders
// ---------------------------------------------------------------------------
const cylGeos = new Map();
function cyl(p, rt, rb, h, c, x, y, z, seg = 14, shadow = true) {
  const k = `${rt}|${rb}|${h}|${seg}`;
  if (!cylGeos.has(k)) cylGeos.set(k, new THREE.CylinderGeometry(rt, rb, h, seg));
  const m = new THREE.Mesh(cylGeos.get(k), typeof c === 'string' ? mat(c) : c);
  m.position.set(x, y + h / 2, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  p.add(m);
  return m;
}

function torus(p, r, tube, c, x, y, z, rx = PI / 2, ry = 0) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 28), typeof c === 'string' ? mat(c) : c);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  m.castShadow = true;
  p.add(m);
  return m;
}

function barrel(p, x, z, h = 3, r = 1.2, y = 0) {
  const g = G(p, x, z, 0, y);
  cyl(g, r, r * 0.86, h / 2, P.wood, 0, 0, 0);
  cyl(g, r * 0.86, r, h / 2, P.wood, 0, h / 2, 0);
  [0.18, 0.82].forEach((k) => cyl(g, r * 0.99, r * 0.99, 0.22, P.iron, 0, h * k - 0.11, 0, 14, false));
  cyl(g, r * 0.8, r * 0.8, 0.08, P.woodD, 0, h, 0, 14, false);
  return g;
}

function crate(p, x, z, s = 3, y = 0, ry = 0) {
  const g = G(p, x, z, ry, y);
  B(g, s, s, s, P.crate, 0, 0, 0);
  [-1, 1].forEach((k) => {
    B(g, s + 0.06, 0.3, 0.3, P.woodD, 0, 0.1, (k * (s - 0.3)) / 2, false);
    B(g, s + 0.06, 0.3, 0.3, P.woodD, 0, s - 0.4, (k * (s - 0.3)) / 2, false);
  });
  const diag = B(g, 0.3, s * 1.2, 0.08, P.woodD, 0, -0.1, s / 2 + 0.02, false);
  diag.rotation.z = 0.78;
  diag.position.y = s / 2;
  return g;
}

function lantern(p, x, y, z, s = 1) {
  const g = G(p, x, z, 0, y);
  g.scale.setScalar(s);
  B(g, 0.9, 0.2, 0.9, P.iron, 0, 0, 0);
  B(g, 0.7, 1.05, 0.7, GLOW('#FFC46B', 1.1), 0, 0.2, 0, false);
  [-1, 1].forEach((a) => [-1, 1].forEach((b) => B(g, 0.12, 1.05, 0.12, P.iron, a * 0.38, 0.2, b * 0.38, false)));
  B(g, 0.95, 0.25, 0.95, P.iron, 0, 1.25, 0);
  B(g, 0.5, 0.25, 0.5, P.iron, 0, 1.5, 0, false);
  torus(g, 0.25, 0.06, P.iron, 0, 2, 0, 0);
  return g;
}

function coil(p, x, z, r = 1.6, layers = 3) {
  for (let i = 0; i < layers; i++) torus(p, r - i * 0.18, 0.26, P.rope, x, 0.26 + i * 0.36, z);
}

// Straight rope rails between posts, with door gaps (measured along the line from its
// start): what the glass office walls become. Instanced, since there are hundreds.
function ropeRails(p, lines) {
  const posts = [];
  const spans = [];
  for (const [x0, z0, x1, z1, gaps = []] of lines) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ux = (x1 - x0) / len;
    const uz = (z1 - z0) / len;
    let cuts = [[0, len]];
    for (const [a, b] of gaps) {
      cuts = cuts.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([q, r]) => r - q > 0.2)));
    }
    for (const [s, e] of cuts) {
      const n = Math.max(1, Math.round((e - s) / 4.6));
      for (let i = 0; i <= n; i++) {
        const d = s + ((e - s) * i) / n;
        posts.push([x0 + ux * d, z0 + uz * d]);
        if (i) {
          const d0 = s + ((e - s) * (i - 1)) / n;
          spans.push([x0 + ux * d0, z0 + uz * d0, x0 + ux * d, z0 + uz * d]);
        }
      }
    }
  }

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);

  const postGeo = new THREE.BoxGeometry(0.42, 2.6, 0.42).translate(0, 1.3, 0);
  const capGeo = new THREE.BoxGeometry(0.6, 0.24, 0.6).translate(0, 2.72, 0);
  const postMesh = new THREE.InstancedMesh(postGeo, mat(P.rail), posts.length);
  const capMesh = new THREE.InstancedMesh(capGeo, mat(P.brass, { metalness: 0.4, roughness: 0.45 }), posts.length);
  posts.forEach(([x, z], i) => {
    m4.makeTranslation(x, 0, z);
    postMesh.setMatrixAt(i, m4);
    capMesh.setMatrixAt(i, m4);
  });

  // Each span sags: two straight pieces meeting a little lower in the middle.
  const ropeGeo = new THREE.BoxGeometry(1, 0.15, 0.15);
  const ropeMesh = new THREE.InstancedMesh(ropeGeo, mat(P.rope), spans.length * 2);
  let k = 0;
  for (const [x0, z0, x1, z1] of spans) {
    const a = new THREE.Vector3(x0, 2.25, z0);
    const b = new THREE.Vector3(x1, 2.25, z1);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y -= 0.38;
    for (const [from, to] of [[a, mid], [mid, b]]) {
      v.subVectors(to, from);
      const len = v.length();
      q.setFromUnitVectors(X, v.normalize());
      s.set(len, 1, 1);
      m4.compose(from.clone().add(to).multiplyScalar(0.5), q, s);
      ropeMesh.setMatrixAt(k++, m4);
    }
  }

  for (const m of [postMesh, capMesh, ropeMesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(m);
  }
}

// ---------------------------------------------------------------------------
// Hull, rails and the sea
// ---------------------------------------------------------------------------
const toShape = (pts) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));

// Round lit portholes along the hull, following the sheer; the stern gallery windows
// across the transom: the decks below the crew's.
function hullPorts(p) {
  const glass = GLOW('#FFD08A', 0.6);
  const rim = mat(P.teal2, { metalness: 0.2, roughness: 0.5 });
  const portGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.3, 16).rotateX(PI / 2);
  const rimGeo = new THREE.TorusGeometry(0.85, 0.18, 8, 20);
  for (const side of [-1, 1]) {
    for (let x = -78; x <= STERN - 6; x += 6.5) {
      const y = -3.4 + 0.5 * sheer(x);
      const g = G(p, x, ZC + side * (skinAt(x, y) + 0.05), side > 0 ? 0 : PI, y);
      g.add(new THREE.Mesh(portGeo, glass));
      const r = new THREE.Mesh(rimGeo, rim);
      r.position.z = 0.12;
      g.add(r);
    }
  }
  const top = sheer(STERN);
  for (const [y, n] of [[-3, 5], [top - 4.5, 3]]) {
    for (let k = 0; k < n; k++) {
      const z = ZC + (k - (n - 1) / 2) * 5.4;
      const w = G(p, STERN + 0.05, z, PI / 2, y);
      B(w, 3, 3.4, 0.2, P.wale, 0, 0, 0);
      B(w, 2.4, 2.8, 0.1, glass, 0, 0.3, 0.12, false);
      B(w, 0.14, 2.8, 0.14, P.wale, 0, 0.3, 0.2, false);
    }
  }
}

// A balustrade from a to b at height y: rails top and bottom with turned balusters.
function balustrade(p, [x0, z0], [x1, z1], y) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.2) return;
  const g = G(p, (x0 + x1) / 2, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0), y);
  B(g, len + 0.4, 0.35, 0.6, P.railTop, 0, 2.1, 0);
  B(g, len + 0.3, 0.3, 0.45, P.rail, 0, 0, 0, false);
  const n = Math.max(1, Math.round(len / 1.3));
  for (let k = 0; k <= n; k++) cyl(g, 0.16, 0.22, 1.85, P.rail, -len / 2 + (len * k) / n, 0.25, 0, 6, false);
}

// The stem post up the cutwater, curling over above the stem head.
function prowScroll(p) {
  const curve = new THREE.CatmullRomCurve3(
    [
      [TIP + 18, keel(TIP + 18) - 0.4],
      [TIP + 8, keel(TIP + 8) - 0.6],
      [TIP + 1.5, 4],
      [TIP - 1, 14],
      [TIP - 3.2, 21],
      [TIP - 2.4, 25.2],
      [TIP + 0.4, 25.4],
      [TIP + 0.9, 23.4],
    ].map(([x, y]) => new THREE.Vector3(x, y, ZC)),
  );
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 1.1, 10, false), mat(P.hull2));
  stem.castShadow = true;
  p.add(stem);
  const band = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 1.18, 10, false), mat(P.teal2));
  band.scale.set(1, 1, 0.35);
  band.position.z = ZC * 0.65;
  p.add(band);
}

// Steps up the ramp from the main deck to a castle, centred on z.
function castleSteps(p, x0, x1, z) {
  const n = Math.round(Math.abs(x1 - x0) / 0.9);
  for (let k = 0; k < n; k++) {
    const x = x0 + ((x1 - x0) * (k + 0.5)) / n;
    B(p, Math.abs(x1 - x0) / n + 0.05, Math.max(0.1, sheer(x) + 0.15), 5, P.hull2, x, 0, z);
  }
}

function buildHull(p) {
  const tex = floorTex(P.deck, P.deck2, 8, true);
  tex.repeat.set(1 / 16, 1 / 16);
  const deckMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: THREE.DoubleSide });
  buildHullLoft(p, { palette: P, deckMat, mat });
  prowScroll(p);
  hullPorts(p);
  const [d0, d1] = HULL.deck;
  castleSteps(p, d0, d0 - 8, ZC + 18);
  castleSteps(p, d1, d1 + 8, ZC + 18);

  // Main deck bulwarks: solid along the far side (open at the gangway), an open rail on
  // the near side so the deck stays visible from the camera.
  const xs = [];
  for (let x = d0; x < d1; x += 4) xs.push(x);
  xs.push(d1);
  const gap = [GANGWAY_X - GANGWAY_W / 2, GANGWAY_X + GANGWAY_W / 2];
  for (const side of [-1, 1]) {
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i];
      const b = xs[i + 1];
      const zOf = (x) => ZC + side * (halfWidth(x) - 0.75);
      if (side < 0) {
        const pieces = a < gap[1] && b > gap[0] ? [[a, gap[0]], [gap[1], b]].filter(([u, v]) => v - u > 0.1) : [[a, b]];
        for (const [u, v] of pieces) {
          const g = G(p, (u + v) / 2, (zOf(u) + zOf(v)) / 2, -Math.atan2(zOf(v) - zOf(u), v - u));
          const len = Math.hypot(v - u, zOf(v) - zOf(u));
          B(g, len + 0.35, 2.7, 0.7, P.rail, 0, 0, 0);
          B(g, len + 0.45, 0.3, 1.05, P.railTop, 0, 2.7, 0);
        }
        if (a < gap[0] && b > gap[0]) gap.forEach((x) => B(p, 0.6, 4.2, 0.9, P.woodD, x, 0, zOf(x)));
      } else {
        const g = G(p, (a + b) / 2, (zOf(a) + zOf(b)) / 2, -Math.atan2(zOf(b) - zOf(a), b - a));
        const len = Math.hypot(b - a, zOf(b) - zOf(a));
        B(g, len + 0.3, 0.3, 0.55, P.railTop, 0, 2.5, 0);
        B(g, len + 0.3, 0.18, 0.22, P.rail, 0, 1.3, 0, false);
        B(p, 0.45, 2.5, 0.45, P.rail, a, 0, zOf(a));
      }
    }
  }

  // Balustrades along the raised bow and stern, following the sheer, and across the transom.
  const ends = [];
  for (let x = TIP + 6; x < d0; x += 3) ends.push(x);
  ends.push(d0);
  const aft = [d1];
  for (let x = d1 + 3; x < STERN - 0.8; x += 3) aft.push(x);
  aft.push(STERN - 0.8);
  for (const run of [ends, aft]) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < run.length - 1; i++) {
        const a = run[i];
        const b = run[i + 1];
        const pa = [a, ZC + side * Math.max(0.6, halfWidth(a) - 0.8)];
        const pb = [b, ZC + side * Math.max(0.6, halfWidth(b) - 0.8)];
        balustrade(p, pa, pb, (sheer(a) + sheer(b)) / 2);
      }
    }
  }
  const tw = halfWidth(STERN - 0.8) - 0.8;
  balustrade(p, [STERN - 0.8, ZC - tw], [STERN - 0.8, ZC + tw], sheer(STERN - 0.8));
}

// A round patch of low-poly sea that fades out at its rim, so the page behind shows
// through, with a ring of foam hugging the hull.
function buildSea(p, small) {
  const group = new THREE.Group();
  group.userData.keepColor = true;
  p.add(group);

  const n = small ? 72 : 100;
  const geo = new THREE.PlaneGeometry(440, 440, n, n).rotateX(-PI / 2);
  geo.translate(-14, 0, ZC);
  const waterMat = new THREE.MeshStandardMaterial({
    color: SEA_THEMES.night.water,
    roughness: 0.55,
    metalness: 0.08,
    flatShading: true,
    transparent: false,
  });
  const water = new THREE.Mesh(geo, waterMat);
  water.position.y = WATER_Y;
  group.add(water);

  const foamShape = toShape(waterlineOutline(WATER_Y, 2.6));
  foamShape.holes.push(new THREE.Path(waterlineOutline(WATER_Y, -0.3).map(([x, z]) => new THREE.Vector2(x, z))));
  const foamMat = new THREE.MeshBasicMaterial({ color: SEA_THEMES.night.foam, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const foam = new THREE.Mesh(new THREE.ShapeGeometry(foamShape, 1).rotateX(PI / 2), foamMat);
  foam.position.y = WATER_Y + 0.45;
  group.add(foam);

  return { water, geo, base: geo.attributes.position.array.slice(), waterMat, foamMat };
}

// Height of the swell at a point of the sea (relative to the water line). `travel`:
// how far the ship has sailed; the swell slides astern by that much.
// The swell dies away in a circle round the ship, so the faceted sea melts into the
// flat open sea with no square edge.
const SWELL_R = [120, 205];

export function waveAt(x0, z, t, travel = 0) {
  const r = Math.hypot(x0 + 14, z - ZC);
  if (r >= SWELL_R[1]) return 0;
  const k = Math.min(1, Math.max(0, (r - SWELL_R[0]) / (SWELL_R[1] - SWELL_R[0])));
  const fade = 1 - k * k * (3 - 2 * k);
  const x = x0 - travel;
  return fade * (Math.sin(x * 0.085 + t * 1.05) * 0.42 + Math.sin(z * 0.12 - t * 1.35) * 0.32 + Math.sin((x + z) * 0.2 + t * 2.1) * 0.16);
}

function updateSea(sea, t, travel = 0) {
  const pos = sea.geo.attributes.position.array;
  const b = sea.base;
  for (let i = 0; i < pos.length; i += 3) pos[i + 1] = waveAt(b[i], b[i + 2], t, travel);
  sea.geo.attributes.position.needsUpdate = true;
  sea.foamMat.opacity = 0.34 + Math.sin(t * 1.6) * 0.1;
}

// ---------------------------------------------------------------------------
// Masts, sails, flags and rigging
// ---------------------------------------------------------------------------
function sailTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(120,90,50,.16)';
  for (let i = 1; i < 6; i++) x.fillRect((i * 128) / 6, 0, 1.5, 128);
  x.fillStyle = 'rgba(120,90,50,.22)';
  x.fillRect(0, 0, 128, 5);
  x.fillRect(0, 123, 128, 5);
  return new THREE.CanvasTexture(cv);
}

let sailMat = null;

// A square sail hanging from a yard at the group's origin: built in the yard's plane
// (across the ship) and billowing toward the bow.
function squareSail(p, w, h, bulge) {
  sailMat ??= new THREE.MeshStandardMaterial({ color: P.sail, map: sailTexture(), roughness: 0.9, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(w, h, 10, 6).translate(0, -h / 2, 0).rotateY(PI / 2);
  const m = new THREE.Mesh(geo, sailMat);
  m.castShadow = true;
  p.add(m);
  return { kind: 'sail', mesh: m, geo, base: geo.attributes.position.array.slice(), w, h, bulge, phase: Math.random() * 6 };
}

function flag(p, w, h, material, taper = false) {
  const geo = new THREE.PlaneGeometry(w, h, 12, 2).translate(w / 2, 0, 0);
  if (taper) {
    const a = geo.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) a[i + 1] *= 1 - (a[i] / w) * 0.85;
  }
  const m = new THREE.Mesh(geo, material);
  p.add(m);
  return { kind: 'flag', geo, base: geo.attributes.position.array.slice(), w, phase: Math.random() * 6 };
}

function mast(p, x, z, o) {
  const { height, lower, upper, brace = 0.32, nest = false, pennant } = o;
  cyl(p, 0.55, 0.82, height, P.woodD, x, 0, z, 16);
  cyl(p, 1.15, 1.25, 0.6, P.brass, x, 0, z, 16, false);
  const sails = [];
  for (const [y, w, h] of [lower, upper]) {
    const rig = G(p, x, z, brace, y);
    const yard = cyl(rig, 0.26, 0.26, w + 1.6, P.woodD, 0, -(w + 1.6) / 2, 0, 10);
    yard.rotation.x = PI / 2;
    yard.position.y = 0;
    sails.push(squareSail(rig, w, h, h * 0.2));
  }
  if (nest) {
    cyl(p, 1.9, 1.5, 0.3, P.woodD, x, lower[0] + 1.2, z, 18);
    torus(p, 1.8, 0.12, P.woodD, x, lower[0] + 2.6, z);
    [0, 1, 2, 3, 4, 5].forEach((i) => {
      const a = (i / 6) * PI * 2;
      B(p, 0.16, 1.2, 0.16, P.woodD, x + Math.cos(a) * 1.8, lower[0] + 1.5, z + Math.sin(a) * 1.8, false);
    });
  }
  cyl(p, 0.42, 0.42, 0.5, P.brass, x, height, z, 12, false);
  const pole = G(p, x, z, PI, height + 0.3); // streams toward the bow, with the wind
  const flags = pennant ? [flag(pole, 6.5, 1.2, mat(pennant, { side: THREE.DoubleSide }), true)] : [];
  return { sails, flags, top: [x, height, z] };
}

const INDONESIA_RED = '#CE1126';

function ensignMaterial() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 80;
  const x = cv.getContext('2d');
  // Sang Merah Putih: red over white, a 2:3 flag.
  x.fillStyle = INDONESIA_RED;
  x.fillRect(0, 0, 128, 40);
  x.fillStyle = '#FFFFFF';
  x.fillRect(0, 40, 128, 40);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 });
}

function rigging(p, masts, bowsprit) {
  const pts = [];
  const line = (a, b) => pts.push(...a, ...b);
  for (const m of masts) {
    const [x, h, z] = m.top;
    for (const dx of [-3, 0, 3]) {
      line([x, h - 1.5, z], [x + dx, 2.8, ZC - HB + 0.9]);
      line([x, h - 1.5, z], [x + dx, 2.7, ZC + HB - 0.9]);
    }
  }
  for (let i = 0; i < masts.length - 1; i++) line(masts[i + 1].top, [masts[i].top[0], masts[i].top[1] - 7, masts[i].top[2]]);
  line(masts[0].top, bowsprit);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  p.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#4E3B2A' })));
}

// ---------------------------------------------------------------------------
// Seagulls
// ---------------------------------------------------------------------------
function gull(p) {
  const g = new THREE.Group();
  B(g, 0.8, 0.7, 2.2, '#F4F2EE', 0, -0.35, 0);
  B(g, 0.7, 0.65, 0.7, '#F4F2EE', 0, -0.1, 1.25);
  B(g, 0.22, 0.2, 0.5, '#E8A23A', 0, 0, 1.75, false);
  B(g, 0.6, 0.2, 0.7, '#8A8F96', 0, -0.2, -1.3, false);
  const wings = [-1, 1].map((side) => {
    const w = new THREE.Group();
    w.position.set(side * 0.35, 0.1, 0.1);
    B(w, 2.6, 0.12, 1.1, '#E9ECEF', (side * 2.6) / 2, 0, 0, false);
    B(w, 1.1, 0.13, 0.9, '#5D646C', side * 2.4, 0.01, -0.05, false);
    g.add(w);
    return w;
  });
  p.add(g);
  return { g, wings, side: [-1, 1] };
}

// ---------------------------------------------------------------------------
// The four rooms along the back wall, built where they stood in the original office;
// the caller's group moves each to where the layout puts it.
// ---------------------------------------------------------------------------
function captainCabin(g, out) {
  floor(g, -50.5, -30, -32.5, -13, floorTex('#8C5E3C', '#83573A', 8, true), 10, 0.01);
  [-50.25, -30.25].forEach((x) => {
    B(g, 0.5, 3.4, 19.5, P.rail, x, 0, -22.75);
    B(g, 0.75, 0.3, 19.7, P.railTop, x, 3.4, -22.75);
  });
  // Front wall with the doorway the route uses (x -36..-32), under a carved lintel.
  B(g, 14.5, 3.4, 0.5, P.rail, -43.25, 0, -13);
  B(g, 14.7, 0.3, 0.75, P.railTop, -43.25, 3.4, -13);
  B(g, 2, 3.4, 0.5, P.rail, -31, 0, -13);
  B(g, 2.2, 0.3, 0.75, P.railTop, -31, 3.4, -13);
  [-36, -32].forEach((x) => B(g, 0.6, 10, 0.6, P.woodD, x, 0, -13));
  B(g, 4.8, 0.7, 0.8, P.woodD, -34, 10, -13);
  B(g, 1.6, 0.6, 0.1, P.brass, -34, 10.05, -12.56, false);

  // Stern gallery: a tall back wall with lit windows.
  B(g, 20.5, 8.5, 0.6, P.rail, -40.25, 0, -32.6);
  B(g, 20.9, 0.45, 1, P.railTop, -40.25, 8.5, -32.6);
  [-46, -40.25, -34.5].forEach((x) => {
    B(g, 3.4, 2.8, 0.2, P.woodD, x, 3.6, -32.25);
    B(g, 2.9, 2.3, 0.1, GLOW('#FFD59A', 0.55), x, 3.85, -32.12, false);
    B(g, 0.14, 2.3, 0.12, P.woodD, x, 3.85, -32.05, false);
    B(g, 2.9, 0.14, 0.12, P.woodD, x, 4.95, -32.05, false);
  });

  // Rug, the captain's desk and two visitor chairs.
  B(g, 14, 0.06, 9, '#7A2E2A', -42, 0.02, -21.5, false);
  B(g, 12.4, 0.07, 7.4, '#C9A15A', -42, 0.03, -21.5, false);
  B(g, 11.2, 0.08, 6.2, '#7A2E2A', -42, 0.04, -21.5, false);
  const md = G(g, -42, -21);
  B(md, 10, 0.6, 4.4, P.woodD, 0, 2.5, 0);
  B(md, 9.6, 2.5, 0.4, '#4E321D', 0, 0, 2);
  B(md, 0.5, 2.5, 4, '#4E321D', -4.75, 0, 0);
  B(md, 0.5, 2.5, 4, '#4E321D', 4.75, 0, 0);
  B(md, 4.2, 0.05, 2.6, '#EFE2C0', 0.6, 3.1, 0.2, false);
  B(md, 3.6, 0.03, 2, '#8FC1D6', 0.6, 3.15, 0.2, false);
  B(md, 1.1, 0.04, 0.7, '#5E9A4E', 1.3, 3.18, -0.1, false);
  B(md, 0.8, 0.04, 0.5, '#E8D2A0', -0.3, 3.18, 0.6, false);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 12), mat('#3F7FAE'));
  globe.position.set(3.6, 4.65, -0.6);
  globe.castShadow = true;
  md.add(globe);
  cyl(md, 0.5, 0.7, 0.6, P.brass, 3.6, 3.1, -0.6);
  torus(md, 1.1, 0.07, P.brass, 3.6, 4.65, -0.6, 0, 0.4);
  cyl(md, 0.35, 0.35, 0.6, '#1A1A1A', -3.4, 3.1, 1.2);
  const quill = B(md, 0.12, 1.6, 0.3, '#F5F1E8', -3.2, 3.5, 1.2, false);
  quill.rotation.z = -0.35;
  lantern(md, -3.8, 3.1, -1.2, 1.1);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 2, 12), mat('#BFE3D8', { transparent: true, opacity: 0.45 }));
  bottle.rotation.z = PI / 2;
  bottle.position.set(-1.5, 3.55, -1.3);
  md.add(bottle);
  B(md, 1.2, 0.5, 0.25, P.wood, -1.5, 3.3, -1.3, false);
  [-45, -39].forEach((x, i) => {
    const c = G(g, x, -16, PI + (i ? -0.15 : 0.15));
    B(c, 2.2, 0.35, 2.2, P.woodD, 0, 1.6, 0);
    [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].forEach(([lx, lz]) => B(c, 0.28, 1.6, 0.28, P.woodD, lx, 0, lz));
    B(c, 2.2, 2.2, 0.3, P.woodD, 0, 1.95, -0.95);
    B(c, 1.9, 0.2, 1.9, '#7A2E2A', 0, 1.95, 0.05, false);
  });
  bookshelf(g, -46.7, -31.3, 0, 6.5, 7.6);

  // Sea chest
  const ch = G(g, -32.8, -30.2);
  B(ch, 3.2, 2, 2.2, P.wood, 0, 0, 0);
  B(ch, 3.3, 0.6, 2.3, P.woodD, 0, 2, 0);
  [-1, 1].forEach((k) => B(ch, 0.2, 2.65, 2.35, P.iron, k * 1.1, 0, 0, false));
  B(ch, 0.5, 0.6, 0.1, P.brass, 0, 1.55, 1.14, false);

  const pl = new THREE.PointLight('#FFC27A', 45, 24, 2);
  pl.position.set(-41, 7, -21);
  g.add(pl);
  out.lamps.push({ light: pl, base: 45 });
}

function chartScreenMaterial() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = '#2A5F86';
  x.fillRect(0, 0, 256, 128);
  x.strokeStyle = 'rgba(255,255,255,.18)';
  x.lineWidth = 1;
  for (let i = 16; i < 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); }
  for (let j = 16; j < 128; j += 32) { x.beginPath(); x.moveTo(0, j); x.lineTo(256, j); x.stroke(); }
  x.strokeStyle = 'rgba(255,255,255,.35)';
  x.beginPath();
  x.arc(224, 100, 16, 0, PI * 2);
  x.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, color: '#FFFFFF', emissive: '#3E86B8', emissiveIntensity: 0.25, roughness: 0.6 });
}

function briefingDeck(g, out) {
  // Compass rose inlaid in the deck where the team gathers.
  const cx = -13;
  const cz = -19;
  torus(g, 6.2, 0.18, P.brass, cx, 0.06, cz);
  torus(g, 4.4, 0.1, P.brass, cx, 0.06, cz);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const long = i % 2 === 0;
    const r = B(g, long ? 11.6 : 7.2, 0.05, long ? 0.55 : 0.4, i === 0 ? P.red : long ? '#E6D3A8' : '#B99A68', cx, 0.03 + i * 0.002, cz, false);
    r.rotation.y = a;
  }

  // The chart board on its easel: the 'screen' and 'slides' the briefing lights up.
  [-19.6, -6.4].forEach((x) => B(g, 0.6, 4, 0.6, P.woodD, x, 0, -32.1));
  B(g, 13.6, 7, 0.4, P.woodD, -13, 3.6, -32.1);
  const scr = chartScreenMaterial();
  B(g, 12.8, 6.2, 0.1, scr, -13, 4, -31.85, false);
  const slideMats = [];
  const slide = (sx, sy, w, h, c, rz = 0) => {
    const m = mat(c, { emissive: c, emissiveIntensity: 0.3, transparent: true, opacity: 0 });
    slideMats.push(m);
    const b = B(g, w, h, 0.05, m, -13 + sx, sy, -31.76, false);
    b.rotation.z = rz;
  };
  slide(-3.6, 8.2, 2.6, 1.3, '#E8D2A0');
  slide(-3.6, 8.45, 1.5, 0.8, '#5E9A4E');
  slide(3.4, 5.4, 3, 1.5, '#E8D2A0');
  slide(3.4, 5.7, 1.7, 0.9, '#5E9A4E');
  [0, 1, 2, 3, 4].forEach((i) => slide(-2 + i * 1.05, 8 - i * 0.55, 0.6, 0.18, '#F2C230', -0.45));
  slide(4.2, 6.1, 1.1, 0.2, '#E0483E', 0.78);
  slide(4.2, 6.1, 1.1, 0.2, '#E0483E', -0.78);
  slide(-5.3, 9.2, 0.9, 0.45, '#F5F1E8');
  out.screen = scr;
  out.slideMats = slideMats;

  // Chart chest below the board, with rolled charts and brass instruments.
  B(g, 16, 2.6, 2, P.woodD, -13, 0, -30.7);
  B(g, 16.3, 0.25, 2.3, P.wood, -13, 2.6, -30.7);
  [-18, -17.2, -16.4].forEach((x, i) => {
    const r = cyl(g, 0.3, 0.3, 2, i % 2 ? '#EFE2C0' : '#E3D2A8', x, 2.85, -30.7, 10);
    r.rotation.x = PI / 2;
    r.position.y = 3.15;
  });
  cyl(g, 0.7, 0.8, 0.35, P.brass, -8, 2.85, -30.7);
  cyl(g, 0.6, 0.6, 0.08, '#F5F1E8', -8, 3.2, -30.7, 14, false);

  barrel(g, -28, -30.4, 3.2);
  barrel(g, 2, -30.4, 3.2);
  [-28, 2].forEach((x) => lantern(g, x, 3.25, -30.4));
  ropeRails(g, [[-30, -13, 4, -13, [[15, 20]]]]);

  const cl = new THREE.PointLight('#FFD3A0', 30, 26, 2);
  cl.position.set(-13, 9, -21);
  g.add(cl);
  out.lamps.push({ light: cl, base: 30 });
}

function galley(g, out) {
  floor(g, 4, 26, -32.5, -13, floorTex('#D9C7A6', '#B9875E', 12), 8, 0.01);
  B(g, 22, 9.5, 0.5, P.rail, 15, 0, -32.6);
  B(g, 22.4, 0.4, 0.9, P.railTop, 15, 9.5, -32.6);

  // Iron stove with its chimney: the coffee spot faces it.
  B(g, 3.4, 3.6, 3.4, P.iron, 12, 0.3, -30.3);
  [-1, 1].forEach((a) => [-1, 1].forEach((b) => B(g, 0.4, 0.4, 0.4, P.iron, 12 + a * 1.4, 0, -30.3 + b * 1.4)));
  B(g, 3.8, 0.3, 3.8, '#4A4643', 12, 3.9, -30.3);
  B(g, 1.5, 1.1, 0.1, GLOW('#FF8A3C', 1.4), 12, 1.1, -28.55, false);
  cyl(g, 0.45, 0.45, 9, P.iron, 11, 4.2, -31.4, 12);
  cyl(g, 0.75, 0.55, 0.5, P.iron, 11, 13.2, -31.4, 12);
  cyl(g, 0.5, 0.62, 1.2, P.copper, 12.7, 4.2, -29.7);
  B(g, 0.5, 0.18, 0.18, P.copper, 13.35, 5, -29.7, false);
  cyl(g, 0.65, 0.7, 0.9, '#5A5450', 12, 4.2, -31);
  out.smokeAt = [11, 13.8, -31.4];

  // Counter with jars and mugs, pots on the wall, shelves above.
  const kc = G(g, 18.6, -30.5);
  B(kc, 7.8, 4.2, 4, P.wood, 0, 0, 0);
  B(kc, 8.2, 0.45, 4.4, P.woodL, 0, 4.2, 0.1);
  for (let i = 0; i < 3; i++) B(kc, 0.12, 3.6, 0.1, P.woodD, -2.6 + i * 2.6, 0.3, 2.02, false);
  ['#F5F1E8', '#C9563F', '#4F7CAC', '#E0B04A'].forEach((c, i) => {
    B(kc, 0.6, 0.7, 0.6, c, 1 + (i % 2) * 0.9, 4.65, 0.4 + Math.floor(i / 2) * 0.9);
  });
  B(kc, 2.2, 0.7, 1.4, '#8C6B4A', -1.8, 4.65, 0.6);
  [['#E8833A', -2.3], ['#C9563F', -1.7], ['#8DB04A', -1.2]].forEach(([c, fx]) => B(kc, 0.55, 0.55, 0.55, c, fx, 5.3, 0.6));
  [15.5, 17.5, 19.5, 21.5].forEach((x, i) => {
    B(g, 0.12, 0.8, 0.12, P.iron, x, 6.6, -32.2, false);
    cyl(g, 0.55 - i * 0.04, 0.6 - i * 0.04, 0.8, P.copper, x, 5.8, -32);
  });
  [7.6, 9].forEach((y) => B(g, 12, 0.3, 1.4, P.woodD, 18, y - 0.3, -31.9));
  [[13.5, 7.6], [14.6, 7.6], [16.5, 7.6], [19.8, 7.6], [22, 7.6], [14, 9], [18, 9], [21, 9]].forEach(([x, y], i) => {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), mat('#DDEFF5', { transparent: true, opacity: 0.5 }));
    j.position.set(x, y + 0.55, -31.8);
    g.add(j);
    B(g, 0.6, 0.55, 0.6, ['#C9A15A', '#7A4B2E', '#E8E2D6', '#C9563F'][i % 4], x, y, -31.8, false);
  });

  // Pantry (the old fridge spot) and the water cask (the old cooler).
  const pc = G(g, 6.8, -30.3);
  B(pc, 4.8, 9, 4.2, P.woodD, 0, 0, 0);
  [-1.15, 1.15].forEach((x) => {
    B(pc, 2.1, 3.6, 0.12, P.wood, x, 4.9, 2.11, false);
    B(pc, 2.1, 3.6, 0.12, P.wood, x, 0.6, 2.11, false);
  });
  [1.6, 5.9].forEach((y) => [-0.25, 0.25].forEach((x) => B(pc, 0.18, 0.9, 0.12, P.brass, x, y + 0.6, 2.2, false)));

  const wc = G(g, 24.3, -30.2);
  B(wc, 3, 2.2, 3, P.woodD, 0, 0, 0);
  const cask = cyl(wc, 1.45, 1.45, 3.4, P.wood, 0, 0, 0, 16);
  cask.rotation.x = PI / 2;
  cask.position.set(0, 3.7, 0);
  [-1.1, 1.1].forEach((z) => {
    const h = cyl(wc, 1.5, 1.5, 0.22, P.iron, 0, 0, 0, 16, false);
    h.rotation.x = PI / 2;
    h.position.set(0, 3.7, z);
  });
  B(wc, 0.3, 0.6, 0.5, P.brass, 0, 2.6, 1.75, false);
  cyl(wc, 0.3, 0.26, 0.5, '#9C9A94', 0.9, 2.2, 1.2);

  // Mess table on a barrel, two barrel stools, sacks of flour.
  barrel(g, 9, -17, 3.2, 1.2);
  cyl(g, 2.3, 2.3, 0.35, P.woodL, 9, 3.2, -17, 20);
  B(g, 1.6, 0.1, 2, P.paper, 8.2, 3.55, -16.7, false);
  cyl(g, 0.6, 0.45, 0.5, '#D9C7A6', 10, 3.55, -17.6);
  [-3, 3].forEach((sx) => barrel(g, 9 + sx, -17, 2.2, 0.85));
  [[21.6, -15], [23.6, -15.4]].forEach(([x, z]) => {
    B(g, 1.9, 2.2, 1.9, '#D8C8A0', x, 0, z);
    B(g, 1.1, 0.5, 1.1, '#C8B78E', x, 2.2, z);
    B(g, 1.2, 0.18, 1.2, '#7A5434', x, 2.15, z, false);
  });

  const gl = new THREE.PointLight('#FFB06A', 32, 22, 2);
  gl.position.set(14, 7, -24);
  g.add(gl);
  out.lamps.push({ light: gl, base: 32 });
}

function crewRest(g, out) {
  coil(g, 33, -21.5, 3, 2);
  coil(g, 33, -21.5, 1.6, 1);
  [26.7, 33, 39.3].forEach((x) => {
    B(g, 0.6, 6.4, 0.6, P.woodD, x, 0, -29.8);
    B(g, 0.9, 0.3, 0.9, P.brass, x, 6.4, -29.8, false);
  });
  // Two hammocks slung between the posts, sagging in the middle.
  for (const [x0, x1, pillow] of [[26.7, 33, '#E8E2D6'], [33, 39.3, '#9FB8C8']]) {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const u0 = i / n;
      const u1 = (i + 1) / n;
      const y = (u) => 2.3 + 1.6 * Math.pow(2 * u - 1, 2);
      const xa = x0 + 0.5 + (x1 - x0 - 1) * u0;
      const xb = x0 + 0.5 + (x1 - x0 - 1) * u1;
      const seg = B(g, Math.hypot(xb - xa, y(u1) - y(u0)) + 0.1, 0.18, 2.4, P.canvas, (xa + xb) / 2, (y(u0) + y(u1)) / 2 - 0.09, -29.8);
      seg.rotation.z = Math.atan2(y(u1) - y(u0), xb - xa);
    }
    B(g, 1.3, 0.5, 1.6, pillow, x0 + 1.4, 3.1, -29.8);
    B(g, 2.2, 0.15, 2.5, '#7A2E2A', (x0 + x1) / 2 + 0.6, 2.42, -29.8, false);
  }
  lantern(g, 33, 4.6, -29.3);

  // Provisions where the vending machine stood.
  crate(g, 38.4, -17, 2.8);
  crate(g, 38.4, -17, 2, 2.8, 0.3);
  barrel(g, 38.2, -13.8 - 6.4, 2.6);
  [['#C9463D', -0.4, -0.3], ['#8DB04A', 0.4, 0.1], ['#C9463D', 0, 0.5], ['#E8B84B', -0.3, 0.45]].forEach(([c, dx, dz]) =>
    B(g, 0.55, 0.55, 0.55, c, 38.2 + dx, 2.68, -20.2 + dz, false),
  );

  const ll = new THREE.PointLight('#FFB868', 60, 30, 2);
  ll.position.set(32, 7, -26);
  g.add(ll);
  out.lamps.push({ light: ll, base: 60 });
}

// ---------------------------------------------------------------------------
// Crew stations: what each desk becomes, by the role whose desk it is.
// ---------------------------------------------------------------------------
function seaTable(g) {
  B(g, 9.5, 0.5, 4, P.woodL, 0, 2.3, 0);
  [[-4.2, -1.5], [4.2, -1.5], [-4.2, 1.5], [4.2, 1.5]].forEach(([x, z]) => B(g, 0.55, 2.3, 0.55, P.woodD, x, 0, z));
  B(g, 8.4, 0.3, 0.3, P.woodD, 0, 0.5, 1.5, false);
  // The raised lip that keeps papers on the table in a swell.
  B(g, 9.5, 0.3, 0.18, P.woodD, 0, T, 1.91, false);
  B(g, 0.18, 0.3, 4, P.woodD, -4.66, T, 0, false);
  B(g, 0.18, 0.3, 4, P.woodD, 4.66, T, 0, false);
}

function stationFor(p, d, out) {
  const g = G(p, d.x, d.z, d.ry ?? 0);
  const id = d.id;

  if (id === 'designer') {
    crate(g, -2.5, 0.2, 3.2);
    crate(g, -2.5, 0.2, 2.4, 3.2, 0.4);
    crate(g, 1.4, 1.2, 2.6, 0, -0.2);
    barrel(g, 4, -0.6, 3);
    coil(g, 1, -2.4, 1.3, 2);
    return;
  }
  if (id === 'devops') {
    // The ship's boat on its chocks.
    [-2.6, 2.6].forEach((x) => B(g, 1, 0.9, 3.2, P.woodD, x, 0, 0.5));
    const boat = G(g, 0, 0.5, 0, 0.9);
    B(boat, 7, 0.4, 2.2, '#F2EEE4', 0, 0, 0);
    [-1, 1].forEach((k) => {
      B(boat, 8.4, 1.5, 0.25, '#F2EEE4', 0, 0.2, k * 1.3);
      B(boat, 8.5, 0.25, 0.35, P.boot, 0, 1.7, k * 1.3, false);
    });
    [-1, 1].forEach((k) => B(boat, 0.25, 1.5, 2.6, '#F2EEE4', k * 4.1, 0.2, 0));
    [-2, 0, 2].forEach((x) => B(boat, 0.5, 0.2, 2.4, P.woodL, x, 1.3, 0, false));
    B(boat, 7, 0.14, 0.3, P.woodL, 0, 0.55, -0.5, false);
    B(boat, 7, 0.14, 0.3, P.woodL, 0, 0.55, 0.4, false);
    return;
  }
  if (id === 'security') {
    // Mail sacks and parcels waiting to go ashore: this is a packet ship.
    [[-3, -0.4], [-1.2, 0.8], [0.6, -0.2]].forEach(([x, z], i) => {
      const s = G(g, x, z, i * 0.4);
      B(s, 2, 2.6, 1.8, '#D8C8A0', 0, 0, 0);
      B(s, 1.2, 0.6, 1.1, '#C8B78E', 0, 2.6, 0);
      B(s, 1.3, 0.2, 1.2, P.woodD, 0, 2.55, 0, false);
      B(s, 2.04, 0.3, 1.84, i % 2 ? P.red : P.navy, 0, 1.2, 0, false);
    });
    [[3, 0.6, 0], [3, 0.6, 1.2], [4.4, -1, 0]].forEach(([x, z, y]) => {
      B(g, 1.7, 1.2, 1.3, '#B88A5A', x, y, z);
      B(g, 1.74, 0.08, 0.12, '#E8D4A8', x, y + 1.15, z, false);
      B(g, 0.12, 0.08, 1.34, '#E8D4A8', x, y + 1.15, z, false);
    });
    return;
  }

  seaTable(g);
  if (id === 'developer') {
    // Bosun's station: the open logbook, a task board and rope.
    B(g, 2.8, 0.15, 1.9, '#6B2E26', -0.6, T, -0.3);
    B(g, 2.5, 0.12, 1.6, P.paper, -0.6, T + 0.15, -0.3, false);
    B(g, 0.1, 0.13, 1.62, '#6B2E26', -0.6, T + 0.16, -0.3, false);
    const board = G(g, 3.3, 1.2, 0, T);
    B(board, 2.8, 3.2, 0.25, P.woodD, 0, 0, 0);
    B(board, 2.4, 2.8, 0.06, '#2F3D36', 0, 0.2, 0.14, false);
    [0, 1, 2, 3].forEach((i) => {
      B(board, 1.3, 0.12, 0.04, '#EDEAE0', 0.25, 2.5 - i * 0.6, 0.18, false);
      B(board, 0.3, 0.3, 0.04, i < 2 ? '#7FD08F' : '#EDEAE0', -0.75, 2.42 - i * 0.6, 0.18, false);
    });
    lantern(g, -3.8, T, 0.8);
    coil(g, 5.6, -2.4, 1.2, 3);
  } else if (id === 'reviewer') {
    // First mate's station: manifests, stamp, magnifier, and a telescope on a tripod.
    B(g, 1.9, 0.7, 1.4, P.paper, -3, T, 0.4);
    B(g, 1.92, 0.12, 1.42, P.red, -3, T + 0.35, 0.4, false);
    B(g, 1.6, 0.4, 1.2, '#EDE4CC', -0.8, T, -0.2).rotation.y = 0.2;
    cyl(g, 0.25, 0.3, 0.6, P.woodD, 1.4, T, 0.6);
    cyl(g, 0.4, 0.4, 0.15, P.brass, 1.4, T + 0.6, 0.6);
    B(g, 0.9, 0.12, 0.7, P.red, 2.3, T, 0.6, false);
    torus(g, 0.45, 0.08, P.brass, 0.6, T + 0.1, -1);
    B(g, 0.9, 0.12, 0.18, P.woodD, 1.4, T + 0.06, -1.2, false).rotation.y = -0.5;
    const tri = G(g, 5.6, -0.2);
    [0, 2.1, 4.2].forEach((a) => {
      const leg = B(tri, 0.14, 4.1, 0.14, P.woodD, Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7, false);
      leg.rotation.set(Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17);
    });
    const scope = cyl(tri, 0.24, 0.32, 3, P.brass, 0, 0, 0, 12);
    scope.rotation.x = PI / 2 - 0.25;
    scope.position.set(0, 4.2, 0.3);
  } else if (id === 'qa') {
    // Purser's station: document piles, ink and quill, a wax seal and the strongbox.
    [[-3.4, 0.9, '#F5EEDC'], [-2.2, 1.2, '#EDE4CC'], [-1.1, 0.6, '#F5EEDC']].forEach(([x, h, c]) => {
      B(g, 1, h, 1.3, c, x, T, 0.5);
      B(g, 1.04, 0.1, 0.25, P.red, x, T + h * 0.5, 0.5, false);
    });
    cyl(g, 0.32, 0.38, 0.6, '#1A1A1A', 1.4, T, 0.2);
    const quill = B(g, 0.12, 1.7, 0.32, '#F5F1E8', 1.5, T + 0.4, 0.2, false);
    quill.rotation.z = -0.4;
    cyl(g, 0.3, 0.3, 0.2, '#9C2B2B', 2.4, T, -0.6);
    B(g, 1.8, 0.08, 1.3, P.paper, 0.3, T, -0.8, false);
    lantern(g, 3.8, T, 0.9);
    const sb = G(g, 5.3, 0.8);
    B(sb, 2.4, 1.6, 1.8, '#5E3D24', 0, 0, 0);
    B(sb, 2.5, 0.5, 1.9, '#4E321D', 0, 1.6, 0);
    [-0.8, 0.8].forEach((x) => B(sb, 0.18, 2.15, 1.95, P.iron, x, 0, 0, false));
    B(sb, 0.5, 0.55, 0.1, P.brass, 0, 1.2, 0.95, false);
  } else if (id === 'researcher') {
    // Navigator's station: a sea chart, dividers, compass and globe.
    B(g, 6.4, 0.06, 3.3, '#EFE2C0', -0.4, T, 0);
    B(g, 5.8, 0.03, 2.7, '#8FC1D6', -0.4, T + 0.06, 0, false);
    B(g, 1.4, 0.05, 0.9, '#5E9A4E', -2.2, T + 0.08, 0.5, false);
    B(g, 1.1, 0.05, 0.7, '#E8D2A0', 1.4, T + 0.08, -0.6, false);
    [0, 1, 2, 3].forEach((i) => B(g, 0.45, 0.04, 0.12, P.red, -1.3 + i * 0.75, T + 0.1, 0.25 - i * 0.24, false));
    [-0.3, 0.3].forEach((a) => {
      const dv = B(g, 0.1, 0.06, 1.8, P.brass, 0.4, T + 0.12, -0.2, false);
      dv.rotation.y = a;
    });
    cyl(g, 0.55, 0.6, 0.25, P.brass, 2.4, T, 1);
    cyl(g, 0.45, 0.45, 0.06, '#F5F1E8', 2.4, T + 0.25, 1, 14, false);
    cyl(g, 0.5, 0.7, 0.4, P.woodD, 3.9, T, 0.6);
    const gb = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 12), mat('#3F7FAE'));
    gb.position.set(3.9, T + 1.4, 0.6);
    gb.castShadow = true;
    g.add(gb);
    torus(g, 1.02, 0.07, P.brass, 3.9, T + 1.4, 0.6, 0, 0.5);
    barrel(g, -5.6, 1.4, 2, 0.8);
    [[-5.8, 1.2], [-5.4, 1.7], [-5.5, 1]].forEach(([x, z], i) => cyl(g, 0.22, 0.22, 2.6, i % 2 ? '#EFE2C0' : '#E3D2A8', x, 1.4, z, 8));
  } else if (id === 'writer') {
    // Radio room: the wireless set with glowing valves, the morse key and its antenna.
    B(g, 3.6, 2.2, 1.7, P.woodD, -1.2, T, 0.9);
    B(g, 3.3, 1.7, 0.08, '#2A2622', -1.2, T + 0.25, 0.04, false);
    [-2.3, -1.2, -0.1].forEach((x) => cyl(g, 0.3, 0.3, 0.12, '#D8C8A0', x, T + 1.3, 0.0, 12, false).rotation.x = PI / 2);
    [-2.2, -1.5, -0.8, -0.1].forEach((x) => cyl(g, 0.2, 0.2, 0.7, GLOW('#FFB347', 1.3), x, T + 2.2, 1.1, 10, false));
    const key = G(g, 1.2, -0.8, 0, T);
    B(key, 1.4, 0.2, 0.8, P.woodD, 0, 0, 0);
    B(key, 1.1, 0.12, 0.18, P.brass, 0, 0.35, 0, false).rotation.z = -0.08;
    cyl(key, 0.2, 0.2, 0.18, '#1A1A1A', 0.5, 0.42, 0, 10, false);
    B(g, 0.6, 0.04, 2.2, P.paper, 2.4, T, 0.2, false).rotation.y = 0.3;
    cyl(g, 0.11, 0.14, 7.5, P.iron, 4.2, T, 1.5, 8);
    const tip = GLOW('#FF4D4D', 1.6).clone();
    const lamp = B(g, 0.45, 0.45, 0.45, tip, 4.2, T + 7.5, 1.5, false);
    out.blinkers.push({ material: tip, base: 1.6, speed: 1.4, phase: 0, mesh: lamp });
  } else if (id === 'analyst') {
    // Signal station: the flag locker, a signal lamp and bunting overhead.
    const lk = G(g, 2.6, 0.8, 0, T);
    B(lk, 3.4, 2.4, 1.9, P.woodD, 0, 0, 0);
    const flagC = ['#C9463D', '#F2C230', '#2F5D9A', '#F5F1E8', '#3FAE6A', '#E0531F'];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        B(lk, 0.9, 0.8, 0.12, '#2A1D14', -1.05 + c * 1.05, 0.25 + r * 1.05, 0.92, false);
        cyl(lk, 0.32, 0.32, 0.2, flagC[r * 3 + c], -1.05 + c * 1.05, 0.65 + r * 1.05, 0.96, 10, false).rotation.x = PI / 2;
      }
    }
    const sl = G(g, -2.4, 0.2, -0.3, T);
    B(sl, 0.6, 0.7, 0.6, P.iron, 0, 0, 0);
    const body = cyl(sl, 0.55, 0.55, 1.5, '#2F3135', 0, 0, 0, 14);
    body.rotation.x = PI / 2;
    body.position.set(0, 1.25, 0);
    const lampMat = GLOW('#FFF1C4', 1.2).clone();
    const lens = cyl(sl, 0.48, 0.48, 0.1, lampMat, 0, 0, 0, 14, false);
    lens.rotation.x = PI / 2;
    lens.position.set(0, 1.25, 0.78);
    out.blinkers.push({ material: lampMat, base: 1.4, morse: true, phase: 1.3 });
    // Bunting: a line of signal pennants between two poles behind the table.
    [-5.6, 5.6].forEach((x) => cyl(g, 0.12, 0.14, 6, P.woodD, x, 0, 1.9, 8));
    const tri = new THREE.Shape([new THREE.Vector2(-0.45, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, -0.9)]);
    const triGeo = new THREE.ShapeGeometry(tri);
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      const x = -5.2 + 10.4 * u;
      const y = 5.9 - Math.sin(u * PI) * 0.9;
      const m = new THREE.Mesh(triGeo, mat(flagC[i % flagC.length], { side: THREE.DoubleSide }));
      m.position.set(x, y, 1.9);
      g.add(m);
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 13 }, (_, i) => new THREE.Vector3(-5.6 + (11.2 * i) / 12, 5.95 - Math.sin((i / 12) * PI) * 0.9, 1.9)),
    );
    g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#4E3B2A' })));
  }
}

// ---------------------------------------------------------------------------
// The whole ship
// ---------------------------------------------------------------------------
export function buildShip(root, map, { small = false, world = root } = {}) {
  const out = { layout: map.layout, lamps: [], blinkers: [], anchors: [], screen: null, slideMats: null };
  const plan = map.plan;

  buildHull(root);
  const sea = buildSea(world, small);

  // Rooms along the back wall.
  const ZONES = { manager: captainCabin, conference: briefingDeck, kitchen: galley, lounge: crewRest };
  for (const id of map.rooms.order) ZONES[id](G(root, map.rooms.shift[id], 0), out);
  // Between the back rooms: the cabin has its own walls; anything else gets a rope rail.
  const cabin0 = ROOMS.manager.x0 + map.rooms.shift.manager;
  const cabinEdges = [cabin0, cabin0 + ROOMS.manager.w];
  const dividers = map.rooms.glassAt.filter((x) => !cabinEdges.some((e) => Math.abs(e - x) < 0.5));
  ropeRails(root, dividers.map((x) => [x, -13, x, -32.5]));

  // Crew stations: tarp mats, roped off where the glass walls stood, and their tables.
  const mats = ['#3F5E73', '#7A2E2A', '#5E7458', '#9C7A3C', '#4A5B7A'];
  (plan.rugs ?? []).forEach(([x, z], i) => {
    B(root, 11.4, 0.05, 9.2, mats[i % mats.length], x, 0.02, z, false);
    B(root, 10.4, 0.06, 8.2, '#D9C9A6', x, 0.03, z, false);
    B(root, 9.6, 0.07, 7.4, mats[i % mats.length], x, 0.04, z, false);
  });
  ropeRails(root, [...(plan.glass ?? []), ...(plan.partitions ?? [])]);
  for (const d of Object.values(map.DESKS)) stationFor(root, d, out);

  // The old copier: a mail-sorting cabinet full of pigeonholes.
  const [cpx, cpz] = plan.copier;
  const cp = G(root, cpx, cpz, PI);
  B(cp, 6.4, 5.2, 3.6, P.woodD, 0, 0, 0);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      B(cp, 1.05, 1.15, 0.12, '#2A1D14', -2.4 + c * 1.2, 1.2 + r * 1.3, 1.79, false);
      if ((r + c) % 3 !== 1) B(cp, 0.8, 0.5 + ((r * c) % 3) * 0.15, 0.3, (r + c) % 4 ? P.paper : '#E8D4A8', -2.4 + c * 1.2, 1.3 + r * 1.3, 1.7, false);
    }
  }
  B(cp, 6.8, 0.4, 3.9, P.wood, 0, 5.2, 0);
  B(cp, 2.2, 0.5, 1.6, '#D8C8A0', -1.6, 5.6, 0);
  if (plan.boxes) {
    crate(root, 21.6, 11.6, 2.8);
    crate(root, 21.6, 11.6, 2.1, 2.8, 0.35);
    barrel(root, 21.6, 15.2, 2.8);
  }

  // The chart rack where the bookshelf stood: rolled charts in pigeonholes.
  const rack = G(root, 38.8, 9, -PI / 2);
  B(rack, 8, 6.4, 2.4, P.woodD, 0, 0, 0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      B(rack, 1.15, 1.3, 0.1, '#2A1D14', -3.2 + c * 1.28, 0.4 + r * 1.45, 1.21, false);
      if ((r * 7 + c) % 5 !== 2) {
        const roll = cyl(rack, 0.36, 0.36, 2.3, (r + c) % 2 ? '#EFE2C0' : '#E3D2A8', -3.2 + c * 1.28, 0, 0.2, 10, false);
        roll.rotation.x = PI / 2;
        roll.position.y = 1.05 + r * 1.45;
      }
    }
  }
  B(rack, 8.3, 0.35, 2.6, P.wood, 0, 6.4, 0);

  // A cargo hatch, barrels and coiled rope along the near rail, lifebuoys on it.
  const hatch = G(root, 30.5, 16.4);
  B(hatch, 7, 0.6, 5, P.woodD, 0, 0, 0);
  for (let i = 0; i < 6; i++) B(hatch, 0.25, 0.1, 4.4, '#3A2A1C', -2.75 + i * 1.1, 0.6, 0, false);
  for (let i = 0; i < 4; i++) B(hatch, 6.4, 0.1, 0.25, '#3A2A1C', 0, 0.62, -1.65 + i * 1.1, false);
  barrel(root, -44.5, 22.6, 3);
  barrel(root, -41.8, 23.4, 2.6);
  crate(root, 32.5, 21.6, 2.6, 0, 0.2);
  coil(root, 12.5, 22.2, 1.7, 3);
  coil(root, -15, 22.2, 1.5, 2);
  [-38, -4, 24].forEach((x) => {
    const buoy = G(root, x, ZC + HB + 0.1, 0, 1.6);
    torus(buoy, 0.95, 0.3, '#F5F1E8', 0, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      const band = B(buoy, 0.5, 0.66, 0.66, P.red, Math.cos(a) * 0.95, Math.sin(a) * 0.95 - 0.33, 0, false);
      band.rotation.z = a;
    }
  });

  // Helm on the quarterdeck: the wheel, the binnacle, the ensign and stern lanterns.
  const helm = G(root, 64, -2.2, PI / 2, sheer(64));
  B(helm, 1.2, 3.2, 1, P.woodD, 0, 0, -0.5);
  const wheel = new THREE.Group();
  wheel.position.set(0, 4.2, 0.1);
  helm.add(wheel);
  torus(wheel, 1.6, 0.17, P.woodL, 0, 0, 0, 0);
  cyl(wheel, 0.34, 0.34, 0.5, P.brass, 0, -0.25, 0, 12).rotation.x = PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const spoke = B(wheel, 0.14, 2.3, 0.14, P.woodL, Math.cos(a) * 1.15, Math.sin(a) * 1.15 - 1.15, 0, false);
    spoke.rotation.z = a - PI / 2;
    spoke.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
  }
  out.wheel = wheel;
  cyl(root, 0.6, 0.75, 3, P.woodD, 60.5, sheer(60.5), -2.2);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 10, 0, PI * 2, 0, PI / 2), mat(P.brass, { metalness: 0.4, roughness: 0.4 }));
  dome.position.set(60.5, sheer(60.5) + 3, -2.2);
  root.add(dome);
  const staff = G(root, STERN - 2, ZC, 0, sheer(STERN - 2) + 2.6);
  cyl(staff, 0.13, 0.16, 11, P.woodD, 0, 0, 0, 8);
  const ensignPole = G(staff, 0, 0, PI, 9.4);
  const ensign = flag(ensignPole, 4.8, 3, ensignMaterial());
  [1, -1].forEach((s) => lantern(root, STERN - 2.6, sheer(STERN - 2.6) + 2.5, ZC + s * (halfWidth(STERN - 2.6) - 1.6), 1.3));
  const sl = new THREE.PointLight('#FFC27A', 34, 26, 2);
  sl.position.set(62, sheer(62) + 7, ZC);
  root.add(sl);
  out.lamps.push({ light: sl, base: 34 });

  // Forecastle: capstan, ship's bell, anchors and the bowsprit.
  const cap = G(root, -64, ZC, 0, sheer(-64));
  cyl(cap, 1.3, 1.6, 2.4, P.woodD, 0, 0, 0, 12);
  cyl(cap, 1.45, 1.45, 0.4, P.brass, 0, 2.4, 0, 12);
  [0, 1, 2, 3].forEach((i) => {
    const bar = B(cap, 6, 0.3, 0.3, P.woodL, 0, 1.9, 0, false);
    bar.rotation.y = (i * PI) / 4;
  });
  const bell = G(root, -60, 9.5, 0, sheer(-60));
  [-1.4, 1.4].forEach((x) => B(bell, 0.4, 5, 0.4, P.woodD, x, 0, 0));
  B(bell, 3.4, 0.4, 0.5, P.woodD, 0, 5, 0);
  cyl(bell, 0.45, 0.95, 1.3, mat(P.brass, { metalness: 0.5, roughness: 0.35 }), 0, 3.5, 0, 16);
  lantern(root, -74, sheer(-74) + 2.6, ZC, 1.2);
  const bl = new THREE.PointLight('#FFC27A', 30, 24, 2);
  bl.position.set(-66, sheer(-66) + 6, ZC);
  root.add(bl);
  out.lamps.push({ light: bl, base: 30 });

  for (const side of [-1, 1]) {
    const x = -62;
    const an = G(root, x, ZC + side * (skinAt(x, -4) + 0.5), side > 0 ? 0 : PI, -3.6);
    out.anchors.push(an);
    B(an, 0.5, 3.6, 0.4, P.iron, 0, 0, 0);
    B(an, 2.6, 0.4, 0.4, P.iron, 0, 2.9, 0);
    torus(an, 0.4, 0.1, P.iron, 0, 3.9, 0, 0);
    [-1, 1].forEach((k) => {
      const arm = B(an, 1.6, 0.4, 0.4, P.iron, k * 0.6, 0.2, 0);
      arm.rotation.z = k * 0.55;
      B(an, 0.5, 0.5, 0.42, P.iron, k * 1.2, 0.6, 0);
    });
  }
  const bowspritBase = [TIP + 8, sheer(TIP + 8) + 1.5, ZC];
  const bowsprit = cyl(root, 0.3, 0.5, 18, P.woodD, 0, 0, 0, 10);
  bowsprit.rotation.z = PI / 2 - 0.28;
  bowsprit.position.set(bowspritBase[0] - Math.cos(0.28) * 9, bowspritBase[1] + Math.sin(0.28) * 9, ZC);
  const bowTip = [bowspritBase[0] - Math.cos(0.28) * 17.5, bowspritBase[1] + Math.sin(0.28) * 17.5, ZC];

  // Three masts, square-rigged, with the crow's nest on the main.
  const masts = [
    mast(root, -42.5, -0.7, { height: 31, lower: [17.5, 17, 7], upper: [26.5, 13, 6], brace: -0.6, pennant: '#FFFFFF' }),
    mast(root, -16.5, -0.7, { height: 35, lower: [19, 21, 8], upper: [29.5, 16, 7.2], brace: -0.6, nest: true, pennant: INDONESIA_RED }),
    mast(root, 9.5, -0.7, { height: 30, lower: [17, 16, 6.5], upper: [25.5, 12, 5.6], brace: -0.6, pennant: INDONESIA_RED }),
  ];
  const jibGeo = new THREE.BufferGeometry();
  const jibTop = [masts[0].top[0] - 0.6, masts[0].top[1] - 2, ZC];
  jibGeo.setAttribute('position', new THREE.Float32BufferAttribute([...jibTop, ...bowTip, bowTip[0] + 16, sheer(bowTip[0] + 16) + 3, ZC], 3));
  jibGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 0, 0, 1, 0], 2));
  jibGeo.computeVertexNormals();
  const jib = new THREE.Mesh(jibGeo, sailMat);
  jib.castShadow = true;
  root.add(jib);
  rigging(root, masts, bowTip);

  const animated = [...masts.flatMap((m) => [...m.sails, ...m.flags]), ensign];

  // Smoke from the galley chimney.
  const smoke = [];
  if (out.smokeAt) {
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.7, 0),
        new THREE.MeshStandardMaterial({ color: SEA_THEMES.night.smoke, transparent: true, opacity: 0.5, depthWrite: false, flatShading: true }),
      );
      m.userData.keepColor = true;
      root.add(m);
      smoke.push({ m, phase: i / 6 });
    }
  }

  const gullGroup = new THREE.Group();
  world.add(gullGroup);
  const gulls = [0, 1, 2].map((i) => ({ ...gull(gullGroup), r: 34 + i * 11, h: 40 + i * 4, speed: 0.22 - i * 0.04, phase: i * 2.1, dir: i === 1 ? -1 : 1 }));

  // The voyage: home and destination islands, passing buoys, the wake.
  const voyage = buildVoyage(world, { gangwayX: GANGWAY_X, hullBackZ: ZC - HB, sternX: STERN, zc: ZC, waterY: WATER_Y });
  out.dockSpots = voyage.dockSpots;
  out.setVoyage = voyage.set;

  // Sky, horizon, far mountains, clouds, and the spray and foam that show speed.
  const scenery = buildScenery(world, { zc: ZC, waterY: WATER_Y, bowX: TIP, sternX: STERN, halfBeam: HB, waveAt, small });

  let lampScale = 1;

  // Returns the sky background and fog for the scene.
  out.setSea = (themeId) => {
    const s = SEA_THEMES[themeId] ?? SEA_THEMES.night;
    sea.waterMat.color.set(s.water);
    sea.foamMat.color.set(s.foam);
    smoke.forEach(({ m }) => m.material.color.set(s.smoke));
    gullGroup.visible = s.gulls;
    lampScale = s.lamps;
    out.lamps.forEach((l) => { l.light.intensity = l.base * lampScale; });
    voyage.setTheme(themeId === 'evening' || themeId === 'night', s.lamps);
    return scenery.setTheme(themeId, s.water);
  };

  // `reduced`: hold everything still and jump the voyage straight to each phase's end.
  // Returns how fast the ship is going, so the caller can rock it on the swell.
  out.update = (clockT, reduced = false) => {
    const t = reduced ? 0 : clockT;
    const v = voyage.update(clockT);
    updateSea(sea, t, v.travel);
    scenery.update(clockT, v.travel, reduced ? 0 : v.speed, reduced);
    jib.visible = v.sails > 0.3;
    for (const an of out.anchors) an.position.y = -4 - v.anchor * 12.5;
    for (const a of animated) {
      const pos = a.geo.attributes.position.array;
      const b = a.base;
      if (a.kind === 'sail') {
        // Furled sails roll up under their yard; set sails fill with wind.
        a.mesh.scale.y = 0.1 + 0.9 * v.sails;
        for (let i = 0; i < pos.length; i += 3) {
          const u = (b[i + 2] + a.w / 2) / a.w;
          const vv = -b[i + 1] / a.h;
          const gust = 1 + Math.sin(t * 1.6 + a.phase + u * 2.4) * 0.08;
          pos[i] = -a.bulge * v.sails * Math.sin(u * PI) * (0.45 + 0.55 * vv) * gust;
        }
      } else {
        for (let i = 0; i < pos.length; i += 3) {
          const u = b[i] / a.w;
          pos[i + 2] = Math.sin(u * 5 - t * 6 + a.phase) * 0.45 * u;
        }
      }
      a.geo.attributes.position.needsUpdate = true;
      a.geo.computeVertexNormals();
    }
    if (out.wheel) out.wheel.rotation.z = Math.sin(t * 0.35) * 0.45;
    for (const s of smoke) {
      const k = (t * 0.22 + s.phase) % 1;
      const [x, y, z] = out.smokeAt;
      s.m.position.set(x - k * 3.2, y + k * 8, z + Math.sin(k * 6 + s.phase * 9) * 0.6);
      s.m.scale.setScalar(0.6 + k * 2.2);
      s.m.material.opacity = (1 - k) * 0.45 * Math.min(1, k * 6);
    }
    for (const gl of gulls) {
      const a = t * gl.speed * gl.dir + gl.phase;
      gl.g.position.set(-14 + Math.cos(a) * gl.r, gl.h + Math.sin(t * 0.7 + gl.phase) * 2, ZC + Math.sin(a) * gl.r * 0.7);
      gl.g.rotation.y = Math.atan2(-Math.sin(a) * gl.dir, Math.cos(a) * 0.7 * gl.dir);
      const flap = Math.sin(t * 7 + gl.phase) * 0.5;
      gl.wings[0].rotation.z = -flap;
      gl.wings[1].rotation.z = flap;
    }
    for (const bk of out.blinkers) {
      if (bk.morse) {
        // · · — · — : a short signal repeating every few seconds
        const pattern = [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0];
        const on = pattern[Math.floor((t * 5 + bk.phase) % pattern.length)];
        bk.material.emissiveIntensity = on ? bk.base * 1.6 : 0.15;
      } else {
        bk.material.emissiveIntensity = bk.base * (0.25 + 0.75 * Math.max(0, Math.sin(t * bk.speed * PI)));
      }
    }
    for (const l of out.lamps) l.light.intensity = l.base * lampScale * (1 + Math.sin(t * 7.3 + l.base) * 0.04);
    return { speed: v.speed, travel: v.travel };
  };

  return out;
}
