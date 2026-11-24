import * as THREE from 'three';
import { softBox } from './agents.js';

// The voyage around the ship: the home island the crew boards from, the destination
// island it docks at, things passing by at sea and the wake. The ship never moves in
// the scene (the agents walk on it in world space); the world slides past instead.
//
// Phases, set by the Overseas page:
//   docked    moored at the home island, sails furled, gangway down
//   departing gangway up, anchor up, sails out, pulling away   (DEPART_S)
//   atSea     cruising slowly while the user picks a scholarship
//   crossing  full sail toward the chosen destination
//   arriving  the destination comes alongside, sails furl     (ARRIVE_S)
//   arrived   moored at the destination
// The page waits the same durations before showing what comes next.

export const DEPART_S = 4.5;
export const ARRIVE_S = 4;
export const VOYAGE_PHASES = ['docked', 'departing', 'atSea', 'crossing', 'arriving', 'arrived'];

const PI = Math.PI;
const SPEED = { docked: 0, departing: 14, atSea: 7, crossing: 18, arriving: 0, arrived: 0 };
const APPROACH = 340; // how far ahead the destination appears when arriving
const ISLAND_CENTER = [8, -88]; // where each island is designed, relative to the pier's foot
// Islands are built at design size, then scaled up so the harbour dwarfs the ship and
// moved back so their shore starts where the (longer) pier ends.
const ISLAND_SCALE = 2;
const ISLAND_AT = [8, -169];
const PIER_LENGTH = 41;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);

// Every island material fades together, so each island keeps its own list.
function palette() {
  const mats = [];
  const glows = [];
  const m = (color, o = {}) => {
    const mt = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, transparent: true, ...o });
    mats.push(mt);
    return mt;
  };
  const glow = (color, intensity = 0.9) => {
    const mt = m(color, { emissive: color, emissiveIntensity: intensity });
    glows.push({ mt, base: intensity });
    return mt;
  };
  return { mats, glows, m, glow };
}

function box(p, w, h, d, material, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(softBox(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  p.add(mesh);
  return mesh;
}

function cylinder(p, rt, rb, h, material, x, y, z, seg = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  p.add(mesh);
  return mesh;
}

function sphere(p, r, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  p.add(mesh);
  return mesh;
}

// Rough up the top of a low-poly mound so it reads as land, not a disc.
function jitter(geo, amount, seed) {
  const a = geo.attributes.position.array;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i + 1] > 0) {
      a[i] += rnd() * amount;
      a[i + 1] += rnd() * amount * 0.5;
      a[i + 2] += rnd() * amount;
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function signTexture(text) {
  // Drawn at double resolution so the name stays crisp on the big board.
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 320;
  const x = cv.getContext('2d');
  x.fillStyle = '#8A5A34';
  x.fillRect(0, 0, 1024, 320);
  x.fillStyle = '#6B4226';
  for (let i = 0; i < 4; i++) x.fillRect(0, i * 80 + 76, 1024, 6);
  x.strokeStyle = '#3E2716';
  x.lineWidth = 24;
  x.strokeRect(12, 12, 1000, 296);
  x.fillStyle = '#FFF3D6';
  x.strokeStyle = '#3E2716';
  x.lineWidth = 10;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  let size = 150;
  x.font = `900 ${size}px Nunito, "Segoe UI", sans-serif`;
  while (x.measureText(text).width > 920 && size > 50) {
    size -= 6;
    x.font = `900 ${size}px Nunito, "Segoe UI", sans-serif`;
  }
  x.strokeText(text, 512, 168);
  x.fillText(text, 512, 168);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Island pieces
// ---------------------------------------------------------------------------
function palm(g, pal, x, z, h, lean, y = 0.1) {
  const trunk = pal.m('#8A6A44');
  const leaf = pal.m('#3F9A4A');
  const t = new THREE.Group();
  t.position.set(x, y, z);
  t.rotation.z = lean;
  g.add(t);
  const seg = 5;
  for (let i = 0; i < seg; i++) box(t, 0.9 - i * 0.08, h / seg + 0.1, 0.9 - i * 0.08, trunk, i * 0.18, (i * h) / seg, 0);
  const crown = new THREE.Group();
  crown.position.set(seg * 0.18, h, 0);
  t.add(crown);
  for (let k = 0; k < 6; k++) {
    const arm = new THREE.Group();
    arm.rotation.y = (k / 6) * PI * 2;
    crown.add(arm);
    const l = box(arm, 4.6, 0.22, 1.2, leaf, 2.2, -0.2, 0, false);
    l.rotation.z = -0.38;
  }
  box(crown, 0.6, 0.6, 0.6, pal.m('#6B4A2A'), 0.4, -0.7, 0.3, false);
  box(crown, 0.6, 0.6, 0.6, pal.m('#6B4A2A'), -0.3, -0.75, -0.2, false);
}

function roundTree(g, pal, x, z, s = 1, y = 0.1) {
  box(g, 0.7 * s, 2.6 * s, 0.7 * s, pal.m('#6B4A2A'), x, y, z);
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3 * s, 0), pal.m(s > 1 ? '#4E8E45' : '#5FA04E'));
  top.position.set(x, y + 3.8 * s, z);
  top.castShadow = true;
  g.add(top);
}

function house(g, pal, x, z, w, d, h, wall, roof, ry = 0, y = 0.1) {
  const hg = new THREE.Group();
  hg.position.set(x, y, z);
  hg.rotation.y = ry;
  g.add(hg);
  box(hg, w, h, d, pal.m(wall), 0, 0, 0);
  const span = Math.max(w, d);
  const r = new THREE.Mesh(new THREE.ConeGeometry(span * 0.78, h * 0.75, 4), pal.m(roof));
  r.rotation.y = PI / 4;
  r.scale.set(w / span, 1, d / span);
  r.position.y = h + h * 0.37;
  r.castShadow = true;
  hg.add(r);
  box(hg, 1.1, 1.8, 0.12, pal.m('#4A3424'), 0, 0, d / 2 + 0.02, false);
  const win = pal.glow('#FFD59A', 0.5);
  [-1, 1].forEach((k) => box(hg, 0.9, 0.9, 0.12, win, k * (w * 0.3), h * 0.45, d / 2 + 0.03, false));
}

function lighthouse(g, pal, x, z) {
  const lh = new THREE.Group();
  lh.position.set(x, 0.4, z);
  g.add(lh);
  for (let i = 0; i < 4; i++) cylinder(lh, 2.3 - i * 0.2, 2.5 - i * 0.2, 4, pal.m(i % 2 ? '#C9463D' : '#F4F1EA'), 0, i * 4, 0, 12);
  cylinder(lh, 2.6, 2.6, 0.5, pal.m('#33312F'), 0, 16, 0, 12);
  const lamp = pal.glow('#FFE7A3', 1.2);
  cylinder(lh, 1.5, 1.5, 2.2, lamp, 0, 16.5, 0, 10);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2, 1.8, 10), pal.m('#C9463D'));
  cap.position.y = 19.6;
  lh.add(cap);
  // The beam: shown on dark themes, sweeping round.
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 17.6;
  lh.add(beamPivot);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#FFE9A8', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 26, 16, 1, true), beamMat);
  beam.rotation.z = PI / 2;
  beam.position.x = 13;
  beamPivot.add(beam);
  return { beamPivot, beamMat };
}

function campusHall(g, pal, x, z) {
  const hall = new THREE.Group();
  hall.position.set(x, 0.4, z);
  g.add(hall);
  const stone = pal.m('#EFE6D2');
  box(hall, 18, 1, 11, pal.m('#CFC3A8'), 0, 0, 0);
  box(hall, 16, 7, 8, stone, 0, 1, -0.6);
  for (let i = 0; i < 6; i++) cylinder(hall, 0.45, 0.5, 6.2, stone, -6.5 + i * 2.6, 1, 4.2, 10);
  box(hall, 16.8, 0.8, 2, stone, 0, 7.2, 4);
  const tri = new THREE.Shape([new THREE.Vector2(-8.6, 0), new THREE.Vector2(8.6, 0), new THREE.Vector2(0, 3.2)]);
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 1.6, bevelEnabled: false }), stone);
  ped.position.set(0, 8, 3.2);
  ped.castShadow = true;
  hall.add(ped);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.6, 14, 8, 0, PI * 2, 0, PI / 2), pal.m('#6E9BB5'));
  dome.position.set(0, 8, -1.5);
  dome.castShadow = true;
  hall.add(dome);
  cylinder(hall, 0.12, 0.12, 3, pal.m('#33312F'), 0, 11.4, -1.5, 6);
  box(hall, 1.6, 1, 0.08, pal.m('#E0531F'), 0.85, 13.4, -1.5, false);
  const win = pal.glow('#FFD59A', 0.5);
  for (let i = 0; i < 5; i++) box(hall, 1, 2.2, 0.12, win, -5.2 + i * 2.6, 3, 3.45, false);
}

function clockTower(g, pal, x, z) {
  const tw = new THREE.Group();
  tw.position.set(x, 0.4, z);
  g.add(tw);
  box(tw, 3.4, 15, 3.4, pal.m('#B9A588'), 0, 0, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4, 4), pal.m('#4F6A7A'));
  roof.rotation.y = PI / 4;
  roof.position.y = 17;
  tw.add(roof);
  const face = cylinder(tw, 1.1, 1.1, 0.2, pal.glow('#FFF6DC', 0.4), 0, 0, 0, 14);
  face.rotation.x = PI / 2;
  face.position.set(0, 12.5, 1.75);
}

function pier(g, pal, label, { hullBackZ, waterY, groundY, length = PIER_LENGTH }) {
  const wood = pal.m('#9A6B42');
  const dark = pal.m('#5E3D24');
  const z0 = hullBackZ - 0.8;
  const zc = z0 - length / 2;
  box(g, 5.6, 0.5, length, wood, 0, -0.5, zc);
  for (let i = 0; i < length / 1.4; i++) box(g, 5.62, 0.06, 0.12, dark, 0, -0.02, z0 - 0.7 - i * 1.4, false);
  // Tall piles down to the water, and steps from the pier's end down to the shore.
  const drop = -groundY; // from the pier down to the island's ground
  for (let z = z0 - 0.6; z > z0 - length; z -= 4.2) [-2.6, 2.6].forEach((x) => cylinder(g, 0.42, 0.42, 3 - waterY, dark, x, waterY - 3, z, 8));
  const steps = Math.ceil((drop + 0.4) / 1.05);
  for (let k = 0; k < steps; k++) {
    const y = -0.4 - (k + 1) * ((drop + 0.4) / steps);
    box(g, 4, 0.4, 1.4, wood, 0, y, z0 - length - 0.7 - k * 1.3);
  }
  [-2.1, 2.1].forEach((x) => {
    const rail = box(g, 0.3, 0.5, Math.hypot(steps * 1.3, drop) + 1, dark, x, 0, z0 - length - (steps * 1.3) / 2);
    rail.rotation.x = -Math.atan2(drop, steps * 1.3);
    rail.position.y = -drop / 2;
  });
  [-2.4, 2.4].forEach((x) => [z0 - 3, z0 - length + 4].forEach((z) => cylinder(g, 0.35, 0.45, 1, pal.m('#33312F'), x, 0, z, 8)));
  box(g, 2, 1.6, 2, pal.m('#B08850'), -1.6, 0, z0 - length + 6);
  cylinder(g, 0.8, 0.8, 1.8, pal.m('#8A5A34'), 1.8, 0, z0 - length + 7.2, 10);

  // Gangway: the plank onto the ship's deck, raised when it sails.
  const plank = new THREE.Group();
  plank.position.set(0, 0, z0 + 0.4);
  g.add(plank);
  box(plank, 3, 0.3, 2.8, wood, 0, -0.18, 1.4);
  [-1.35, 1.35].forEach((x) => box(plank, 0.15, 1.4, 2.8, dark, x, 0, 1.4, false));

  // Name board at the island end of the pier.
  const signMat = pal.m('#FFFFFF', { map: signTexture(label), flatShading: false, roughness: 0.9 });
  const sign = new THREE.Group();
  // Standing on the shore past the ship's stern, tall and turned toward the camera, so
  // the tall hull never hides it.
  sign.position.set(40, 0, z0 - length - 4);
  sign.rotation.y = -0.45;
  sign.scale.setScalar(1.35);
  g.add(sign);
  [-7.4, 7.4].forEach((x) => box(sign, 0.8, 15 + drop, 0.8, dark, x, -drop, 0)); // down to the shore
  const board = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.7), signMat);
  board.position.set(0, 12, 0.3);
  sign.add(board);
  box(sign, 15.6, 5.2, 0.4, dark, 0, 9.4, 0.02);
  return { plank, signMat };
}

// ---------------------------------------------------------------------------
// Landmarks: the destination island shows where the chosen scholarship goes.
// Keyed by ISO country code; anything else gets the campus clock tower.
// ---------------------------------------------------------------------------
function cone(p, r, h, seg, material, x, y, z) {
  const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), material);
  c.position.set(x, y + h / 2, z);
  c.castShadow = true;
  p.add(c);
  return c;
}

const LANDMARKS = {
  // Big Ben and a slice of Parliament.
  GB(g, pal, x, z) {
    const stone = pal.m('#C9B07A');
    box(g, 4.4, 24, 4.4, stone, x, 0.4, z);
    box(g, 5.2, 3.4, 5.2, stone, x, 18.5, z);
    const face = pal.glow('#FFF6DC', 0.4);
    [[0, 2.65, 0], [0, -2.65, PI], [2.65, 0, PI / 2], [-2.65, 0, -PI / 2]].forEach(([dx, dz, ry]) => {
      const f = cylinder(g, 1.5, 1.5, 0.2, face, x + dx, 0, z + dz, 16);
      f.rotation.set(PI / 2, 0, ry);
      f.position.y = 20.2;
    });
    const spire = cone(g, 3.6, 8, 4, pal.m('#3E4A52'), x, 24.4, z);
    spire.rotation.y = PI / 4;
    box(g, 22, 7, 6, stone, x - 14, 0.4, z + 1);
    for (let i = 0; i < 6; i++) cone(g, 0.6, 3, 4, pal.m('#3E4A52'), x - 23.5 + i * 3.8, 7.4, z + 1);
  },
  // Mount Fuji with a red torii gate in front.
  JP(g, pal, x, z) {
    cone(g, 24, 28, 9, pal.m('#6C7FA0'), x + 2, -1, z - 10);
    cone(g, 9.2, 10.4, 9, pal.m('#F4F6FA'), x + 2, 16.6, z - 10);
    const red = pal.m('#C9302C');
    [-4, 4].forEach((dx) => cylinder(g, 0.55, 0.6, 9, red, x - 6 + dx, 0.4, z + 6, 10));
    box(g, 11.5, 0.9, 1.3, pal.m('#1E1E22'), x - 6, 9.4, z + 6);
    box(g, 10, 0.7, 1, red, x - 6, 8, z + 6);
    box(g, 9.4, 0.6, 0.8, red, x - 6, 6.6, z + 6);
  },
  // The Statue of Liberty on her pedestal.
  US(g, pal, x, z) {
    box(g, 8, 2, 8, pal.m('#B9A98A'), x, 0.4, z);
    box(g, 5.6, 7, 5.6, pal.m('#C8B998'), x, 2.4, z);
    const copper = pal.m('#6FA58E');
    cone(g, 2.8, 10, 10, copper, x, 9.4, z);
    sphere(g, 1.3, copper, x, 20.4, z);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI - PI / 2;
      const spike = cone(g, 0.22, 1.2, 4, copper, x + Math.sin(a) * 1.3, 21, z + Math.cos(a) * 1.3 * 0.4 + 0.4);
      spike.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
    }
    const arm = cylinder(g, 0.45, 0.5, 6, copper, x + 1.6, 16.5, z, 8);
    arm.rotation.z = -0.25;
    cone(g, 0.7, 1.6, 8, pal.glow('#FFC24A', 1.4), x + 2.4, 22.8, z);
    box(g, 1.4, 2.2, 0.5, copper, x - 2.1, 15.5, z + 0.8);
  },
  // The Sydney Opera House shells on their podium.
  AU(g, pal, x, z) {
    box(g, 22, 2.2, 13, pal.m('#D9C8AA'), x, 0.4, z);
    const shell = pal.m('#F6F4EE');
    [[-7, 9, 1], [-2, 11, 1], [3.5, 9.5, 1], [8, 7, 1]].forEach(([dx, h, s]) => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(h * 0.55 * s, 14, 8, 0, PI, 0, PI / 2), shell);
      sh.scale.set(0.7, 1.9, 1);
      sh.rotation.y = -PI / 2;
      sh.position.set(x + dx, 2.6, z);
      sh.castShadow = true;
      g.add(sh);
    });
  },
  // The Brandenburg Gate.
  DE(g, pal, x, z) {
    const stone = pal.m('#E2D6BA');
    box(g, 18, 1, 5, stone, x, 0.4, z);
    for (let i = 0; i < 6; i++) cylinder(g, 0.6, 0.65, 9, stone, x - 7.5 + i * 3, 1.4, z, 10);
    box(g, 18.5, 2, 5.4, stone, x, 10.4, z);
    box(g, 9, 2.2, 4, stone, x, 12.4, z);
    box(g, 3, 2.4, 1.6, pal.m('#4E7A62'), x, 14.6, z);
  },
  // A palace hall with a sweeping tiled roof.
  KR(g, pal, x, z) {
    box(g, 18, 1.6, 11, pal.m('#BDB3A3'), x, 0.4, z);
    for (let i = 0; i < 6; i++) cylinder(g, 0.45, 0.45, 5, pal.m('#B5302C'), x - 6.5 + i * 2.6, 2, z + 3.6, 8);
    box(g, 14, 5, 7, pal.m('#E8DCC8'), x, 2, z);
    const roof = cone(g, 12, 4.6, 4, pal.m('#2F5E5A'), x, 7, z);
    roof.rotation.y = PI / 4;
    roof.scale.set(1.35, 1, 0.85);
  },
  // A domed mosque with four minarets.
  TR(g, pal, x, z) {
    const stone = pal.m('#E6DED0');
    box(g, 13, 6, 13, stone, x, 0.4, z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 10, 0, PI * 2, 0, PI / 2), pal.m('#7F9AAE'));
    dome.position.set(x, 6.4, z);
    dome.castShadow = true;
    g.add(dome);
    [[-8, -8], [8, -8], [-8, 8], [8, 8]].forEach(([dx, dz]) => {
      cylinder(g, 0.7, 0.8, 20, stone, x + dx, 0.4, z + dz, 10);
      cone(g, 0.9, 3, 10, pal.m('#7F9AAE'), x + dx, 20.4, z + dz);
    });
  },
  // Monas, the National Monument, with its golden flame.
  ID(g, pal, x, z) {
    box(g, 12, 3, 12, pal.m('#F2EEE4'), x, 0.4, z);
    const shaft = cylinder(g, 1.2, 2.2, 26, pal.m('#F4F1EA'), x, 3.4, z, 4);
    shaft.rotation.y = PI / 4;
    box(g, 4, 1.2, 4, pal.m('#F4F1EA'), x, 29.4, z);
    cone(g, 1.4, 4.2, 8, pal.glow('#F2C230', 1), x, 30.6, z);
  },
};

// One island with its pier. Its group origin is the foot of the pier, so placing the
// group at the gangway lines the pier up with the opening in the ship's rail.
function buildIsland(kind, label, opts, code = null) {
  const pal = palette();
  const g = new THREE.Group();
  // The island was designed with the water 5.4 below the deck; it sits at the water
  // line however tall the ship is, while the pier stays at deck height.
  const L = new THREE.Group();
  L.scale.setScalar(ISLAND_SCALE);
  L.position.set(
    ISLAND_AT[0] - ISLAND_SCALE * ISLAND_CENTER[0],
    opts.waterY + 5.4 * ISLAND_SCALE,
    ISLAND_AT[1] - ISLAND_SCALE * ISLAND_CENTER[1],
  );
  g.add(L);
  const [cx, cz] = ISLAND_CENTER;
  const tropical = kind === 'home';

  const sand = new THREE.Mesh(jitter(new THREE.CylinderGeometry(78, 86, 5, 22, 1), 3.4, tropical ? 11 : 29), pal.m('#E8D2A0'));
  sand.scale.set(1.45, 1, 0.72);
  sand.position.set(cx, -5.6, cz);
  sand.receiveShadow = true;
  L.add(sand);
  const land = new THREE.Mesh(jitter(new THREE.CylinderGeometry(66, 72, 4, 22, 1), 0.9, tropical ? 5 : 17), pal.m(tropical ? '#6FAE5A' : '#86A86A'));
  land.scale.set(1.45, 1, 0.7);
  land.position.set(cx, -1.6, cz);
  land.receiveShadow = true;
  L.add(land);
  const hill = new THREE.Mesh(jitter(new THREE.ConeGeometry(17, 13, 8), 2.5, tropical ? 3 : 7), pal.m(tropical ? '#5C9A4C' : '#7A9A60'));
  hill.position.set(cx + 22, 6.5, cz - 12);
  hill.castShadow = true;
  L.add(hill);

  // Hills ringing the town, and a path from the pier to it.
  [[-40, -26, 22, 18], [44, -28, 26, 22], [-8, -36, 30, 26], [70, -6, 16, 12], [-66, -8, 15, 11]].forEach(([x, z, r, h], i) => {
    const hl = new THREE.Mesh(jitter(new THREE.ConeGeometry(r, h, 8), 3, 50 + i * 7 + (tropical ? 0 : 3)), pal.m(i % 2 ? (tropical ? '#4F8E43' : '#6E9058') : (tropical ? '#5C9A4C' : '#7A9A60')));
    hl.position.set(cx + x, 0.4 + h / 2 - 1, cz + z);
    hl.castShadow = true;
    L.add(hl);
  });
  box(L, 4, 0.12, 24, pal.m('#D8C49A'), 4, 0.42, cz + 34.5, false);

  // The wider island: palms or round trees, and a few cottages, scattered round the town.
  let seed = tropical ? 3 : 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.45 + rnd() * 0.33; // well inside the shore
    const x = cx + Math.cos(a) * r * 90;
    const z = cz + Math.sin(a) * r * 42;
    if (Math.abs(x - 4) < 34 && z > cz + 18) continue; // keep the pier landing and path clear
    if (i % 6 === 0) house(L, pal, x, z, 5, 4.5, 3.8, tropical ? '#F2D7A8' : '#E6DCCB', tropical ? '#B5483B' : '#5A6E86', rnd() * Math.PI);
    else if (tropical) palm(L, pal, x, z, 7 + rnd() * 3, (rnd() - 0.5) * 0.4);
    else roundTree(L, pal, x, z, 0.8 + rnd() * 0.5);
  }

  const parts = { pal, group: g };
  if (tropical) {
    house(L, pal, cx - 14, cz + 14, 6, 5, 4.2, '#F4EDE0', '#C9563F', 0.1);
    house(L, pal, cx - 4, cz + 16, 5, 5, 3.8, '#F2D7A8', '#B5483B', -0.2);
    house(L, pal, cx + 7, cz + 13, 7, 5, 4.6, '#EAE4D6', '#C9563F', 0.15);
    house(L, pal, cx - 22, cz + 4, 5, 4.5, 3.6, '#F4EDE0', '#A84A36', 0.4);
    house(L, pal, cx + 18, cz + 6, 5.5, 5, 4, '#F2D7A8', '#C9563F', -0.3);
    // Harbour warehouse by the pier.
    house(L, pal, -10, cz + 23, 9, 6, 4.4, '#C9B48A', '#6B4A30', 0);
    [[-30, 10, 9, 0.12], [-26, 18, 7.5, -0.18], [24, 18, 8.5, 0.2], [34, 6, 9.5, -0.1], [-38, -2, 8, 0.15], [12, 22, 7, -0.2], [-18, 22, 8, 0.1]].forEach(
      ([x, z, h, lean]) => palm(L, pal, cx + x, cz + z, h, lean),
    );
    parts.light = lighthouse(L, pal, cx - 44, cz + 8);
  } else {
    // The campus everyone sails for, plus the destination's own landmark.
    campusHall(L, pal, cx + 2, cz + 6);
    const landmark = LANDMARKS[code];
    if (landmark) {
      landmark(L, pal, cx + 27, cz - 4);
      if (code === 'JP') hill.visible = false;
    } else {
      clockTower(L, pal, cx - 16, cz + 4);
      house(L, pal, cx + 30, cz + 4, 5, 5, 4.8, '#EDE6DA', '#4F6A7A', 0.3);
    }
    house(L, pal, cx - 26, cz + 14, 5.5, 5, 4.4, '#EDE6DA', '#4F6A7A', 0.1);
    house(L, pal, cx + 20, cz + 15, 6, 5, 4.2, '#E6DCCB', '#5A6E86', -0.2);
    house(L, pal, -10, cz + 23, 8, 6, 4.2, '#D8CBB2', '#5A6E86', 0);
    [[-34, 8, 1.1], [-30, 18, 0.9], [-6, 18, 0.9], [14, 20, 1], [36, 14, 1.1], [26, -4, 1.2], [-40, -4, 1]].forEach(([x, z, s]) =>
      roundTree(L, pal, cx + x, cz + z, s),
    );
  }
  Object.assign(parts, pier(g, pal, label, opts));
  parts.setOpacity = (v) => {
    for (const mt of pal.mats) mt.opacity = v;
    g.visible = v > 0.01;
  };
  return parts;
}

// Buoys and rocky islets that slide past while the ship is under way.
function buildPassing(root) {
  const items = [];
  const red = new THREE.MeshStandardMaterial({ color: '#C9463D', roughness: 0.6 });
  const green = new THREE.MeshStandardMaterial({ color: '#3FAE6A', roughness: 0.6 });
  const rock = new THREE.MeshStandardMaterial({ color: '#8A8F96', roughness: 0.9, flatShading: true });
  const moss = new THREE.MeshStandardMaterial({ color: '#5E9A4E', roughness: 0.9, flatShading: true });
  const lightMats = [];
  [[-120, 36, red], [-10, 40, green], [90, 34, red]].forEach(([x, z, m]) => {
    const g = new THREE.Group();
    cylinder(g, 0.9, 1.3, 2.2, m, 0, -6, 0, 10);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2, 10), m);
    cone.position.y = -2.8;
    g.add(cone);
    const lm = new THREE.MeshStandardMaterial({ color: '#FFF1C4', emissive: '#FFE08A', emissiveIntensity: 1 });
    lightMats.push(lm);
    const bulb = new THREE.Mesh(softBox(0.5, 0.5, 0.5), lm);
    bulb.position.y = -1.6;
    g.add(bulb);
    root.add(g);
    items.push({ g, x0: x, z, bob: Math.random() * 6 });
  });
  [[-60, -62, 1], [60, -78, 1.4]].forEach(([x, z, s]) => {
    const g = new THREE.Group();
    const r = new THREE.Mesh(jitter(new THREE.ConeGeometry(7 * s, 7 * s, 7), 1.6, 41), rock);
    r.position.y = -4;
    r.castShadow = true;
    g.add(r);
    const top = new THREE.Mesh(jitter(new THREE.ConeGeometry(3.6 * s, 2.6 * s, 7), 0.8, 43), moss);
    top.position.y = -4 + 4.2 * s;
    g.add(top);
    root.add(g);
    items.push({ g, x0: x, z, bob: 0, still: true });
  });
  return { items, lightMats };
}

// The wake: two pale stripes fanning out behind the stern, stronger with speed.
function buildWake(root, sternX, zc, y) {
  const N = 24;
  const len = 110;
  const strips = [-1, 1].map((side) => {
    const pos = [];
    const col = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = sternX - 4 + u * len;
      const inner = zc + side * (14 + u * 22);
      const outer = zc + side * (17 + u * 34);
      pos.push(x, y, inner, x, y, outer);
      col.push(1, 1, 1, 0, 1, 1, 1, 0);
    }
    const idx = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    root.add(mesh);
    return { geo, N };
  });
  return strips;
}

// ---------------------------------------------------------------------------
// The controller
// ---------------------------------------------------------------------------
export function buildVoyage(root, { gangwayX, hullBackZ, sternX, zc, waterY }) {
  const group = new THREE.Group();
  root.add(group);
  // The land's top was 0.4 above the design water line (5.4 below the deck).
  const opts = { hullBackZ, waterY, groundY: waterY + 5.8 * ISLAND_SCALE };
  const home = buildIsland('home', 'INDONESIA', opts);
  group.add(home.group);
  let dest = buildIsland('dest', 'DESTINATION', opts);
  group.add(dest.group);
  dest.setOpacity(0);
  let destLabel = 'DESTINATION';

  const passingRoot = new THREE.Group();
  passingRoot.position.y = waterY + 5.4; // buoys and islets were made for that water line
  group.add(passingRoot);
  const passing = buildPassing(passingRoot);
  const wake = buildWake(group, sternX, zc, waterY + 0.5);

  const state = {
    phase: 'docked',
    since: 0,
    travel: 0,
    speed: 0,
    lastT: null,
    reduced: false,
    sails: 0,
    anchor: 1,
    dark: false,
    pendingSince: true,
  };

  // Where the crew waits on the home pier before boarding.
  const dockSpots = Array.from({ length: 7 }, (_, i) => [gangwayX + (i % 2 ? 1.4 : -1.4), hullBackZ - 4.5 - Math.floor(i / 2) * 2.6 - (i % 2) * 1.1]);

  let destCode = null;
  let lastTheme = [true, 1];

  // A new destination rebuilds the island: its landmark and the name on the pier sign.
  function setDestination(label, code) {
    const text = String(label || '').trim().toUpperCase().slice(0, 28) || 'DESTINATION';
    const cc = typeof code === 'string' ? code.toUpperCase() : null;
    if (text === destLabel && cc === destCode) return;
    destLabel = text;
    destCode = cc;
    const opacity = dest.group.visible ? dest.pal.mats[0]?.opacity ?? 0 : 0;
    group.remove(dest.group);
    dest.group.traverse((o) => o.geometry?.dispose?.());
    dest.pal.mats.forEach((mt) => {
      mt.map?.dispose();
      mt.dispose();
    });
    dest = buildIsland('dest', text, opts, cc);
    group.add(dest.group);
    dest.setOpacity(opacity);
    setTheme(...lastTheme);
  }

  function set(phase, { reduced = false, destination, code } = {}) {
    if (destination) setDestination(destination, code);
    state.reduced = reduced;
    if (!VOYAGE_PHASES.includes(phase) || phase === state.phase) return;
    state.phase = phase;
    state.pendingSince = true; // stamped with the scene clock on the next frame
    if (phase === 'docked') {
      state.travel = 0;
      state.speed = 0;
    }
  }

  function setTheme(dark, lamps) {
    lastTheme = [dark, lamps];
    state.dark = dark;
    for (const isl of [home, dest]) for (const { mt, base } of isl.pal.glows) mt.emissiveIntensity = base * (dark ? 1.4 : 0.2) * Math.max(0.6, lamps);
    if (home.light) home.light.beamPivot.visible = dark;
    for (const lm of passing.lightMats) lm.emissiveIntensity = dark ? 1.6 : 0.4;
  }

  // Returns what the ship should look like this frame.
  function update(t) {
    if (state.pendingSince || state.lastT === null) {
      state.since = t;
      state.pendingSince = false;
    }
    const dt = state.lastT === null ? 0 : Math.min(0.1, Math.max(0, t - state.lastT));
    state.lastT = t;
    const snap = state.reduced;
    const p = snap ? 1e3 : t - state.since;
    const ph = state.phase;

    let sails = 0;
    let anchor = 1;
    let plank = 1;
    let destP = 0;
    if (ph === 'departing') {
      plank = 1 - clamp01(p / 0.7);
      anchor = 1 - smooth((p - 0.2) / 1.2);
      sails = smooth((p - 0.4) / 1.6);
    } else if (ph === 'atSea' || ph === 'crossing') {
      sails = 1;
      anchor = 0;
      plank = 0;
    } else if (ph === 'arriving') {
      destP = easeOut(p / ARRIVE_S);
      sails = 1 - smooth((p - ARRIVE_S * 0.45) / (ARRIVE_S * 0.5));
      anchor = smooth((p - ARRIVE_S * 0.8) / 0.8);
      plank = clamp01((p - ARRIVE_S + 0.6) / 0.6);
    } else if (ph === 'arrived') {
      destP = 1;
    }

    // Speed eases toward the phase's cruising speed; the world slides by it.
    let target = SPEED[ph] ?? 0;
    if (ph === 'departing' && p < 1) target = 0;
    if (ph === 'arriving') target = 12 * (1 - destP);
    state.speed = snap ? target : state.speed + (target - state.speed) * (1 - Math.exp(-dt * 1.6));
    if (!snap) state.travel += state.speed * dt;
    else if (ph !== 'docked') state.travel = Math.max(state.travel, 400);

    // Home island: alongside while docked, then left behind.
    const homeX = gangwayX + state.travel;
    home.group.position.x = homeX;
    // Destination: comes in from ahead while arriving.
    const showDest = ph === 'arriving' || ph === 'arrived';
    // However short the crossing was, home is out of sight before the destination shows.
    const homeFade = 1 - smooth((state.travel - 150) / 150);
    const homeOpacity = showDest ? homeFade * (1 - clamp01(p / 0.8)) : homeFade;
    home.setOpacity(homeOpacity);
    home.plank.scale.z = Math.max(0.001, ph === 'docked' ? 1 : plank);
    dest.group.position.x = gangwayX - APPROACH * (1 - destP);
    dest.setOpacity(showDest ? clamp01(destP * 2.5) : 0);
    dest.plank.scale.z = Math.max(0.001, ph === 'arrived' ? 1 : ph === 'arriving' ? plank : 0);

    // Buoys and islets wrap round so there is always something passing.
    for (const it of passing.items) {
      const span = 420;
      const x = ((((it.x0 + state.travel + 210) % span) + span) % span) - 210;
      it.g.position.set(x, it.still ? 0 : Math.sin(t * 1.4 + it.bob) * 0.3, it.z);
      // Islets pass on the far side, so only once the islands are out of the way.
      if (it.still) it.g.visible = homeOpacity < 0.05 && !showDest;
    }

    // Wake strength follows speed; a ripple runs along it.
    const strength = clamp01(state.speed / 12);
    for (const w of wake) {
      const col = w.geo.attributes.color.array;
      for (let i = 0; i <= w.N; i++) {
        const u = i / w.N;
        const ripple = 0.65 + 0.35 * Math.sin(u * 18 - state.travel * 0.25);
        const a = strength * 0.85 * (1 - u * 0.85) * ripple;
        col[i * 8 + 3] = a;
        col[i * 8 + 7] = a * 0.4;
      }
      w.geo.attributes.color.needsUpdate = true;
    }

    if (home.light) home.light.beamPivot.rotation.y = t * 0.6;

    return { travel: state.travel, speed: state.speed, sails, anchor };
  }

  return { set, setTheme, update, dockSpots };
}
