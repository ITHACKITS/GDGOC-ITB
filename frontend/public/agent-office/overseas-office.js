import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ROLES, buildAgent, animateAgent, buildStatusIndicator } from './js/agents.js';
import { buildGraph, makeRoute, routeBetween, routeAt } from './js/nav.js';
import { buildOffice3, officeMap } from './js/office-v3.js';
import { applyTheme } from './js/themes.js';

const AGENT_SCALE = 0.6;
const WALK_SPEED = 11.5;

const THEME_MAP = {
  morning: 'studio',
  afternoon: 'glass',
  evening: 'neon',
  night: 'night',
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

const OFFICE_I18N = {
  en: {
    hint: 'Drag to orbit · Scroll to zoom · Click an agent to inspect',
    inspectPrefix: 'Inspect',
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

// Transparent WebGL renderer so the hopping pixel-ASCII frogs behind the iframe shine right through
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  premultipliedAlpha: true,
});
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SMALL ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sceneEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = null;
scene.fog = null;

const camera = new THREE.PerspectiveCamera(30, vw() / Math.max(1, vh()), 1, 1200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(-5, 0, -4);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.3;
controls.minPolarAngle = 0.25;
controls.minDistance = 28;
controls.maxDistance = 260;

// Exact Agent Office studio lighting rig
const hemi = new THREE.HemisphereLight(0xfff1dd, 0xb49a80, 1.0);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xffe2bf, 1.9);
key.position.set(55, 95, 70);
key.castShadow = true;
key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048);
Object.assign(key.shadow.camera, {
  left: -75,
  right: 75,
  top: 75,
  bottom: -75,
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

// Build exact Private Offices layout ("offices") matching C:\Users\arya4\claude-code-setup
const MAP = officeMap('offices');
const { NODES, EDGES, SPOTS } = MAP;
const adj = buildGraph(NODES, EDGES);
const officeRoot = new THREE.Group();
scene.add(officeRoot);
const office = buildOffice3(officeRoot, MAP);

// Remove the infinite -400..400 outer ground plane so ONLY the 3D office diorama floats over the frogs
for (let i = officeRoot.children.length - 1; i >= 0; i--) {
  const child = officeRoot.children[i];
  if (child.isMesh && child.geometry?.parameters?.width > 200) {
    officeRoot.remove(child);
    child.geometry.dispose();
    if (child.material?.map) child.material.map.dispose();
    child.material?.dispose?.();
  }
}

// Add a crisp cutaway diorama plinth directly under the exact office footprint
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(92.5, 1.2, 58),
  new THREE.MeshStandardMaterial({ color: '#6E5B48', roughness: 0.85, metalness: 0.05 }),
);
plinth.position.set(-5.25, -0.62, -4.5);
plinth.receiveShadow = true;
officeRoot.add(plinth);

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
scene.add(hoverRing);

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

const agents = OVERSEAS_AGENTS.map((spec) => {
  const role = roleById.get(spec.roleId);
  const a = buildAgent(role, 'classic');
  a.agentId = spec.agentId;
  a.displayName = spec.displayName;
  a.tabLabel = spec.tabLabel;
  a.root.scale.setScalar(AGENT_SCALE);
  a.top *= AGENT_SCALE;
  a.homeSpot = 'home_' + role.id;
  a.meetingSpot = role.id === 'manager' ? 'stage' : 'seat_' + role.id;
  a.at = a.homeSpot;

  const sp = SPOTS[a.homeSpot];
  a.root.position.set(sp.p[0], 0, sp.p[1]);
  a.root.rotation.y = sp.rot;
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

  scene.add(a.root);
  clickableRoots.push(a.root);

  a.ind = buildStatusIndicator();
  a.ind.group.userData.keepColor = true;
  a.ind.group.scale.setScalar(AGENT_SCALE);
  a.ind.set('idle');
  scene.add(a.ind.group);

  a.status = 'idle';
  a.motion = 'idle';
  a.route = null;
  a.s = 0;
  a.targetSpot = a.homeSpot;
  a.bubbleText = '';

  const tagBtn = document.createElement('button');
  tagBtn.type = 'button';
  tagBtn.className = 'agent-tag';
  tagBtn.dataset.agentId = spec.agentId;
  tagBtn.dataset.status = 'idle';
  tagBtn.setAttribute('aria-label', `Inspect ${spec.displayName} (${spec.tabLabel})`);
  tagBtn.innerHTML = `<span class="agent-tag__dot"></span><span class="agent-tag__name">${spec.displayName}</span><span class="agent-tag__role">${spec.tabLabel}</span>`;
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
  applyTheme(THREE, { scene, hemi, key, win, root: officeRoot }, officeThemeId);
  scene.background = null;
  scene.fog = null;
  document.body.classList.toggle('dark', next === 'evening' || next === 'night');
}

syncTheme('night');

// Office state synchronization from parent React wrapper
let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let meetingActive = false;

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

function sendAgentToSpot(a, spotId) {
  if (!SPOTS[spotId]) return;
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
  lastOfficeState = officeState;
  meetingActive = Boolean(officeState.meetingActive);

  for (const a of agents) {
    const st = officeState.agents[a.agentId];
    const mapped = mapAgentStatus(a.agentId, st);
    a.status = mapped.ind;
    a.motion = mapped.motion;
    a.ind.set(a.status);
    a.tag.dataset.status = a.status;

    const rawBubble =
      a.agentId === 'postmaster'
        ? officeState.leaderBubble || st?.bubble || ''
        : st?.bubble || (st?.status === 'Working' && st?.tool ? `Running ${st.tool}` : '');
    const bubble = localizeBubble(rawBubble, currentLang);

    if (bubble !== a.bubbleText) {
      a.bubbleText = bubble;
      a.bubbleEl.textContent = bubble;
    }

    // Briefing choreography: walk to conference room during active meeting; return to desk once working/done
    const shouldMeet = meetingActive && (a.agentId === 'postmaster' || st?.status === 'Waiting');
    const desiredSpot = shouldMeet ? a.meetingSpot : a.homeSpot;
    sendAgentToSpot(a, desiredSpot);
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
const BASE_OFF = new THREE.Vector3(24, 70, 92);
const PORTRAIT_OFF = new THREE.Vector3(80, 100, -12);

function resize() {
  const w = Math.max(1, vw());
  const h = Math.max(1, vh());
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = 30;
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

window.addEventListener('resize', resize);
resize();

// 3D -> 2D tag projection
const projVec = new THREE.Vector3();
function placeOverlay(el, x, y, z, offsetY = 0) {
  projVec.set(x, y, z).project(camera);
  if (projVec.z > 1) return false;
  const px = (projVec.x * 0.5 + 0.5) * vw();
  const py = (-projVec.y * 0.5 + 0.5) * vh() + offsetY;
  el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
  return true;
}

const lerpAngle = (a, b, k) =>
  a + ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * k;

const clock = new THREE.Clock();

function renderFrame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const k = 1 - Math.exp(-dt * 9);

  for (const a of agents) {
    let motion = a.motion;

    if (!reducedMotion && a.route) {
      a.s = Math.min(a.route.len, a.s + WALK_SPEED * dt);
      const p = routeAt(a.route, a.s);
      a.root.position.x = p.x;
      a.root.position.z = p.z;
      if (p.dx * p.dx + p.dz * p.dz > 0.0001) {
        a.root.rotation.y = lerpAngle(a.root.rotation.y, Math.atan2(p.dx, p.dz), k);
      }
      motion = 'walk';
      if (a.s >= a.route.len) {
        a.at = a.targetSpot;
        a.route = null;
      }
    } else if (SPOTS[a.at]) {
      a.root.rotation.y = lerpAngle(a.root.rotation.y, SPOTS[a.at].rot, reducedMotion ? 1 : k);
    }

    animateAgent(a, t, reducedMotion ? 'static' : motion);

    const headY = a.top + 2.6 * AGENT_SCALE + a.root.position.y;
    a.ind.group.position.set(a.root.position.x, headY, a.root.position.z);
    a.ind.group.quaternion.copy(camera.quaternion);
    a.ind.update(reducedMotion ? 0 : t);

    const tagVisible = placeOverlay(
      a.tag,
      a.root.position.x,
      a.top + 5.2 * AGENT_SCALE + a.root.position.y,
      a.root.position.z,
    );
    a.tag.style.display = tagVisible ? 'inline-flex' : 'none';

    if (a.bubbleText && tagVisible) {
      const bubbleVisible = placeOverlay(
        a.bubbleEl,
        a.root.position.x,
        a.top + 5.2 * AGENT_SCALE + a.root.position.y,
        a.root.position.z,
        -34,
      );
      a.bubbleEl.style.display = bubbleVisible ? 'block' : 'none';
    } else {
      a.bubbleEl.style.display = 'none';
    }
  }

  // Illuminate conference room presentation screen during active briefing
  const screenGlow = meetingActive ? 1 : 0;
  if (office.screen) {
    office.screen.emissiveIntensity +=
      (0.25 + screenGlow * 0.55 - office.screen.emissiveIntensity) * k;
  }
  if (office.slideMats) {
    for (const m of office.slideMats) {
      m.opacity += (screenGlow - m.opacity) * k;
    }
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
