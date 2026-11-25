import * as THREE from 'three';

// The galleon's hull, lofted through cross-sections from the bow to the stern: a long
// upswept bow, a round belly that bulges out below the rail, and a raised stern. The
// stretch every desk, spot and route sits on (DECK) stays flat at y = 0.

const PI = Math.PI;

export const HULL = Object.freeze({
  zc: -4.5, // centre line
  hb: 30.5, // half the beam at the rail
  tip: -112, // stem head
  stern: 74, // transom
  bowStart: -48, // where the sides start to narrow toward the bow
  sternStart: 46, // and toward the transom
  deck: [-51, 44], // the flat main deck
});

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Half the hull's width at the rail.
export function halfWidth(x) {
  const { hb, tip, stern, bowStart, sternStart } = HULL;
  if (x < bowStart) {
    const u = clamp01((bowStart - x) / (bowStart - tip));
    return hb * Math.pow(Math.max(0, 1 - Math.pow(u, 1.8)), 0.75);
  }
  if (x > sternStart) return hb * (1 - 0.3 * Math.pow(clamp01((x - sternStart) / (stern - sternStart)), 1.4));
  return hb;
}

// Height of the rail (the sheer): flat over the main deck, sweeping up fore and aft.
export function sheer(x) {
  const [d0, d1] = HULL.deck;
  if (x < d0) return 4.5 * ease(d0, d0 - 8, x) + (x < d0 - 8 ? 15 * Math.pow((d0 - 8 - x) / (d0 - 8 - HULL.tip), 1.8) : 0);
  if (x > d1) return 7.5 * ease(d1, d1 + 8, x) + (x > d1 + 8 ? 3.5 * Math.pow((x - d1 - 8) / (HULL.stern - d1 - 8), 2) : 0);
  return 0;
}

// The keel line: deepest amidships, curving up into an overhanging bow.
export function keel(x) {
  const deep = -25;
  if (x < -30) return deep + 22 * Math.pow(clamp01((-30 - x) / (-30 - HULL.tip)), 1.7);
  if (x > 50) return deep + 9 * Math.pow(clamp01((x - 50) / (HULL.stern - 50)), 2);
  return deep;
}

// A point of a cross-section: theta 0 at the rail, PI/2 on the keel. Round bilge, and
// a belly that bulges a little past the rail.
function sectionAt(x, theta) {
  const T = sheer(x);
  const D = T - keel(x);
  const w = halfWidth(x) * Math.pow(Math.cos(theta), 0.62) * (1 + 0.07 * Math.sin(2 * theta));
  return [T - D * Math.pow(Math.sin(theta), 0.9), w];
}

// How far out from the centre line the hull's skin is at height y (on that side).
export function skinAt(x, y) {
  const T = sheer(x);
  const D = T - keel(x);
  if (y >= T) return halfWidth(x);
  if (y <= T - D) return 0;
  const s = Math.pow((T - y) / D, 1 / 0.9);
  return sectionAt(x, Math.asin(clamp01(s)))[1];
}

// Stations along the hull: closer together at the bow, where it curves most.
function stations() {
  const xs = [];
  for (let x = HULL.tip; x < -40; x += 2) xs.push(x);
  for (let x = -40; x < 50; x += 6) xs.push(x);
  for (let x = 50; x < HULL.stern; x += 3) xs.push(x);
  xs.push(HULL.stern);
  return xs;
}

// Planking, plank seams and the teal bands by the water line, by height.
function plankTexture(palette) {
  const H = 1024;
  const cv = document.createElement('canvas');
  cv.width = 4;
  cv.height = H;
  const c = cv.getContext('2d');
  const yToPx = (y) => ((30 - y) / 60) * H; // y = +30 at the top, -30 at the bottom
  const band = (top, bottom, color) => {
    c.fillStyle = color;
    c.fillRect(0, yToPx(top), 4, yToPx(bottom) - yToPx(top));
  };
  for (let y = 30; y > -12; y -= 2.6) {
    band(y, y - 2.6, Math.round((30 - y) / 2.6) % 2 ? palette.hull2 : palette.hull);
    band(y - 2.5, y - 2.6, 'rgba(60,30,10,.55)');
  }
  band(-12, -13.1, palette.teal);
  band(-13.1, -14.2, palette.hull);
  band(-14.2, -15.5, palette.teal2);
  band(-15.5, -30, palette.hullLow);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function tubeAlong(p, points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 4, radius, 8, false), material);
  mesh.castShadow = true;
  p.add(mesh);
  return mesh;
}

// Builds the hull skin, the deck over it, the transom, and the rail and wale trims.
export function buildHullLoft(p, { palette, deckMat, mat }) {
  const { zc, stern } = HULL;
  const xs = stations();
  const NP = 36; // points across a section, rail to rail under the keel

  // The skin.
  const pos = [];
  const uv = [];
  for (const x of xs) {
    for (let j = 0; j <= NP; j++) {
      const q = -1 + (2 * j) / NP;
      const side = q < 0 ? -1 : 1;
      const [y, w] = sectionAt(x, (1 - Math.abs(q)) * (PI / 2));
      pos.push(x, y, zc + side * w);
      uv.push(x / 8, (y + 30) / 60);
    }
  }
  const idx = [];
  const row = NP + 1;
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < NP; j++) {
      const a = i * row + j;
      const b = a + row;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skin.setIndex(idx);
  skin.computeVertexNormals();
  const skinMesh = new THREE.Mesh(skin, new THREE.MeshStandardMaterial({ map: plankTexture(palette), roughness: 0.75, side: THREE.DoubleSide }));
  skinMesh.castShadow = true;
  skinMesh.receiveShadow = true;
  p.add(skinMesh);

  // The deck, following the sheer: flat amidships, ramping up onto the castles.
  const dpos = [];
  const duv = [];
  for (const x of xs) {
    const T = sheer(x);
    const w = halfWidth(x);
    for (const side of [-1, 1]) {
      dpos.push(x, T, zc + side * w);
      duv.push(x / 16, (zc + side * w) / 16);
    }
  }
  const didx = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = i * 2;
    didx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3));
  deck.setAttribute('uv', new THREE.Float32BufferAttribute(duv, 2));
  deck.setIndex(didx);
  deck.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deck, deckMat);
  deckMesh.receiveShadow = true;
  p.add(deckMesh);

  // The transom: a flat panel closing the stern.
  const ring = [];
  for (let j = 0; j <= NP; j++) {
    const q = -1 + (2 * j) / NP;
    const [y, w] = sectionAt(stern, (1 - Math.abs(q)) * (PI / 2));
    ring.push(new THREE.Vector2((q < 0 ? -1 : 1) * w, y));
  }
  const tris = THREE.ShapeUtils.triangulateShape(ring, []);
  const tpos = [];
  ring.forEach((v) => tpos.push(stern, v.y, zc + v.x));
  const transom = new THREE.BufferGeometry();
  transom.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
  transom.setIndex(tris.flat());
  transom.computeVertexNormals();
  p.add(new THREE.Mesh(transom, mat(palette.hull2, { side: THREE.DoubleSide })));

  // The capping rail along the sheer, and the dark wale that follows it lower down.
  for (const side of [-1, 1]) {
    tubeAlong(p, xs.map((x) => [x, sheer(x) + 0.15, zc + side * (halfWidth(x) + 0.12)]), 0.42, mat(palette.rub));
    const wale = xs
      .filter((x) => x > HULL.tip + 3)
      .map((x) => {
        const y = -6.8 + 0.55 * sheer(x);
        return [x, y, zc + side * (skinAt(x, y) + 0.2)];
      });
    tubeAlong(p, wale, 0.6, mat(palette.wale));
  }
}

// The water line round the hull (for the foam), as [x, z] points, one side then back.
export function waterlineOutline(waterY, grow = 0) {
  const xs = stations().filter((x) => keel(x) < waterY - 0.2);
  const front = xs.map((x) => [x, HULL.zc + skinAt(x, waterY) + grow]);
  const back = xs.map((x) => [x, HULL.zc - skinAt(x, waterY) - grow]).reverse();
  return [[xs[0] - grow * 1.5, HULL.zc], ...front, ...back];
}
