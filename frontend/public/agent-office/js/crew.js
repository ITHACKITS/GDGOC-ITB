import * as THREE from 'three';

// The seven Overseas agents as a cartoon pirate crew: round heads, capsule bodies and
// limbs, faces, hats and one trademark each. A built crew member exposes the same
// parts the office drives (root, upper, eyes, arms, legs, top, role), plus its own
// `animate` for walking, working, thinking and cheering like a person.

const PI = Math.PI;
const SKIN = { light: '#F0C8A0', tan: '#E0AC80', brown: '#C48A5C', deep: '#9A6440', dark: '#7A4E32' };
const GOLD = '#E8B84B';

const CREW = {
  // Captain: red frock coat, black tricorn with a skull, big beard, a hook.
  postmaster: {
    skin: SKIN.tan, coat: '#A12C2C', shirt: '#F2EEE4', pants: '#2B2A33', boots: '#24180F',
    hair: '#24180F', beard: '#24180F', hat: 'tricorn', longCoat: true, epaulettes: true, hook: true, work: 'point',
  },
  // First mate: navy coat, dark bandana, eye patch, telescope.
  inspector: {
    skin: SKIN.light, coat: '#24406A', shirt: '#E8E2D6', pants: '#3A3A44', boots: '#2A1D14',
    hair: '#5A3A22', hat: 'bandana', bandana: '#1F2B44', eyepatch: true, longCoat: true, hold: 'spyglass', work: 'scan',
  },
  // Bosun: striped shirt, red polka-dot bandana, beard, a peg leg.
  planner: {
    skin: SKIN.deep, shirt: '#F4F1EA', stripes: '#B5303A', pants: '#2A3F63', boots: '#2A1D14',
    hair: '#24180F', beard: '#3A2A1E', hat: 'bandana', bandana: '#C9302C', dots: true, pegLeg: true, work: 'type',
  },
  // Radio officer: green vest, ginger hair, headphones and goggles.
  telegraphist: {
    skin: SKIN.light, vest: '#3E6B3E', shirt: '#EDE6D6', pants: '#5C4A36', boots: '#3A2A1E',
    hair: '#C2642B', hat: 'headphones', goggles: true, work: 'type',
  },
  // Navigator: brown coat, wide hat with a feather, spectacles, a rolled chart.
  cartographer: {
    skin: SKIN.dark, coat: '#6B4A30', shirt: '#E8E2D6', pants: '#3A2E26', boots: '#24180F',
    hair: '#1E1A18', mustache: '#1E1A18', hat: 'feather', glasses: true, longCoat: true, hold: 'chart', work: 'scan',
  },
  // Purser: bald, gold earring, burgundy waistcoat, a ledger.
  examiner: {
    skin: SKIN.brown, vest: '#7C2F3E', shirt: '#F2EEE4', pants: '#2E2A30', boots: '#24180F',
    mustache: '#4A3424', earring: true, hold: 'ledger', work: 'type',
  },
  // Signalman: orange shirt, blue bandana, a parrot, a signal flag.
  community: {
    skin: SKIN.tan, shirt: '#E8963A', pants: '#22385C', boots: '#2A1D14',
    hair: '#24180F', hat: 'bandana', bandana: '#2F5D9A', parrot: true, hold: 'flag', work: 'type',
  },
};

// Body measurements, in the same units the office scales by AGENT_SCALE.
const LEG_H = 3; // hip height
const HEAD_Y = 4.6; // head centre, above the hips
const HEAD_R = 1.6;
const SHOULDER = [1.28, 2.55];

const mats = new Map();
const m = (c, o = {}) => {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.68, ...o }));
  return mats.get(k);
};
const geos = new Map();
const geo = (key, make) => {
  if (!geos.has(key)) geos.set(key, make());
  return geos.get(key);
};

function mesh(p, g, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, typeof mat === 'string' ? m(mat) : mat);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  p.add(o);
  return o;
}
const sphere = (p, r, c, x, y, z, seg = 16) => mesh(p, geo(`s${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75))), c, x, y, z);
const capsule = (p, r, len, c, x, y, z) => mesh(p, geo(`c${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 4, 12)), c, x, y, z);
const cyl = (p, rt, rb, h, c, x, y, z, seg = 16) => mesh(p, geo(`y${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), c, x, y, z);
const box = (p, w, h, d, c, x, y, z) => mesh(p, geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), c, x, y, z);
const ring = (p, r, tube, c, x, y, z, arc = PI * 2) => mesh(p, geo(`t${r}|${tube}|${arc}`, () => new THREE.TorusGeometry(r, tube, 8, 24, arc)), c, x, y, z);
// The top part of a sphere: caps, bandanas, hair.
const dome = (p, r, c, x, y, z, cut = 0.5) =>
  mesh(p, geo(`d${r}|${cut}`, () => new THREE.SphereGeometry(r, 18, 10, 0, PI * 2, 0, PI * cut)), c, x, y, z);

// ---------------------------------------------------------------------------
// Body parts
// ---------------------------------------------------------------------------
function buildLeg(root, side, c) {
  const g = new THREE.Group();
  g.position.set(side * 0.62, LEG_H, 0);
  root.add(g);
  const peg = c.pegLeg && side > 0;
  capsule(g, 0.5, peg ? 0.7 : 1.6, c.pants, 0, peg ? -0.75 : -1.25, 0);
  if (peg) {
    cyl(g, 0.24, 0.17, 1.9, '#8A5A34', 0, -2.05, 0, 10);
    cyl(g, 0.3, 0.3, 0.18, '#5E3D24', 0, -1.15, 0, 10);
  } else {
    const boot = mesh(g, geo('boot', () => new THREE.CapsuleGeometry(0.45, 0.7, 4, 10)), c.boots, 0, -2.62, 0.28);
    boot.rotation.x = PI / 2;
    boot.scale.set(1.1, 1, 0.8);
    cyl(g, 0.56, 0.56, 0.4, c.boots, 0, -2.05, 0, 14);
  }
  return g;
}

function buildArm(upper, side, c) {
  const g = new THREE.Group();
  g.position.set(side * SHOULDER[0], SHOULDER[1], 0);
  upper.add(g);
  const sleeve = c.coat ?? c.shirt;
  sphere(g, 0.44, sleeve, 0, 0, 0, 12);
  capsule(g, 0.38, 1.3, sleeve, 0, -0.95, 0);
  cyl(g, 0.42, 0.42, 0.28, c.coat ? GOLD : sleeve, 0, -1.65, 0, 12);
  if (c.stripes) [-0.55, -1.15].forEach((y) => cyl(g, 0.4, 0.4, 0.16, c.stripes, 0, y, 0, 12));
  if (c.hook && side < 0) {
    cyl(g, 0.22, 0.3, 0.45, '#5E3D24', 0, -1.95, 0, 10);
    const hook = ring(g, 0.32, 0.08, '#C8CCD2', 0, -2.4, 0.12, PI * 1.35);
    hook.rotation.set(0, PI / 2, PI * 0.9);
  } else {
    sphere(g, 0.42, c.skin, 0, -2.08, 0, 12);
  }
  if (c.epaulettes) {
    const ep = box(g, 0.95, 0.22, 0.9, GOLD, side * 0.08, 0.42, 0);
    ep.rotation.z = side * -0.15;
  }
  return g;
}

function buildTorso(upper, c) {
  const outer = c.coat ?? c.vest ?? c.shirt;
  cyl(upper, 0.98, 1.12, 2.9, outer, 0, 1.45, 0, 18);
  if (c.coat || c.vest) {
    // Shirt showing down the front, with buttons.
    const front = box(upper, 0.86, 2.4, 0.3, c.shirt, 0, 1.6, 0.98);
    front.rotation.x = -0.04;
    [1.1, 1.75, 2.4].forEach((y) => sphere(upper, 0.1, GOLD, 0, y, 1.14, 8));
  }
  if (c.stripes) [0.75, 1.3, 1.85, 2.4].forEach((y) => cyl(upper, 1.0 + (2.9 - y) * 0.05, 1.0 + (2.9 - y) * 0.05, 0.2, c.stripes, 0, y, 0, 18));
  cyl(upper, 1.14, 1.14, 0.36, '#3A2416', 0, 0.42, 0, 18);
  box(upper, 0.5, 0.42, 0.12, GOLD, 0, 0.42, 1.12);
  if (c.longCoat) {
    [-0.5, 0.5].forEach((x) => {
      const tail = box(upper, 0.95, 1.6, 0.18, c.coat, x, -0.55, -0.9);
      tail.rotation.x = 0.12;
    });
  }
  cyl(upper, 0.4, 0.44, 0.5, c.skin, 0, 3.05, 0, 12);
  if (c.coat) {
    // Collar
    const collar = ring(upper, 0.62, 0.16, c.coat, 0, 2.95, 0);
    collar.rotation.x = PI / 2;
  }
}

function buildFace(head, c) {
  const front = HEAD_R * 0.92;
  const eyes = new THREE.Group();
  eyes.position.set(0, 0.18, front - 0.05);
  head.add(eyes);
  [-0.45, 0.45].forEach((x) => {
    const e = sphere(eyes, 0.21, '#17181C', x, 0, 0, 12);
    e.scale.set(1, 1.3, 0.6);
    sphere(eyes, 0.07, '#FFFFFF', x + 0.07, 0.1, 0.12, 6);
  });
  [-0.46, 0.46].forEach((x) => {
    const brow = box(head, 0.48, 0.11, 0.12, c.hair ?? c.mustache ?? '#3A2A1E', x, 0.58, front - 0.02);
    brow.rotation.z = x > 0 ? -0.12 : 0.12;
  });
  sphere(head, 0.27, c.skin, 0, -0.12, front + 0.12, 12);
  const mouth = ring(head, 0.24, 0.05, '#6B2E26', 0, -0.42, front - 0.04, PI);
  mouth.rotation.z = PI;
  [-1, 1].forEach((s) => sphere(head, 0.3, c.skin, s * HEAD_R * 0.98, 0, 0, 10));

  if (c.beard) {
    const b = sphere(head, 1.02, c.beard, 0, -0.62, 0.48, 16);
    b.scale.set(1.12, 0.88, 0.78);
    sphere(head, 0.27, c.skin, 0, -0.12, front + 0.14, 12); // keep the nose in front of the beard
  }
  if (c.mustache || c.beard) {
    [-1, 1].forEach((s) => {
      const mu = capsule(head, 0.12, 0.38, c.mustache ?? c.beard, s * 0.26, -0.3, front + 0.05);
      mu.rotation.z = s * 1.2;
    });
  }
  if (c.eyepatch) {
    const patch = cyl(head, 0.3, 0.3, 0.08, '#111111', 0.45, 0.2, front + 0.06, 14);
    patch.rotation.x = PI / 2;
    const strap = ring(head, HEAD_R * 1.01, 0.05, '#111111', 0, 0.2, 0);
    strap.rotation.set(PI / 2, 0, 0.45);
  }
  if (c.glasses) {
    [-0.45, 0.45].forEach((x) => ring(head, 0.3, 0.05, GOLD, x, 0.18, front + 0.12));
    box(head, 0.32, 0.05, 0.05, GOLD, 0, 0.2, front + 0.14);
  }
  if (c.earring) ring(head, 0.16, 0.04, GOLD, HEAD_R * 0.98, -0.38, 0.05);
  return eyes;
}

function buildHat(head, c) {
  const top = HEAD_R * 0.55;
  if (c.hair && c.hat !== 'bandana') {
    const hair = dome(head, HEAD_R * 1.04, c.hair, 0, 0.05, -0.08, 0.55);
    hair.rotation.x = -0.35;
  }
  if (c.hat === 'tricorn') {
    const brim = cyl(head, 2.05, 2.05, 0.2, '#17181C', 0, top + 0.55, -0.05, 3);
    brim.rotation.y = PI;
    ring(head, 2.0, 0.07, GOLD, 0, top + 0.67, -0.05, PI * 2).rotation.x = PI / 2;
    cyl(head, 1.05, 1.25, 1.1, '#17181C', 0, top + 1.1, -0.05, 16);
    // The skull and crossbones on the front.
    sphere(head, 0.26, '#F4F1EA', 0, top + 1.15, 1.2, 10);
    [-1, 1].forEach((s) => {
      const bone = box(head, 0.7, 0.09, 0.06, '#F4F1EA', 0, top + 0.95, 1.3);
      bone.rotation.z = s * 0.6;
    });
    const plume = capsule(head, 0.16, 1.4, '#D8442E', -0.9, top + 1.7, -0.3);
    plume.rotation.z = 0.7;
    return 1.9;
  }
  if (c.hat === 'bandana') {
    const cap = dome(head, HEAD_R * 1.06, c.bandana, 0, 0.12, -0.04, 0.5);
    cap.rotation.x = -0.2;
    ring(head, HEAD_R * 1.04, 0.1, c.bandana, 0, 0.2, 0).rotation.x = PI / 2 - 0.2;
    if (c.dots) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * PI * 2;
        sphere(head, 0.11, '#F4F1EA', Math.cos(a) * 0.95, 0.95 + (i % 2) * 0.22, Math.sin(a) * 0.95 - 0.1, 6);
      }
    }
    sphere(head, 0.3, c.bandana, 0, 0.35, -HEAD_R - 0.05, 10);
    [-1, 1].forEach((s) => {
      const tail = capsule(head, 0.14, 0.7, c.bandana, s * 0.22, -0.15, -HEAD_R - 0.12);
      tail.rotation.set(0.3, 0, s * 0.35);
    });
    if (c.hair) sphere(head, 0.42, c.hair, 0, -0.35, -HEAD_R * 0.82, 10);
    return 1.4;
  }
  if (c.hat === 'feather') {
    cyl(head, 2.2, 2.2, 0.16, '#3A2A1E', 0, top + 0.5, 0, 22);
    cyl(head, 1.05, 1.2, 1.15, '#3A2A1E', 0, top + 1.1, 0, 18);
    cyl(head, 1.22, 1.22, 0.24, '#C9A14A', 0, top + 0.72, 0, 18);
    const feather = capsule(head, 0.2, 1.9, '#F4F1EA', 0.95, top + 1.6, -0.3);
    feather.rotation.set(-0.4, 0, -0.6);
    feather.scale.set(1, 1, 0.4);
    return 1.9;
  }
  if (c.hat === 'headphones') {
    const band = ring(head, HEAD_R + 0.18, 0.11, '#2E2C2B', 0, 0.1, 0, PI);
    band.rotation.z = 0;
    [-1, 1].forEach((s) => {
      const cup = cyl(head, 0.46, 0.46, 0.4, '#3A3836', s * (HEAD_R + 0.12), 0.05, 0, 14);
      cup.rotation.z = PI / 2;
      const glow = cyl(head, 0.24, 0.24, 0.06, m('#FFB347', { emissive: '#FFB347', emissiveIntensity: 1 }), s * (HEAD_R + 0.34), 0.05, 0, 12);
      glow.rotation.z = PI / 2;
    });
    if (c.goggles) {
      ring(head, HEAD_R * 1.02, 0.08, '#5E3D24', 0, 0.75, 0).rotation.x = PI / 2 - 0.25;
      [-0.42, 0.42].forEach((x) => {
        const lens = cyl(head, 0.3, 0.3, 0.22, '#C9A14A', x, 0.95, 1.05, 12);
        lens.rotation.x = PI / 2 - 0.5;
        const glass = cyl(head, 0.22, 0.22, 0.24, m('#8FD3E8', { emissive: '#8FD3E8', emissiveIntensity: 0.4 }), x, 0.95, 1.07, 12);
        glass.rotation.x = PI / 2 - 0.5;
      });
    }
    return 0.9;
  }
  return c.hair ? 0.6 : 0.3;
}

// What each crew member holds in the free (left) hand.
function buildHeld(arm, c) {
  const hand = new THREE.Group();
  hand.position.set(0, -2.1, 0.25);
  arm.add(hand);
  if (c.hold === 'spyglass') {
    const s = cyl(hand, 0.2, 0.27, 2.2, '#C9A14A', 0, 0, 0.5, 12);
    s.rotation.x = PI / 2;
    const e = cyl(hand, 0.3, 0.3, 0.4, '#5E3D24', 0, 0, 1.5, 12);
    e.rotation.x = PI / 2;
  } else if (c.hold === 'chart') {
    const r = cyl(hand, 0.3, 0.3, 2.4, '#EFE2C0', 0, 0, 0.3, 12);
    r.rotation.x = PI / 2;
    const ribbon = cyl(hand, 0.32, 0.32, 0.2, '#C9302C', 0, 0, 0.3, 12);
    ribbon.rotation.x = PI / 2;
  } else if (c.hold === 'ledger') {
    box(hand, 0.4, 1.6, 1.3, '#6B2E26', 0, -0.2, 0.3);
    box(hand, 0.44, 1.45, 1.15, '#EFE2C0', 0.02, -0.2, 0.35);
  } else if (c.hold === 'flag') {
    cyl(hand, 0.07, 0.07, 3.2, '#8A5A34', 0, 1.2, 0.2, 8);
    box(hand, 1.5, 1.5, 0.06, '#F2C230', -0.78, 2.1, 0.2);
    const tri = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.5, 0), new THREE.Vector2(0, 1.5)]);
    mesh(hand, geo('flagTri', () => new THREE.ShapeGeometry(tri)), m('#C9302C', { side: THREE.DoubleSide }), -1.53, 1.35, 0.25);
  }
}

function buildParrot(upper) {
  const p = new THREE.Group();
  p.position.set(-1.55, 3.05, -0.15);
  upper.add(p);
  const body = capsule(p, 0.3, 0.5, '#2FA84F', 0, 0.45, 0);
  body.rotation.x = -0.25;
  sphere(p, 0.3, '#D8352A', 0, 1.05, 0.12, 12);
  const beak = mesh(p, geo('beak', () => new THREE.ConeGeometry(0.12, 0.3, 8)), '#F2C230', 0, 1.0, 0.45);
  beak.rotation.x = PI / 2 + 0.4;
  [-0.14, 0.14].forEach((x) => sphere(p, 0.06, '#111111', x, 1.12, 0.36, 6));
  const tail = box(p, 0.22, 0.8, 0.1, '#2F6BD8', 0, 0.0, -0.32);
  tail.rotation.x = 0.5;
  [-1, 1].forEach((s) => {
    const wing = capsule(p, 0.12, 0.45, '#1F8A3E', s * 0.28, 0.5, -0.02);
    wing.rotation.z = s * 0.15;
  });
  return p;
}

// ---------------------------------------------------------------------------
// Building and animating a crew member
// ---------------------------------------------------------------------------
export function buildCrewMember(agentId, baseRole) {
  const c = CREW[agentId] ?? CREW.planner;
  const root = new THREE.Group();
  root.name = `crew_${agentId}`;

  const legs = [-1, 1].map((s) => buildLeg(root, s, c));
  const upper = new THREE.Group();
  upper.name = 'upper';
  upper.position.y = LEG_H;
  root.add(upper);
  buildTorso(upper, c);

  const head = new THREE.Group();
  head.position.y = HEAD_Y;
  upper.add(head);
  sphere(head, HEAD_R, c.skin, 0, 0, 0, 22);
  const eyes = buildFace(head, c);
  const hatH = buildHat(head, c);

  const arms = [-1, 1].map((s) => buildArm(upper, s, c));
  if (c.hold) buildHeld(arms[0], c);
  const parrot = c.parrot ? buildParrot(upper) : null;

  // The office reads these from the role: hitbox size, hip height, arm reach.
  const role = { ...baseRole, W: 3.4, H: 6.2, D: 2.6, legH: LEG_H, arm: { len: 2.3, h: 0.8 }, work: c.work };
  return {
    role,
    root,
    upper,
    head,
    eyes,
    eyeBase: eyes.position.clone(),
    arms,
    legs,
    parrot,
    // Where a carried prop sits in the right hand.
    hand: new THREE.Vector3(0, -2.4, 0.45),
    top: LEG_H + HEAD_Y + HEAD_R + hatH,
    phase: Math.random() * 10,
    nextBlink: 1 + Math.random() * 4,
    blinkEnd: 0,
    animate: animateCrew,
  };
}

export function animateCrew(a, t, motion) {
  const u = a.upper;
  const h = a.head;
  const [L, R] = a.arms;
  u.position.set(0, LEG_H, 0);
  u.rotation.set(0, 0, 0);
  u.scale.set(1, 1, 1);
  h.rotation.set(0, 0, 0);
  L.rotation.set(0, 0, -0.08);
  R.rotation.set(0, 0, 0.08);
  a.legs.forEach((l) => l.rotation.set(0, 0, 0));
  a.root.position.y = 0;
  a.eyes.position.copy(a.eyeBase);
  a.eyes.scale.set(1, 1, 1);
  if (motion === 'static') return;

  const p = t + a.phase;
  const breathe = () => {
    u.position.y += Math.sin(p * 2) * 0.05;
    u.scale.y = 1 + Math.sin(p * 2) * 0.012;
  };

  if (motion === 'idle') {
    breathe();
    h.rotation.y = Math.sin(p * 0.5) * 0.3;
    h.rotation.z = Math.sin(p * 0.37) * 0.05;
    L.rotation.z -= Math.sin(p * 1.3) * 0.05;
    R.rotation.z += Math.sin(p * 1.3 + 1) * 0.05;
  } else if (motion === 'work') {
    const work = a.role.work;
    if (work === 'point') {
      // Directing the crew: right arm out, pointing the way.
      R.rotation.z = 1.25 + Math.sin(p * 3) * 0.15;
      R.rotation.x = -0.35;
      L.rotation.z = -0.25;
      h.rotation.y = -0.25 + Math.sin(p * 1.5) * 0.1;
      u.position.y += Math.abs(Math.sin(p * 3)) * 0.06;
    } else if (work === 'scan') {
      // Looking out, scanning the horizon or the paperwork.
      h.rotation.y = Math.sin(p * 1.3) * 0.55;
      u.rotation.y = Math.sin(p * 1.3) * 0.15;
      L.rotation.x = -1.1;
      a.eyes.position.x = Math.sin(p * 1.3) * 0.12;
    } else {
      // Busy hands at the table.
      L.rotation.x = -1.0 + Math.sin(p * 11) * 0.14;
      R.rotation.x = -1.0 + Math.sin(p * 11 + 1.7) * 0.14;
      L.rotation.z = -0.18;
      R.rotation.z = 0.18;
      h.rotation.x = 0.28;
      u.rotation.x = 0.08;
      u.position.y += Math.abs(Math.sin(p * 5.5)) * 0.03;
    }
  } else if (motion === 'walk') {
    const w = p * 7.5;
    const s = Math.sin(w);
    a.legs[0].rotation.x = s * 0.62;
    a.legs[1].rotation.x = -s * 0.62;
    L.rotation.x = -s * 0.55;
    R.rotation.x = s * 0.55;
    u.position.y += Math.abs(Math.cos(w)) * 0.16;
    u.rotation.z = s * 0.035;
    u.rotation.y = s * 0.06;
    h.rotation.z = -s * 0.035;
  } else if (motion === 'think') {
    breathe();
    // Hand on chin, head tilted, eyes up.
    R.rotation.x = -2.25;
    R.rotation.z = -0.45;
    h.rotation.z = 0.16;
    h.rotation.x = -0.12;
    a.eyes.position.y += 0.12;
    a.eyes.position.x = Math.sin(p * 0.7) * 0.1;
  } else if (motion === 'error') {
    const q = p % 2.4;
    if (q < 0.5) h.rotation.y = Math.sin(q * 38) * 0.4;
    u.rotation.x = 0.16;
    L.rotation.z = -0.4;
    R.rotation.z = 0.4;
    a.eyes.scale.y = 0.5;
  } else if (motion === 'done') {
    const q = p % 2.6;
    if (q < 0.6) {
      // A little jump with both arms up.
      const s = Math.sin((q / 0.6) * PI);
      a.root.position.y = s * 1.3;
      L.rotation.z = -2.7 * s;
      R.rotation.z = 2.7 * s;
      a.legs[0].rotation.x = -0.4 * s;
      a.legs[1].rotation.x = 0.3 * s;
    } else {
      breathe();
      h.rotation.y = Math.sin(p * 0.8) * 0.2;
    }
  }

  if (a.parrot) {
    a.parrot.rotation.y = Math.sin(p * 0.9) * 0.4;
    a.parrot.position.y = 3.05 + Math.max(0, Math.sin(p * 2.3)) * 0.12;
  }
  if (t > a.nextBlink) {
    a.blinkEnd = t + 0.13;
    a.nextBlink = t + 2.5 + Math.random() * 3.5;
  }
  if (t < a.blinkEnd) a.eyes.scale.y = 0.1;
}
