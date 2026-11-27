import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ROLES, animateAgent, buildStatusIndicator, softBox } from './js/agents.js';
import { buildGraph, makeRoute, routeBetween, routeAt, shortestPath } from './js/nav.js';
import { officeMap } from './js/office-map.js';
import { buildShip, GANGWAY_X } from './js/ship-scene.js';
import { buildCrewMember } from './js/crew.js';
import { applyTheme } from './js/themes.js';

const AGENT_SCALE = 1.2; // the pirate crew: large enough to read at the default camera distance
const WALK_SPEED = 19.0;

const THEME_MAP = {
  morning: 'sea-morning',
  afternoon: 'sea-day',
  evening: 'sea-dusk',
  night: 'sea-night',
};

// Palette-compliant role accent colors for 3D beams, packets & rings
const AGENT_ARC_COLORS = {
  postmaster: '#E0531F',
  inspector: '#64B5D6',
  planner: '#E8B84B',
  telegraphist: '#FAD865',
  cartographer: '#7CE0FF',
  examiner: '#C87A42',
  community: '#379C95',
};

const STATUS_RING_COLORS = {
  working: '#64B5D6',
  thinking: '#E8B84B',
  done: '#379C95',
  error: '#E83E4C',
};

const OVERSEAS_AGENTS = [
  { agentId: 'postmaster', roleId: 'manager', displayName: 'Postmaster', tabLabel: 'Lead' },
  { agentId: 'inspector', roleId: 'reviewer', displayName: 'Inspector', tabLabel: 'Check' },
  { agentId: 'planner', roleId: 'developer', displayName: 'Planner', tabLabel: 'To do' },
  { agentId: 'telegraphist', roleId: 'writer', displayName: 'Telegraphist', tabLabel: 'Timeline' },
  { agentId: 'cartographer', roleId: 'researcher', displayName: 'Cartographer', tabLabel: 'Costs' },
  { agentId: 'examiner', roleId: 'qa', displayName: 'Examiner', tabLabel: 'Documents' },
  { agentId: 'community', roleId: 'analyst', displayName: 'Consul', tabLabel: 'Community' },
];

const OFFICE_ERRANDS = [
  {
    spot: 'coffee',
    prop: 'coffee',
    motion: 'work',
    hold: 3.8,
    en: 'Coffee in the galley',
    id: 'Kopi di dapur kapal',
  },
  {
    spot: 'shelf',
    prop: 'book',
    motion: 'think',
    hold: 4.0,
    en: 'Studying sea charts',
    id: 'Membaca peta laut',
  },
  {
    spot: 'cooler',
    prop: 'coffee',
    motion: 'idle',
    hold: 3.4,
    en: 'Water from the cask',
    id: 'Minum dari tong air',
  },
  {
    spot: 'copier',
    prop: 'paper',
    motion: 'work',
    hold: 3.5,
    en: 'Sorting the mail',
    id: 'Memilah surat',
  },
  {
    spot: 'sofaL',
    prop: 'book',
    motion: 'idle',
    hold: 4.2,
    en: 'Hammock break',
    id: 'Rehat di hammock',
  },
];

const OFFICE_I18N = {
  en: {
    hint: 'Drag to orbit · Scroll to zoom · Click an agent to inspect',
    inspectPrefix: 'Inspect',
    rapatBadge: 'DECK BRIEFING',
    roles: {
      postmaster: 'Lead',
      inspector: 'Check',
      planner: 'To do',
      telegraphist: 'Timeline',
      cartographer: 'Costs',
      examiner: 'Documents',
      community: 'Community',
    },
    bubbles: {
      'Team, new plan.': 'Team, new plan.',
      'Tim, rencana baru.': 'Team, new plan.',
      'On it.': 'On it.',
      'Dikerjakan.': 'On it.',
      'Done. Sending.': 'Done. Sending.',
      'Selesai. Mengirim.': 'Done. Sending.',
      'All done.': 'All done.',
      'Semua selesai.': 'All done.',
    },
  },
  id: {
    hint: 'Seret untuk putar · Gulir untuk zoom · Klik agen untuk lihat hasil',
    inspectPrefix: 'Lihat hasil',
    rapatBadge: 'BRIEFING DEK',
    roles: {
      postmaster: 'Ketua',
      inspector: 'Cek',
      planner: 'Tugas',
      telegraphist: 'Linimasa',
      cartographer: 'Biaya',
      examiner: 'Dokumen',
      community: 'Komunitas',
    },
    bubbles: {
      'Team, new plan.': 'Tim, rencana baru.',
      'Tim, rencana baru.': 'Tim, rencana baru.',
      'On it.': 'Dikerjakan.',
      'Dikerjakan.': 'Dikerjakan.',
      'Done. Sending.': 'Selesai. Mengirim.',
      'Selesai. Mengirim.': 'Selesai. Mengirim.',
      'All done.': 'Semua selesai.',
      'Semua selesai.': 'Semua selesai.',
    },
  },
};

let currentLang = 'en';
let lastOfficeState = null;

function localizeBubble(rawText, lang) {
  if (!rawText) return '';
  const trimmed = String(rawText).trim();
  const pack = OFFICE_I18N[lang] || OFFICE_I18N.en;
  if (pack.bubbles[trimmed]) return pack.bubbles[trimmed];
  if (lang === 'id' && /^Running\s+/i.test(trimmed)) {
    return trimmed.replace(/^Running\s+/i, 'Menjalankan ');
  }
  if (lang === 'en' && /^Menjalankan\s+/i.test(trimmed)) {
    return trimmed.replace(/^Menjalankan\s+/i, 'Running ');
  }
  return trimmed;
}

const sceneEl = document.getElementById('scene');
const tagsEl = document.getElementById('tags');
const hintEl = document.getElementById('hint');
const SMALL = window.matchMedia('(max-width: 900px), (pointer: coarse)').matches;

const vw = () => sceneEl.clientWidth || window.innerWidth;
const vh = () => sceneEl.clientHeight || window.innerHeight;

// The scene draws its own sky, sea and horizon (see js/scenery.js).
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  premultipliedAlpha: true,
});
renderer.setClearColor(0x000000, 0);
// Capped a little lower than the screen allows: the sea and the crew stay smooth to orbit.
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SMALL ? 1.25 : 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sceneEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = null;
scene.fog = null;

// Everything that sails with the ship (deck, crew, their effects) rocks together on the
// swell; the sea, islands and sky stay put in `scene`.
const shipRig = new THREE.Group();
scene.add(shipRig);
const world = new THREE.Group();
scene.add(world);

const camera = new THREE.PerspectiveCamera(30, vw() / Math.max(1, vh()), 1, 4000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(-12, -4, -20);
// Soft, gliding orbit: low damping factor, gentler rotate and zoom speeds.
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.7;
controls.panSpeed = 0.6;
controls.screenSpacePanning = true;
controls.maxPolarAngle = 1.42;
controls.minPolarAngle = 0.25;
controls.minDistance = 28;
controls.maxDistance = 360;

// Exact Agent Office studio lighting rig
const hemi = new THREE.HemisphereLight(0xfff1dd, 0xb49a80, 1.0);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xffe2bf, 1.9);
key.position.set(55, 95, 70);
key.castShadow = true;
key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048);
Object.assign(key.shadow.camera, {
  left: -140,
  right: 140,
  top: 140,
  bottom: -140,
  near: 1,
  far: 320,
});
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.03;
key.shadow.radius = 4;
scene.add(key);

const win = new THREE.DirectionalLight(0xfff4e2, 0.45);
win.position.set(-10, 40, -90);
scene.add(win);

// The Private Offices layout ("offices") drives every desk, spot and route; the ship
// deck is only how it is dressed (see js/ship-scene.js).
const MAP = officeMap('offices');
const { NODES, EDGES, SPOTS } = MAP;
const adj = buildGraph(NODES, EDGES);
const officeRoot = new THREE.Group();
shipRig.add(officeRoot);
const office = buildShip(officeRoot, MAP, { small: SMALL, world });

// Boarding: each agent starts on the home island's pier and walks up the gangway. The
// pier spots join the routes at the briefing deck's entrance, the same way in as the
// conference-room seats, so every existing route still applies once aboard.
const briefingEntry = SPOTS.stage.path[0];
OVERSEAS_AGENTS.forEach((spec, i) => {
  const [px, pz] = office.dockSpots[i];
  SPOTS['dock_' + spec.agentId] = {
    node: SPOTS.stage.node,
    path: [briefingEntry, [GANGWAY_X, -18], [GANGWAY_X, -33.5], [GANGWAY_X, pz + 1.2], [px, pz]],
    p: [px, pz],
    rot: 0, // facing the ship
  };
});

// ---------------------------------------------------------------------------
// 1. 3D Conference Room Briefing Hologram & Pulse Ring (Rapat Visuals)
// ---------------------------------------------------------------------------
const confCenterX = -13 + (MAP.rooms?.shift?.conference ?? 15.5);
const confCenterZ = -19;

function buildConferenceBriefingHologram() {
  const group = new THREE.Group();
  group.position.set(confCenterX, 0, confCenterZ);
  group.userData.keepColor = true;

  // Floor projector pad
  const padMat = new THREE.MeshStandardMaterial({
    color: '#171B26',
    roughness: 0.4,
    metalness: 0.2,
  });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 0.14, 28), padMat);
  pad.position.set(0, 0.07, -4.2);
  group.add(pad);

  // Floor pulse ring under the conference seating center
  const floorPulseMat = new THREE.MeshBasicMaterial({
    color: '#64B5D6',
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const floorPulse = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.85, 40), floorPulseMat);
  floorPulse.rotation.x = -Math.PI / 2;
  floorPulse.position.set(0, 0.08, 0);
  group.add(floorPulse);

  // Elevated holographic tactical projection at y = 2.4
  const holoAnchor = new THREE.Group();
  holoAnchor.position.set(0, 2.4, 0);
  group.add(holoAnchor);

  const outerRingMat = new THREE.MeshBasicMaterial({
    color: '#64B5D6',
    transparent: true,
    opacity: 0.78,
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.08, 10, 48), outerRingMat);
  outerRing.rotation.x = Math.PI / 2;
  holoAnchor.add(outerRing);

  const innerRingMat = new THREE.MeshBasicMaterial({
    color: '#E8B84B',
    transparent: true,
    opacity: 0.82,
  });
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.065, 10, 36), innerRingMat);
  innerRing.rotation.x = Math.PI / 3;
  holoAnchor.add(innerRing);

  const coreMat = new THREE.MeshStandardMaterial({
    color: '#E0531F',
    emissive: '#E0531F',
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), coreMat);
  holoAnchor.add(core);

  // 6 orbiting mini cubes representing the 6 specialist roles
  const orbitGroup = new THREE.Group();
  const orbitColors = ['#64B5D6', '#E8B84B', '#FAD865', '#7CE0FF', '#C87A42', '#379C95'];
  orbitColors.forEach((col, idx) => {
    const m = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const node = new THREE.Mesh(softBox(0.42, 0.42, 0.42), m);
    const ang = (idx / orbitColors.length) * Math.PI * 2;
    node.position.set(Math.cos(ang) * 2.75, Math.sin(ang * 2) * 0.22, Math.sin(ang) * 2.75);
    orbitGroup.add(node);
  });
  holoAnchor.add(orbitGroup);

  shipRig.add(group);
  return {
    group,
    holoAnchor,
    outerRing,
    innerRing,
    core,
    orbitGroup,
    floorPulse,
    floorPulseMat,
    outerRingMat,
    innerRingMat,
    blend: 1,
  };
}

const briefingHolo = buildConferenceBriefingHologram();

// ---------------------------------------------------------------------------
// 2. 3D In-Hand Props Builder (`buildPropMesh(kind)`) & Desk Activity Ring
// ---------------------------------------------------------------------------
const propMatCache = new Map();
function getPropMat(hex, emissiveIntensity = 0) {
  const key = `${hex}_${emissiveIntensity}`;
  if (!propMatCache.has(key)) {
    propMatCache.set(
      key,
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: emissiveIntensity > 0 ? hex : '#000000',
        emissiveIntensity,
        roughness: 0.45,
        metalness: 0.05,
      }),
    );
  }
  return propMatCache.get(key);
}

function buildPropMesh(kind) {
  const g = new THREE.Group();
  g.name = `prop_${kind}`;
  g.userData.keepColor = true;

  if (kind === 'paper') {
    // Folded dossier clipboard with colored header stripe
    const board = new THREE.Mesh(softBox(1.58, 0.12, 1.24), getPropMat('#C87A42'));
    board.position.set(0, -0.06, 0);
    g.add(board);

    const sheet = new THREE.Mesh(softBox(1.46, 0.18, 1.12), getPropMat('#F4ECE0'));
    sheet.position.set(0, 0.06, 0);
    g.add(sheet);

    const header = new THREE.Mesh(softBox(1.26, 0.08, 0.26), getPropMat('#E0531F', 0.25));
    header.position.set(0, 0.16, -0.32);
    g.add(header);

    const line1 = new THREE.Mesh(softBox(1.12, 0.06, 0.12), getPropMat('#0F1117'));
    line1.position.set(0, 0.16, 0.02);
    g.add(line1);

    const line2 = new THREE.Mesh(softBox(0.88, 0.06, 0.12), getPropMat('#64B5D6', 0.2));
    line2.position.set(-0.1, 0.16, 0.26);
    g.add(line2);
  } else if (kind === 'coffee') {
    // Ceramic mug with warm copper sleeve and dark roast top
    const body = new THREE.Mesh(softBox(0.82, 0.96, 0.82), getPropMat('#F4ECE0'));
    body.position.set(0, 0.42, 0);
    g.add(body);

    const sleeve = new THREE.Mesh(softBox(0.86, 0.36, 0.86), getPropMat('#C87A42'));
    sleeve.position.set(0, 0.42, 0);
    g.add(sleeve);

    const handle = new THREE.Mesh(softBox(0.22, 0.48, 0.32), getPropMat('#F4ECE0'));
    handle.position.set(0.48, 0.44, 0);
    g.add(handle);

    const brew = new THREE.Mesh(softBox(0.66, 0.08, 0.66), getPropMat('#0F1117'));
    brew.position.set(0, 0.89, 0);
    g.add(brew);
  } else if (kind === 'book') {
    // Hardcover scholarship handbook volume
    const cover = new THREE.Mesh(softBox(1.56, 0.42, 1.18), getPropMat('#379C95'));
    cover.position.set(0, 0.15, 0);
    g.add(cover);

    const spine = new THREE.Mesh(softBox(0.24, 0.44, 1.2), getPropMat('#E8B84B'));
    spine.position.set(-0.68, 0.15, 0);
    g.add(spine);

    const pages = new THREE.Mesh(softBox(1.42, 0.3, 1.08), getPropMat('#F4ECE0'));
    pages.position.set(0.05, 0.15, 0);
    g.add(pages);
  }

  g.visible = false;
  return g;
}

function buildDeskActivityRing(spotPos) {
  const group = new THREE.Group();
  group.position.set(spotPos[0], 0.08, spotPos[1]);
  group.userData.keepColor = true;
  group.visible = false;

  const mat = new THREE.MeshBasicMaterial({
    color: '#64B5D6',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  const ring = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.55, 36), mat);
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);

  // 4 cardinal accent ticks around the ring
  for (let i = 0; i < 4; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.22), mat);
    const ang = (i * Math.PI) / 2;
    tick.position.set(Math.cos(ang) * 2.8, 0.02, Math.sin(ang) * 2.8);
    tick.rotation.y = -ang;
    group.add(tick);
  }

  shipRig.add(group);
  return { group, mat };
}

function setAgentProp(a, kind, durationSec = 0) {
  a.activePropKind = kind || null;
  a.propUntil = durationSec > 0 ? clock.elapsedTime + durationSec : 0;
  for (const [k, mesh] of Object.entries(a.props)) {
    mesh.visible = k === kind;
  }
}

// Hover / selection floor highlight ring
const ringMat = new THREE.MeshBasicMaterial({
  color: '#E0531F',
  transparent: true,
  opacity: 0.9,
});
const hoverRing = new THREE.Group();
hoverRing.scale.setScalar(AGENT_SCALE);
[
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
].forEach(([sx, sz]) => {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(sx ? 0.45 : 10, 0.08, sz ? 0.45 : 8), ringMat);
  bar.position.set(sx * 5, 0.14, sz * 4);
  hoverRing.add(bar);
});
hoverRing.visible = false;
hoverRing.userData.keepColor = true;
shipRig.add(hoverRing);

// Build the 7 Overseas agents onto their mapped Agent Office roles ("classic" characters)
const roleById = new Map(ROLES.map((r) => [r.id, r]));
const agentsById = new Map();
const clickableRoots = [];

const TARGET_ORIGIN =
  window.location.origin && window.location.origin !== 'null'
    ? window.location.origin
    : '*';

function notifyOpenAgent(agentId) {
  window.parent.postMessage({ type: 'overseas-open-agent', agentId }, TARGET_ORIGIN);
}

const agents = OVERSEAS_AGENTS.map((spec, idx) => {
  const a = buildCrewMember(spec.agentId, roleById.get(spec.roleId));
  const role = a.role;
  a.agentId = spec.agentId;
  a.displayName = spec.displayName;
  a.tabLabel = spec.tabLabel;
  a.arcColor = AGENT_ARC_COLORS[spec.agentId] || '#64B5D6';
  a.root.scale.setScalar(AGENT_SCALE);
  a.top *= AGENT_SCALE;
  a.homeSpot = 'home_' + role.id;
  a.meetingSpot = role.id === 'manager' ? 'stage' : 'seat_' + role.id;

  // Spawn on the home island's pier; the first sync walks everyone aboard
  const dockSpot = 'dock_' + spec.agentId;
  const initialSpot = SPOTS[dockSpot] ? dockSpot : SPOTS[a.meetingSpot] ? a.meetingSpot : a.homeSpot;
  a.at = initialSpot;
  a.targetSpot = initialSpot;

  const sp = SPOTS[initialSpot];
  a.root.position.set(sp.p[0], 0, sp.p[1]);
  a.root.rotation.y = sp.rot;

  // Attach 3D in-hand props ('paper', 'coffee', 'book') to the right arm (`a.arms[1]`)
  const propGroup = new THREE.Group();
  propGroup.name = 'hand_props';
  if (a.hand) propGroup.position.copy(a.hand);
  else propGroup.position.set(role.arm.len * 0.72, -role.arm.h * 0.62, 1.05);
  a.arms[1].add(propGroup);
  a.propGroup = propGroup;
  a.props = {
    paper: buildPropMesh('paper'),
    coffee: buildPropMesh('coffee'),
    book: buildPropMesh('book'),
  };
  propGroup.add(a.props.paper, a.props.coffee, a.props.book);
  a.activePropKind = null;
  a.propUntil = 0;

  // Build 3D desk activity ring under each agent's private office desk chair
  const homeSp = SPOTS[a.homeSpot] || sp;
  a.deskRing = buildDeskActivityRing(homeSp.p);

  a.root.userData.keepColor = true;
  a.root.traverse((o) => {
    if (o.isMesh) {
      o.userData.overseasAgentId = spec.agentId;
    }
  });

  // Slightly generous invisible click hitbox around each classic character
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(role.W + 3.2, role.legH + role.H + 4.5, role.D + 3.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitbox.position.set(0, (role.legH + role.H) * 0.5 + 1.0, 0);
  hitbox.userData.overseasAgentId = spec.agentId;
  a.root.add(hitbox);

  shipRig.add(a.root);
  clickableRoots.push(a.root);

  a.ind = buildStatusIndicator();
  a.ind.group.userData.keepColor = true;
  a.ind.group.scale.setScalar(AGENT_SCALE);
  a.ind.set('idle');
  shipRig.add(a.ind.group);

  a.status = 'idle';
  a.rawStatus = 'Waiting';
  a.motion = 'idle';
  a.route = null;
  a.s = 0;
  a.routeStopLen = null;
  a.bubbleText = '';

  // Choreography & inter-agent communication state
  a.faceTargetId = null;
  a.commMode = null; // 'send' | 'receive' | null
  a.commUntil = 0;
  a.commBadgeText = '';
  a.commBadgeKind = '';
  a.courierState = null; // { phase: 'outbound' | 'hold' | 'return', targetAgentId, holdUntil, returnSpot }
  a.doneSince = 0;
  a.errandState = null; // { spot, prop, motion, en, id, phase: 'outbound' | 'hold', holdUntil }
  a.nextErrandAt = 4.5 + idx * 1.9;
  a.errandIdx = idx % OFFICE_ERRANDS.length;

  const tagBtn = document.createElement('button');
  tagBtn.type = 'button';
  tagBtn.className = 'agent-tag';
  tagBtn.dataset.agentId = spec.agentId;
  tagBtn.dataset.status = 'idle';
  tagBtn.setAttribute('aria-label', `Inspect ${spec.displayName} (${spec.tabLabel})`);
  tagBtn.innerHTML = `<span class="agent-tag__name">${spec.displayName}</span><span class="agent-tag__role">${spec.tabLabel}</span>`;
  tagBtn.addEventListener('click', () => notifyOpenAgent(spec.agentId));
  tagBtn.addEventListener('mouseenter', () => setHoveredAgent(spec.agentId));
  tagBtn.addEventListener('mouseleave', () => setHoveredAgent(null));
  tagsEl.appendChild(tagBtn);
  a.tag = tagBtn;
  a.roleEl = tagBtn.querySelector('.agent-tag__role');

  const bubbleEl = document.createElement('div');
  bubbleEl.className = 'agent-bubble';
  tagsEl.appendChild(bubbleEl);
  a.bubbleEl = bubbleEl;

  const commEl = document.createElement('div');
  commEl.className = 'agent-comm';
  tagsEl.appendChild(commEl);
  a.commEl = commEl;

  agentsById.set(spec.agentId, a);
  return a;
});

let hoveredAgentId = null;
function setHoveredAgent(agentId) {
  hoveredAgentId = agentId;
  renderer.domElement.style.cursor = agentId ? 'pointer' : 'grab';
  for (const a of agents) {
    a.tag.classList.toggle('hovered', a.agentId === agentId);
  }
  hoverRing.visible = Boolean(agentId);
}

// Theme synchronization (always keeps scene.background and scene.fog null for transparency)
let currentTheme = 'night';
function syncTheme(overseasTheme) {
  const next = THEME_MAP[overseasTheme] ? overseasTheme : 'night';
  currentTheme = next;
  const officeThemeId = THEME_MAP[next];
  // Tint the ship and the islands alike; the crew, effects and sea keep their colours.
  applyTheme(THREE, { scene, hemi, key, win, root: scene }, officeThemeId);
  const sky = office.setSea(next);
  scene.background = sky.background;
  scene.fog = sky.fog;
  document.body.dataset.theme = next;
  document.body.classList.toggle('dark', next === 'evening' || next === 'night');
}

syncTheme('night');

// ---------------------------------------------------------------------------
// 3. 3D Parabolic Signal Arcs, Flying Dossier Packets & Floor Ripples
// ---------------------------------------------------------------------------
const activeCommArcs = [];
const activeFloorRipples = [];
let lastProcessedMsgSeq = 0;

function spawnFloorRipple(x, z, colorHex) {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex || '#64B5D6',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.25, 32), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.11, z);
  mesh.userData.keepColor = true;
  shipRig.add(mesh);
  activeFloorRipples.push({
    mesh,
    mat,
    bornAt: clock.elapsedTime,
    duration: 0.8,
  });
}

const BOTTLE_GLASS = new THREE.MeshStandardMaterial({
  color: '#BFE8DE',
  transparent: true,
  opacity: 0.55,
  roughness: 0.1,
});

function createFlyingDossierPacket(colorHex) {
  const group = new THREE.Group();
  group.userData.keepColor = true;

  // A message in a bottle: glass, cork, the rolled letter inside, sealed in the sender's colour
  const core = new THREE.Group();
  core.position.set(0, 0.52, 0);
  group.add(core);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 14), BOTTLE_GLASS);
  core.add(glass);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.3, 0.45, 12), glass.material);
  neck.position.y = 0.86;
  core.add(neck);
  const cork = new THREE.Mesh(softBox(0.28, 0.26, 0.28), getPropMat('#B98A55'));
  cork.position.y = 1.2;
  core.add(cork);
  const letter = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.95, 10), getPropMat('#F4ECE0'));
  core.add(letter);
  const seal = new THREE.Mesh(softBox(0.47, 0.18, 0.47), getPropMat(colorHex, 0.65));
  core.add(seal);

  // Orbiting mini cube
  const orbiter = new THREE.Mesh(softBox(0.28, 0.28, 0.28), getPropMat('#E8B84B', 0.75));
  orbiter.position.set(0.85, 0.52, 0);
  group.add(orbiter);

  return { group, core, orbiter };
}

function spawnParabolicCommArc(fromAgent, toAgent, colorHex) {
  const startPos = new THREE.Vector3(fromAgent.root.position.x, 4.2, fromAgent.root.position.z);
  const endPos = new THREE.Vector3(toAgent.root.position.x, 4.2, toAgent.root.position.z);
  const dist = startPos.distanceTo(endPos);
  const apexY = 11.5 + dist * 0.14;
  const midPos = new THREE.Vector3(
    (startPos.x + endPos.x) * 0.5,
    apexY,
    (startPos.z + endPos.z) * 0.5,
  );

  const curve = new THREE.QuadraticBezierCurve3(startPos, midPos, endPos);
  const points = curve.getPoints(30);
  const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
  const lineMat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
  });
  const line = new THREE.Line(lineGeo, lineMat);
  line.userData.keepColor = true;
  shipRig.add(line);

  // Trailing glowing pulse nodes along the parabolic arc
  const trailNodes = [];
  for (let i = 0; i < 5; i++) {
    const nMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? '#FAD865' : colorHex,
      transparent: true,
      opacity: 0.85 - i * 0.14,
    });
    const node = new THREE.Mesh(softBox(0.36 - i * 0.04, 0.36 - i * 0.04, 0.36 - i * 0.04), nMat);
    node.userData.keepColor = true;
    node.position.copy(startPos);
    shipRig.add(node);
    trailNodes.push({ mesh: node, mat: nMat, lag: (i + 1) * 0.055 });
  }

  const packet = createFlyingDossierPacket(colorHex);
  packet.group.position.copy(startPos);
  shipRig.add(packet.group);

  spawnFloorRipple(fromAgent.root.position.x, fromAgent.root.position.z, colorHex);

  activeCommArcs.push({
    fromAgent,
    toAgent,
    colorHex,
    startPos,
    midPos,
    endPos,
    apexY,
    curve,
    line,
    lineGeo,
    lineMat,
    trailNodes,
    packet,
    bornAt: clock.elapsedTime,
    flightDuration: 1.1,
    totalDuration: 1.35,
    arrived: false,
  });
}

function clearAgentErrand(a) {
  if (!a.errandState) return;
  a.errandState = null;
  if (a.propUntil === 0) {
    setAgentProp(a, null, 0);
  }
}

function startCourierHandoffWalk(fromAgent, toAgent) {
  if (reducedMotion) return;
  // Only start a physical corridor courier walk if `fromAgent` is already at their desk (`homeSpot`),
  // not actively running a tool, and not still walking out of the conference room.
  if (fromAgent.rawStatus === 'Working') return;
  if (fromAgent.at !== fromAgent.homeSpot || fromAgent.route) return;
  if (fromAgent.courierState && fromAgent.courierState.phase === 'outbound') return;

  clearAgentErrand(fromAgent);

  const startSpot = fromAgent.homeSpot;
  const destSpot = SPOTS[toAgent.at] ? toAgent.at : toAgent.homeSpot;
  if (!SPOTS[startSpot] || !SPOTS[destSpot] || startSpot === destSpot) return;

  try {
    const fullRoute = routeBetween(SPOTS, NODES, adj, startSpot, destSpot);
    if (fullRoute && fullRoute.len > 6.5) {
      fromAgent.route = fullRoute;
      fromAgent.s = 0;
      // Stop right outside the recipient's glass office doorway so characters never clip
      fromAgent.routeStopLen = Math.max(4.5, fullRoute.len - 5.8);
      fromAgent.targetSpot = startSpot;
      fromAgent.courierState = {
        phase: 'outbound',
        targetAgentId: toAgent.agentId,
        holdUntil: 0,
        returnSpot: fromAgent.homeSpot,
      };
    }
  } catch {
    // Fallback to in-place handoff gesture if route lookup fails
  }
}

function triggerAgentCommunication(msg) {
  if (!msg || !msg.from || !msg.to) return;
  const fromAgent = agentsById.get(msg.from);
  const toAgent = agentsById.get(msg.to);
  if (!fromAgent || !toAgent || fromAgent === toAgent) return;

  const now = clock.elapsedTime;
  const colorHex = fromAgent.arcColor || '#64B5D6';

  // 1. Spawn 3D parabolic glowing arc + flying dossier packet + launch/arrival floor ripples
  if (!reducedMotion) {
    spawnParabolicCommArc(fromAgent, toAgent, colorHex);
  }

  // 2. Equip sender with 3D in-hand dossier ('paper') & trigger face-to-face handoff gesture
  setAgentProp(fromAgent, 'paper', 2.6);
  fromAgent.faceTargetId = toAgent.agentId;
  fromAgent.commMode = 'send';
  fromAgent.commUntil = now + 2.2;
  fromAgent.commBadgeText = `TO ${toAgent.displayName.toUpperCase()}`;
  fromAgent.commBadgeKind = 'send';

  toAgent.faceTargetId = fromAgent.agentId;
  toAgent.commMode = 'receive';
  toAgent.commUntil = now + 2.4;
  toAgent.commBadgeText = `FROM ${fromAgent.displayName.toUpperCase()}`;
  toAgent.commBadgeKind = 'receive';

  // 3. Physical corridor courier handoff walk toward recipient's office
  if (fromAgent.agentId !== 'postmaster' || !meetingActive) {
    startCourierHandoffWalk(fromAgent, toAgent);
  }
}

function updateCommEffects(t) {
  // Update parabolic arcs & flying dossier packets
  for (let i = activeCommArcs.length - 1; i >= 0; i--) {
    const arc = activeCommArcs[i];
    const elapsed = t - arc.bornAt;

    if (elapsed >= arc.totalDuration) {
      shipRig.remove(arc.line);
      arc.lineGeo.dispose();
      arc.lineMat.dispose();
      for (const tn of arc.trailNodes) {
        shipRig.remove(tn.mesh);
        tn.mat.dispose();
      }
      shipRig.remove(arc.packet.group);
      activeCommArcs.splice(i, 1);
      continue;
    }

    // Live-track recipient position so the flying dossier always lands accurately on walking agents
    arc.endPos.set(arc.toAgent.root.position.x, 4.2, arc.toAgent.root.position.z);
    arc.midPos.set(
      (arc.startPos.x + arc.endPos.x) * 0.5,
      arc.apexY,
      (arc.startPos.z + arc.endPos.z) * 0.5,
    );
    arc.lineGeo.setFromPoints(arc.curve.getPoints(30));

    const u = Math.min(1, elapsed / arc.flightDuration);
    const easedU = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;

    if (u < 1) {
      const pos = arc.curve.getPoint(easedU);
      const tangent = arc.curve.getTangent(easedU);
      arc.packet.group.position.copy(pos);
      arc.packet.group.rotation.y = Math.atan2(tangent.x, tangent.z);
      arc.packet.core.rotation.y = t * 4.5;
      arc.packet.core.rotation.x = t * 3.1;
      arc.packet.orbiter.position.set(
        Math.cos(t * 7) * 0.88,
        0.52 + Math.sin(t * 5) * 0.14,
        Math.sin(t * 7) * 0.88,
      );

      for (const tn of arc.trailNodes) {
        const tu = Math.max(0, easedU - tn.lag);
        tn.mesh.position.copy(arc.curve.getPoint(tu));
        tn.mesh.rotation.y = t * 3;
      }
    } else {
      arc.packet.group.visible = false;
      for (const tn of arc.trailNodes) tn.mesh.visible = false;
      if (!arc.arrived) {
        arc.arrived = true;
        spawnFloorRipple(arc.toAgent.root.position.x, arc.toAgent.root.position.z, arc.colorHex);
      }
    }

    // Fade out arc line during the last 0.35s
    const fadeStart = arc.flightDuration * 0.82;
    if (elapsed > fadeStart) {
      const fade = 1 - (elapsed - fadeStart) / (arc.totalDuration - fadeStart);
      arc.lineMat.opacity = Math.max(0, fade * 0.9);
    }
  }

  // Update expanding floor ripple rings
  for (let i = activeFloorRipples.length - 1; i >= 0; i--) {
    const rip = activeFloorRipples[i];
    const elapsed = t - rip.bornAt;
    if (elapsed >= rip.duration) {
      shipRig.remove(rip.mesh);
      rip.mesh.geometry.dispose();
      rip.mat.dispose();
      activeFloorRipples.splice(i, 1);
      continue;
    }
    const k = elapsed / rip.duration;
    const scale = 1 + k * 2.4;
    rip.mesh.scale.set(scale, scale, 1);
    rip.mat.opacity = (1 - k) * 0.82;
  }
}

// ---------------------------------------------------------------------------
// 4. Office State Synchronization & Rapat / DAG Choreography
// ---------------------------------------------------------------------------
let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let meetingActive = true;
let briefingHoldUntil = 1.6;

function mapAgentStatus(agentId, st) {
  if (!st) return { ind: 'idle', motion: 'idle' };
  if (st.status === 'Done') return { ind: 'done', motion: 'done' };
  if (st.status === 'Error') return { ind: 'error', motion: 'error' };
  if (st.status === 'Working') {
    if (st.tool === 'think' || (!st.tool && agentId === 'examiner')) {
      return { ind: 'thinking', motion: 'think' };
    }
    return { ind: 'working', motion: 'work' };
  }
  return { ind: 'idle', motion: 'idle' };
}

function reverseFromProgress(route, s) {
  const cur = routeAt(route, s);
  const pts = [[cur.x, cur.z]];
  for (let i = route.P.length - 1; i >= 0; i--) {
    if (route.L[i] < s) pts.push(route.P[i]);
  }
  return makeRoute(pts);
}

function nodeKeyAt(pt) {
  for (const key of Object.keys(NODES)) {
    const n = NODES[key];
    if (Math.hypot(n[0] - pt[0], n[1] - pt[1]) < 0.01) return key;
  }
  return null;
}

// A new destination while still walking: carry on from where the agent stands to the
// nearest corridor node on the current route (ahead if there is one, else behind),
// then take the corridors to the new spot. Routing from `a.at` instead would snap the
// agent back to the spot it set off from and replay the whole walk.
function rerouteFromWalk(a, spotId) {
  const { P, L } = a.route;
  const cur = routeAt(a.route, a.s);
  const Z = SPOTS[spotId];
  const toSpot = (fromKey, pts) => {
    for (const key of shortestPath(NODES, adj, fromKey, Z.node)) pts.push(NODES[key]);
    pts.push(...Z.path);
    return makeRoute(pts);
  };

  for (let i = 0; i < P.length; i++) {
    if (L[i] < a.s) continue;
    const key = nodeKeyAt(P[i]);
    if (!key) continue;
    const pts = [[cur.x, cur.z]];
    for (let j = 0; j <= i; j++) if (L[j] >= a.s) pts.push(P[j]);
    return toSpot(key, pts);
  }
  for (let i = P.length - 1; i >= 0; i--) {
    if (L[i] >= a.s) continue;
    const key = nodeKeyAt(P[i]);
    if (!key) continue;
    const pts = [[cur.x, cur.z]];
    for (let j = P.length - 1; j >= i; j--) if (L[j] < a.s) pts.push(P[j]);
    return toSpot(key, pts);
  }
  return null;
}

function sendAgentToSpot(a, spotId) {
  if (!SPOTS[spotId]) return;
  a.routeStopLen = null;
  if (a.targetSpot === spotId && (a.route || a.at === spotId)) return;
  a.targetSpot = spotId;

  if (reducedMotion) {
    a.route = null;
    a.at = spotId;
    const sp = SPOTS[spotId];
    a.root.position.set(sp.p[0], 0, sp.p[1]);
    a.root.rotation.y = sp.rot;
    return;
  }

  if (a.at === spotId && !a.route) return;
  if (a.route && a.at === spotId) {
    a.route = reverseFromProgress(a.route, a.s);
    a.s = 0;
    return;
  }
  try {
    if (a.route) {
      const fromHere = rerouteFromWalk(a, spotId);
      if (fromHere) {
        a.route = fromHere;
        a.s = 0;
        return;
      }
    }
    const startSpot = SPOTS[a.at] ? a.at : a.homeSpot;
    a.route = routeBetween(SPOTS, NODES, adj, startSpot, spotId);
    a.s = 0;
  } catch {
    a.route = null;
    a.at = spotId;
    const sp = SPOTS[spotId];
    a.root.position.set(sp.p[0], 0, sp.p[1]);
    a.root.rotation.y = sp.rot;
  }
}

function syncLanguage(nextLang) {
  const resolved = nextLang === 'id' ? 'id' : 'en';
  currentLang = resolved;
  const pack = OFFICE_I18N[resolved] || OFFICE_I18N.en;
  if (document.documentElement) {
    document.documentElement.lang = resolved;
  }
  if (hintEl) {
    hintEl.textContent = pack.hint;
  }
  for (const a of agents) {
    const roleLabel = pack.roles[a.agentId] || a.tabLabel;
    if (a.roleEl) {
      a.roleEl.textContent = roleLabel;
    }
    a.tag.setAttribute('aria-label', `${pack.inspectPrefix} ${a.displayName} (${roleLabel})`);
  }
  if (lastOfficeState) {
    syncOfficeState(lastOfficeState);
  }
}

function syncOfficeState(officeState) {
  if (!officeState || !officeState.agents) return;
  const prevState = lastOfficeState;
  lastOfficeState = officeState;

  const now = clock.elapsedTime;

  // Count how many specialists are still Waiting vs Done
  let waitingSpecCount = 0;
  let workingSpecCount = 0;
  let doneSpecCount = 0;
  for (const a of agents) {
    if (a.agentId === 'postmaster') continue;
    const st = officeState.agents[a.agentId];
    if (!st || st.status === 'Waiting') waitingSpecCount++;
    else if (st.status === 'Working') workingSpecCount++;
    else if (st.status === 'Done') doneSpecCount++;
  }

  // Detect new run reset (all specialists waiting, or messageSeq reset)
  const incomingSeq =
    typeof officeState.messageSeq === 'number'
      ? officeState.messageSeq
      : officeState.lastMessage?.seq ?? 0;
  if (incomingSeq < lastProcessedMsgSeq || (doneSpecCount === 0 && workingSpecCount === 0 && waitingSpecCount === 6)) {
    if (doneSpecCount === 0 && workingSpecCount === 0) {
      lastProcessedMsgSeq = 0;
      briefingHoldUntil = now + 1.5;
    }
  }

  if (officeState.meetingActive) {
    briefingHoldUntil = Math.max(briefingHoldUntil, now + 1.5);
  }

  // Conference Room Rapat is active during the opening `task` briefing; once `spawn` sets `officeState.meetingActive = false`,
  // all 7 agents disperse from the Conference Room to their private glass office desks (`a.homeSpot`).
  meetingActive = Boolean(officeState.meetingActive) && now < briefingHoldUntil;

  for (const a of agents) {
    const st = officeState.agents[a.agentId];
    const prevRawStatus = a.rawStatus;
    a.rawStatus = st?.status || 'Waiting';

    const mapped = mapAgentStatus(a.agentId, st);
    a.status = mapped.ind;
    a.motion = mapped.motion;
    a.ind.set(a.status);
    a.tag.dataset.status = a.status;

    if (a.rawStatus === 'Done' && prevRawStatus !== 'Done') {
      a.doneSince = now;
      a.nextErrandAt = now + 4.4 + (a.errandIdx % 3) * 1.8;
    } else if (a.rawStatus !== 'Done') {
      a.doneSince = 0;
      clearAgentErrand(a);
    }

    const rawBubble =
      a.agentId === 'postmaster'
        ? officeState.leaderBubble || st?.bubble || ''
        : st?.bubble || (st?.status === 'Working' && st?.tool ? `Running ${st.tool}` : '');
    const bubble = localizeBubble(rawBubble, currentLang);

    if (bubble !== a.bubbleText) {
      a.bubbleText = bubble;
      a.bubbleEl.textContent = bubble;
    }

    // Briefing & dispersal choreography:
    // - While `meetingActive` is true (the kickoff Rapat on `task`), all 7 agents gather in the Conference Room (`a.meetingSpot`).
    // - Once `meetingActive` becomes false (on `spawn`), all 7 agents disperse to their private glass office desks (`a.homeSpot`).
    const shouldMeet = meetingActive && (a.agentId === 'postmaster' || st?.status === 'Waiting');
    const desiredSpot = shouldMeet ? a.meetingSpot : a.homeSpot;
    a.desiredSpot = desiredSpot;

    // If agent is currently on a courier walk or post-completion errand at their desk, let them finish unless they must work/meet
    const busyWithCourier =
      a.courierState && a.rawStatus !== 'Working' && !shouldMeet && a.at === a.homeSpot;
    const busyWithErrand =
      a.errandState && a.rawStatus === 'Done' && !shouldMeet && !a.courierState;

    if (!busyWithCourier && !busyWithErrand) {
      if (a.courierState) a.courierState = null;
      sendAgentToSpot(a, desiredSpot);
    }
  }

  // Process new inter-agent messages AFTER updating desiredSpot & desk dispersal routes
  const msgList = Array.isArray(officeState.messages)
    ? officeState.messages
    : officeState.lastMessage
      ? [officeState.lastMessage]
      : [];

  const freshMessages = msgList
    .filter((m) => m && typeof m.seq === 'number' && m.seq > lastProcessedMsgSeq)
    .sort((a, b) => a.seq - b.seq);

  for (const msg of freshMessages) {
    lastProcessedMsgSeq = Math.max(lastProcessedMsgSeq, msg.seq);
    triggerAgentCommunication(msg);
  }

  // Fallback: if an agent transitioned to Working without an explicit message record, animate a handoff from Postmaster/upstream
  if (freshMessages.length === 0 && prevState?.agents) {
    for (const a of agents) {
      if (a.agentId === 'postmaster') continue;
      const prevSt = prevState.agents[a.agentId];
      const curSt = officeState.agents[a.agentId];
      if (prevSt?.status === 'Waiting' && curSt?.status === 'Working') {
        triggerAgentCommunication({
          from: 'postmaster',
          to: a.agentId,
          text: curSt.bubble || 'On it.',
          seq: lastProcessedMsgSeq + 1,
        });
        lastProcessedMsgSeq += 1;
      }
    }
  }
}

// Once the ship casts off nobody may be left on the pier (a slow device can still be
// walking the gangway): finish their walk on deck at once.
let lastDestinationKey = '';

function bringStragglersAboard() {
  for (const a of agents) {
    if (a.root.position.z > -34.6) continue;
    const spotId = SPOTS[a.targetSpot] && !a.targetSpot.startsWith('dock_') ? a.targetSpot : a.desiredSpot || a.homeSpot;
    const sp = SPOTS[spotId];
    if (!sp) continue;
    a.route = null;
    a.routeStopLen = null;
    a.at = spotId;
    a.targetSpot = spotId;
    a.root.position.set(sp.p[0], 0, sp.p[1]);
    a.root.rotation.y = sp.rot;
  }
}

window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'overseas-office-sync') {
    if (typeof data.reducedMotion === 'boolean') {
      reducedMotion = data.reducedMotion;
    }
    if (typeof data.theme === 'string' && data.theme !== currentTheme) {
      syncTheme(data.theme);
    }
    if ((data.lang === 'en' || data.lang === 'id') && data.lang !== currentLang) {
      syncLanguage(data.lang);
    }
    if (data.officeState) {
      syncOfficeState(data.officeState);
    }
    if (data.voyage && typeof data.voyage.phase === 'string') {
      if (data.voyage.phase !== 'docked') bringStragglersAboard();
      const destination = typeof data.voyage.destination === 'string' ? data.voyage.destination : undefined;
      const code = typeof data.voyage.code === 'string' ? data.voyage.code : undefined;
      office.setVoyage(data.voyage.phase, { reduced: reducedMotion, destination, code });
      // A new destination island is built untinted: give it the current theme.
      const destKey = `${destination}|${code}`;
      if (destination && destKey !== lastDestinationKey) {
        lastDestinationKey = destKey;
        syncTheme(currentTheme);
      }
    }
  }
});

// Raycasting for 3D hover & click-to-inspect
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = null;

function pickAgentFromEvent(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  pointer.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickableRoots, true);
  for (const hit of hits) {
    const id = hit.object.userData?.overseasAgentId;
    if (id) return id;
  }
  return null;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = [e.clientX, e.clientY];
  if (!hoveredAgentId) renderer.domElement.style.cursor = 'grabbing';
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons) return;
  const hitId = pickAgentFromEvent(e);
  if (hitId !== hoveredAgentId) setHoveredAgent(hitId);
});

renderer.domElement.addEventListener('pointerleave', () => {
  if (hoveredAgentId) setHoveredAgent(null);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const down = pointerDownPos;
  pointerDownPos = null;
  if (!down) return;
  const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
  const hitId = pickAgentFromEvent(e);
  setHoveredAgent(hitId);
  if (moved <= 6 && hitId) {
    notifyOpenAgent(hitId);
  }
});

// Exact responsive camera framing from Agent Office
// Default POV: a three-quarter view from above the starboard side, close enough that the
// whole hull fills the frame and the crew reads clearly (the island fills the background).

const CAMERA_FOV = 38;
const BASE_OFF = new THREE.Vector3(36.8, 102.2, 173.2);
const PORTRAIT_OFF = new THREE.Vector3(170, 60, -10);

function resize() {
  const w = Math.max(1, vw());
  const h = Math.max(1, vh());
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = CAMERA_FOV;
  const aspect = w / h;
  const tall = aspect < 0.85;
  const off = tall ? PORTRAIT_OFF : BASE_OFF;
  const factor = tall
    ? Math.max(0.75, Math.pow(1.02 / aspect, 0.9))
    : Math.max(0.84, Math.pow(1.72 / aspect, 0.82));
  camera.position.copy(controls.target).addScaledVector(off, factor);
  camera.updateProjectionMatrix();
  controls.update();
}

window.addEventListener("resize", resize);
resize();

// 3D -> 2D tag projection + screen-space collision avoidance
const projVec = new THREE.Vector3();
function projectToScreen(x, y, z, offsetY = 0) {
  // Agents live in the rocking ship rig, so map their deck position into the world first.
  projVec.set(x, y, z).applyMatrix4(shipRig.matrixWorld).project(camera);
  if (projVec.z > 1) return null;
  return {
    x: (projVec.x * 0.5 + 0.5) * vw(),
    y: (-projVec.y * 0.5 + 0.5) * vh() + offsetY,
  };
}

function setOverlayPos(el, px, py) {
  el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
}

function separateScreenBoxes(items, padX = 8, padY = 6, minY = 92) {
  if (items.length <= 1) return;
  const maxX = Math.max(200, vw() - 24);
  const maxY = Math.max(200, vh() - 48);
  for (let iter = 0; iter < 5; iter++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDx = (a.w + b.w) * 0.5 + padX;
        const minDy = (a.h + b.h) * 0.5 + padY;
        const overlapX = minDx - Math.abs(dx);
        const overlapY = minDy - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapY <= overlapX * 0.65) {
            const dirY = dy === 0 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dy);
            const push = overlapY * 0.52;
            a.y -= dirY * push;
            b.y += dirY * push;
          } else {
            const dirX = dx === 0 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dx);
            const push = overlapX * 0.52;
            a.x -= dirX * push;
            b.x += dirX * push;
          }
        }
      }
    }
    for (const item of items) {
      const halfW = item.w * 0.5 + 8;
      item.x = Math.max(halfW, Math.min(maxX - halfW, item.x));
      item.y = Math.max(minY + item.h, Math.min(maxY, item.y));
    }
  }
}

const lerpAngle = (a, b, k) =>
  a + ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * k;

const clock = new THREE.Clock();

// ---------------------------------------------------------------------------
// 5. Post-Completion Office Life Errands Scheduler
// ---------------------------------------------------------------------------
function updateAgentErrands(a, t) {
  if (reducedMotion || a.agentId === 'postmaster') return;
  if (a.rawStatus !== 'Done' || meetingActive || a.courierState) {
    if (a.errandState) {
      clearAgentErrand(a);
    }
    return;
  }

  // Wait ~4.2s after completion (for celebratory jump + handoff message) before starting errands
  if (a.doneSince <= 0 || t - a.doneSince < 4.2) return;

  if (a.errandState) {
    if (a.errandState.phase === 'outbound' && !a.route && a.at === a.errandState.spot) {
      a.errandState.phase = 'hold';
      a.errandState.holdUntil = t + a.errandState.hold;
      setAgentProp(a, a.errandState.prop, a.errandState.hold + 2.8);
    } else if (a.errandState.phase === 'hold' && t >= a.errandState.holdUntil) {
      const returnSpot = a.desiredSpot || a.homeSpot;
      a.errandState = null;
      a.nextErrandAt = t + 11 + Math.random() * 7;
      sendAgentToSpot(a, returnSpot);
    }
    return;
  }

  // Start a new errand if agent is idle at homeSpot and fewer than 2 agents are currently on an errand
  if (t >= a.nextErrandAt && !a.route && a.at === a.homeSpot && t >= a.commUntil) {
    let activeErrandCount = 0;
    for (const other of agents) {
      if (other.errandState) activeErrandCount++;
    }
    if (activeErrandCount >= 2) {
      a.nextErrandAt = t + 3.5;
      return;
    }
    const spec = OFFICE_ERRANDS[a.errandIdx % OFFICE_ERRANDS.length];
    a.errandIdx = (a.errandIdx + 1) % OFFICE_ERRANDS.length;
    if (SPOTS[spec.spot]) {
      a.errandState = {
        ...spec,
        phase: 'outbound',
        holdUntil: 0,
      };
      setAgentProp(a, spec.prop, spec.hold + 5.5);
      sendAgentToSpot(a, spec.spot);
    }
  }
}

function updateAgentCourierWalk(a, t) {
  if (!a.courierState) return;
  if (a.courierState.phase === 'outbound') {
    const stopLen = a.routeStopLen ?? (a.route ? a.route.len : 0);
    if (!a.route || a.s >= stopLen) {
      a.route = null;
      a.routeStopLen = null;
      a.courierState.phase = 'hold';
      a.courierState.holdUntil = t + 1.1;
      a.faceTargetId = a.courierState.targetAgentId;
      a.commMode = 'send';
      a.commUntil = Math.max(a.commUntil, t + 1.1);
    }
  } else if (a.courierState.phase === 'hold' && t >= a.courierState.holdUntil) {
    const returnSpot = a.desiredSpot || a.homeSpot;
    a.courierState = null;
    // Route smoothly from current world position back to desk
    if (SPOTS[returnSpot]) {
      try {
        const backRoute = routeBetween(SPOTS, NODES, adj, a.at, returnSpot);
        const pts = [[a.root.position.x, a.root.position.z], ...backRoute.P.slice(1)];
        a.route = makeRoute(pts);
        a.s = 0;
        a.targetSpot = returnSpot;
      } catch {
        sendAgentToSpot(a, returnSpot);
      }
    }
  }
}

function applyChoreographyPoseOverlay(a, t, isWalking, rapatVisualActive) {
  if (reducedMotion) return;

  const inConferenceSeat = a.at === a.meetingSpot && !isWalking;

  // 1. Postmaster Briefing Pose at Conference Room Stage Podium
  if (a.agentId === 'postmaster' && inConferenceSeat && rapatVisualActive) {
    a.upper.rotation.y = Math.sin(t * 1.35) * 0.4;
    a.arms[1].rotation.z = 0.88 + Math.sin(t * 3.4) * 0.22;
    a.arms[1].rotation.x = -0.38 + Math.cos(t * 2.4) * 0.14;
    a.arms[0].rotation.z = -0.3 - Math.max(0, Math.sin(t * 2.2)) * 0.25;
    a.upper.position.y += Math.abs(Math.sin(t * 3.2)) * 0.08;
    if (!a.activePropKind) {
      setAgentProp(a, 'paper', 0);
    }
  } else if (a.agentId === 'postmaster' && !inConferenceSeat && a.activePropKind === 'paper' && a.propUntil === 0) {
    setAgentProp(a, null, 0);
  }

  // 2. Seated Specialist Attentive Listening Pose during Conference Room Rapat
  if (a.agentId !== 'postmaster' && inConferenceSeat) {
    const p = t + a.phase;
    a.upper.rotation.x = 0.05 + Math.sin(p * 2.3) * 0.075;
    a.upper.rotation.y = Math.sin(p * 0.85) * 0.14;
    a.arms[1].rotation.x = -0.26 + Math.sin(p * 4.0) * 0.08;
  }

  // 3. Inter-Agent Handoff Gesture (Sender presenting dossier / waving)
  if (t < a.commUntil && a.commMode === 'send' && !isWalking) {
    a.arms[1].rotation.x = -0.82 + Math.sin(t * 6.5) * 0.14;
    a.arms[1].rotation.z = 0.36 + Math.sin(t * 5.5) * 0.14;
    a.arms[0].rotation.z = -0.48 - Math.abs(Math.sin(t * 5.5)) * 0.24;
    a.upper.position.y += Math.abs(Math.sin(t * 6)) * 0.12;
  }

  // 4. Inter-Agent Receive Gesture (Recipient acknowledging dossier arrival)
  if (t < a.commUntil && a.commMode === 'receive' && !isWalking) {
    a.upper.rotation.x += Math.sin(t * 8.5) * 0.09;
    a.arms[0].rotation.z -= Math.abs(Math.sin(t * 5.2)) * 0.35;
    a.arms[1].rotation.z += Math.abs(Math.sin(t * 5.2)) * 0.35;
  }

  // 5. Natural prop-carrying right arm bend
  if (a.activePropKind) {
    a.arms[1].rotation.x = Math.min(a.arms[1].rotation.x, -0.44);
  }
}

function renderFrame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const k = 1 - Math.exp(-dt * 9);

  const sailing = office.update(t, reducedMotion);
  // The ship rides the swell: a gentle roll, pitch and heave, livelier under way.
  if (reducedMotion) {
    shipRig.rotation.set(0, 0, 0);
    shipRig.position.y = 0;
  } else {
    const s = Math.min(1, sailing.speed / 16);
    const amp = 0.007 + 0.02 * s;
    shipRig.rotation.x = Math.sin(t * 0.85) * amp;
    shipRig.rotation.z = Math.sin(t * 0.6 + 1.3) * amp * 0.45;
    shipRig.position.y = Math.sin(t * 1.1) * (0.12 + 0.3 * s);
  }
  shipRig.updateMatrixWorld();
  updateCommEffects(t);

  // Check if Postmaster or waiting specialists are still in the Conference Room Rapat
  let seatedInConfCount = 0;
  for (const a of agents) {
    if (a.at === a.meetingSpot && !a.route) seatedInConfCount++;
  }
  const postmasterAgent = agentsById.get('postmaster');
  const postmasterAtStage =
    postmasterAgent && postmasterAgent.at === postmasterAgent.meetingSpot && !postmasterAgent.route;
  const rapatVisualActive = meetingActive || (postmasterAtStage && seatedInConfCount >= 2);
  const visibleTags = [];
  const visibleBubbles = [];

  for (const a of agents) {
    // Expire temporary hand props
    if (a.activePropKind && a.propUntil > 0 && t >= a.propUntil && !a.errandState) {
      setAgentProp(a, null, 0);
    }

    updateAgentCourierWalk(a, t);
    updateAgentErrands(a, t);

    let motion = a.motion;
    if (a.errandState && a.errandState.phase === 'hold') {
      motion = a.errandState.motion || 'idle';
    } else if (a.agentId === 'postmaster' && a.at === a.meetingSpot && !a.route && rapatVisualActive) {
      motion = 'work';
    }

    let isWalking = false;
    if (!reducedMotion && a.route) {
      const maxLen = a.routeStopLen ?? a.route.len;
      a.s = Math.min(maxLen, a.s + WALK_SPEED * dt);
      const p = routeAt(a.route, a.s);
      a.root.position.x = p.x;
      a.root.position.z = p.z;
      if (p.dx * p.dx + p.dz * p.dz > 0.0001) {
        a.root.rotation.y = lerpAngle(a.root.rotation.y, Math.atan2(p.dx, p.dz), k);
      }
      motion = 'walk';
      isWalking = true;
      if (a.s >= maxLen && !a.courierState) {
        a.at = a.targetSpot;
        a.route = null;
        a.routeStopLen = null;
      }
    } else if (t < a.commUntil && a.faceTargetId && agentsById.has(a.faceTargetId)) {
      // Orient toward communication partner during inter-agent handoff
      const partner = agentsById.get(a.faceTargetId);
      const dx = partner.root.position.x - a.root.position.x;
      const dz = partner.root.position.z - a.root.position.z;
      if (dx * dx + dz * dz > 0.01) {
        a.root.rotation.y = lerpAngle(a.root.rotation.y, Math.atan2(dx, dz), reducedMotion ? 1 : k);
      }
    } else if (SPOTS[a.at]) {
      a.root.rotation.y = lerpAngle(a.root.rotation.y, SPOTS[a.at].rot, reducedMotion ? 1 : k);
    }

    (a.animate ?? animateAgent)(a, t, reducedMotion ? 'static' : motion);
    applyChoreographyPoseOverlay(a, t, isWalking, rapatVisualActive);

    // Update 3D Desk Activity Ring under desk chair when working/thinking/done at desk
    const atHomeDesk = a.at === a.homeSpot && !isWalking && !a.errandState;
    const ringColor = STATUS_RING_COLORS[a.status];
    if (atHomeDesk && ringColor) {
      a.deskRing.group.visible = true;
      a.deskRing.mat.color.set(ringColor);
      a.deskRing.group.rotation.y = t * 1.3;
      const pulse = 1 + Math.sin(t * 3.6 + a.phase) * 0.045;
      a.deskRing.group.scale.set(pulse, 1, pulse);
    } else {
      a.deskRing.group.visible = false;
    }

    const headY = a.top + 2.6 * AGENT_SCALE + a.root.position.y;
    a.ind.group.position.set(a.root.position.x, headY, a.root.position.z);
    a.ind.group.quaternion.copy(camera.quaternion);
    a.ind.update(reducedMotion ? 0 : t);

    // Highlight tag border during active inter-agent communication
    if (t < a.commUntil && a.commMode) {
      a.tag.dataset.comm = a.commMode === 'send' ? 'sending' : 'receiving';
    } else if (a.tag.dataset.comm) {
      delete a.tag.dataset.comm;
    }

    const pt = projectToScreen(
      a.root.position.x,
      a.top + 3.6 * AGENT_SCALE + a.root.position.y,
      a.root.position.z,
    );
    const tagVisible = pt !== null;
    a.tag.style.display = tagVisible ? 'inline-flex' : 'none';

    // Determine active speech bubble text and show only when relevant (prevent overlapping clutter)
    const shouldShowBubble =
      a.rawStatus === 'Working' ||
      t < a.commUntil ||
      (a.agentId === 'postmaster' && rapatVisualActive) ||
      (a.rawStatus === 'Done' && a.doneSince > 0 && t - a.doneSince < 1.8) ||
      Boolean(a.errandState && a.errandState.phase === 'hold') ||
      a.agentId === hoveredAgentId;

    const activeBubbleText = shouldShowBubble
      ? (a.errandState && a.errandState.phase === 'hold'
          ? currentLang === 'id'
            ? a.errandState.id
            : a.errandState.en
          : a.bubbleText)
      : '';

    let commBadge = '';
    let commKind = '';
    if (t < a.commUntil && a.commBadgeText) {
      commBadge = a.commBadgeText;
      commKind = a.commBadgeKind;
    } else if (a.agentId === 'postmaster' && rapatVisualActive && !isWalking) {
      const pack = OFFICE_I18N[currentLang] || OFFICE_I18N.en;
      commBadge = pack.rapatBadge;
      commKind = 'rapat';
    }

    if (tagVisible) {
      const tagW = a.tag.offsetWidth || 118;
      const tagH = a.tag.offsetHeight || 24;
      visibleTags.push({
        a,
        x: pt.x,
        y: pt.y,
        w: tagW,
        h: tagH,
        activeBubbleText,
        commBadge,
        commKind,
      });
    } else {
      a.bubbleEl.style.display = 'none';
      a.commEl.style.display = 'none';
    }
  }

  // De-overlap all visible 3D agent tags cleanly in 2D screen space (generous breathing room)
  separateScreenBoxes(visibleTags, 8, 5, 118);

  // Show at most 1 highest-priority speech bubble (hovered > active working > postmaster)
  // so the deck stays calm and readable with ZERO overlapping boxes.
  const prioritizedTags = [...visibleTags].sort((u, v) => {
    const score = (it) =>
      (it.a.agentId === hoveredAgentId ? 200 : 0) +
      (it.a.rawStatus === 'Working' ? 60 : 0) +
      (it.a.agentId === 'postmaster' && rapatVisualActive ? 40 : 0) +
      (t < it.a.commUntil ? 20 : 0);
    return score(v) - score(u);
  });
  const topSpeaker = prioritizedTags.find((it) => Boolean(it.activeBubbleText)) || null;

  for (const item of visibleTags) {
    const { a, x, y, h, activeBubbleText } = item;
    setOverlayPos(a.tag, x, y);
    a.commEl.style.display = 'none';

    if (topSpeaker && topSpeaker.a.agentId === a.agentId && activeBubbleText) {
      if (a.bubbleEl.textContent !== activeBubbleText) {
        a.bubbleEl.textContent = activeBubbleText;
      }
      a.bubbleEl.style.display = 'block';
      const bw = a.bubbleEl.offsetWidth || 168;
      const bh = a.bubbleEl.offsetHeight || 32;
      // Place bubble cleanly above ALL tags that sit near its x-span so it never covers any tag
      let by = y - h - 10;
      for (const other of visibleTags) {
        if (Math.abs(other.x - x) < (other.w + bw) * 0.5 + 8) {
          by = Math.min(by, other.y - other.h - 10);
        }
      }
      by = Math.max(122 + bh, by);
      const halfW = bw * 0.5 + 12;
      const bx = Math.max(halfW, Math.min(Math.max(200, vw() - halfW), x));
      visibleBubbles.push({ a, x: bx, y: by, w: bw, h: bh });
    } else {
      a.bubbleEl.style.display = 'none';
    }
  }

  for (const b of visibleBubbles) {
    setOverlayPos(b.a.bubbleEl, b.x, b.y);
  }

  // Illuminate conference room presentation screen & 3D holographic table ring during active Rapat
  const screenGlow = rapatVisualActive ? 1 : 0;
  if (office.screen) {
    office.screen.emissiveIntensity +=
      (0.25 + screenGlow * 0.65 - office.screen.emissiveIntensity) * k;
  }
  if (office.slideMats) {
    for (const m of office.slideMats) {
      m.opacity += (screenGlow - m.opacity) * k;
    }
  }

  briefingHolo.blend += ((rapatVisualActive ? 1 : 0) - briefingHolo.blend) * k;
  if (briefingHolo.blend > 0.02) {
    briefingHolo.group.visible = true;
    const b = briefingHolo.blend;
    briefingHolo.holoAnchor.scale.setScalar(0.35 + b * 0.65);
    briefingHolo.holoAnchor.position.y = 2.25 + Math.sin(t * 2.4) * 0.16;
    briefingHolo.outerRing.rotation.z = t * 0.9;
    briefingHolo.innerRing.rotation.y = -t * 1.4;
    briefingHolo.innerRing.rotation.z = t * 0.8;
    briefingHolo.core.rotation.y = t * 2.2;
    briefingHolo.core.rotation.x = t * 1.5;
    briefingHolo.orbitGroup.rotation.y = t * 1.25;

    const pulsePhase = (t * 0.9) % 1;
    const pulseScale = 0.85 + pulsePhase * 1.45;
    briefingHolo.floorPulse.scale.set(pulseScale, pulseScale, 1);
    briefingHolo.floorPulseMat.opacity = (1 - pulsePhase) * 0.55 * b;
    briefingHolo.outerRingMat.opacity = 0.78 * b;
    briefingHolo.innerRingMat.opacity = 0.82 * b;
  } else {
    briefingHolo.group.visible = false;
  }

  if (hoveredAgentId) {
    const hovered = agentsById.get(hoveredAgentId);
    if (hovered) {
      hoverRing.position.set(hovered.root.position.x, 0, hovered.root.position.z);
      hoverRing.rotation.y = hovered.root.rotation.y;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    renderer.setAnimationLoop(null);
  } else {
    clock.getDelta();
    renderer.setAnimationLoop(renderFrame);
  }
});

renderer.setAnimationLoop(renderFrame);
window.parent.postMessage({ type: 'overseas-office-ready' }, TARGET_ORIGIN);
