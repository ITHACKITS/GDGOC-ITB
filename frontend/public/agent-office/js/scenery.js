import * as THREE from 'three';

// Everything far away, and the little things that show the ship is moving:
//  - a sky gradient (with stars at night), a sun or moon, and a horizon fog the
//    distant sea and mountains fade into
//  - a sea that runs to the horizon, under the detailed patch around the ship
//  - a ring of low-poly mountains and drifting clouds, sliding by slowly (parallax)
//  - foam streaks on the water and spray at the bow, which only show under way

const PI = Math.PI;

const SKY = {
  morning: {
    top: '#5E9BD6', mid: '#A9CDEB', horizon: '#F6D3B0', sun: '#FFE1A8', sunAt: [-0.6, 0.1], moon: false,
    mountains: ['#8293AE', '#A3B1C6'], snow: '#FFF6EE', cloud: '#FFF2E2', stars: false,
  },
  afternoon: {
    top: '#2C78C8', mid: '#6FAEE3', horizon: '#CFE8F8', sun: '#FFF7DA', sunAt: [0.35, 0.3], moon: false,
    mountains: ['#6F8BA2', '#93A9BC'], snow: '#FFFFFF', cloud: '#FFFFFF', stars: false,
  },
  evening: {
    top: '#231E4C', mid: '#6E4A7E', horizon: '#EE9467', sun: '#FF9A5C', sunAt: [0.55, 0.05], moon: false,
    mountains: ['#4D3F62', '#6B5573'], snow: '#F7C9B8', cloud: '#F3B39C', stars: false,
  },
  night: {
    top: '#040A1A', mid: '#0B1832', horizon: '#1A2B4E', sun: '#E6EDF8', sunAt: [-0.35, 0.22], moon: true,
    mountains: ['#17223A', '#1F2C47'], snow: '#AFC0DA', cloud: '#2E3D5C', stars: true,
  },
};

let seed = 1234;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function skyTexture(s) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, s.top);
  g.addColorStop(0.28, s.mid);
  g.addColorStop(0.5, s.horizon);
  g.addColorStop(1, s.horizon);
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  if (s.stars) {
    let st = 99;
    const r = () => ((st = (st * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      const y = r() * 230;
      x.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.6 * (1 - y / 260)})`;
      const size = r() > 0.92 ? 2 : 1;
      x.fillRect(r() * 512, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function jitter(geo, amount) {
  const a = geo.attributes.position.array;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i + 1] > -geo.parameters.height / 2 + 0.01) {
      a[i] += (rnd() - 0.5) * amount;
      a[i + 2] += (rnd() - 0.5) * amount;
      a[i + 1] += (rnd() - 0.5) * amount * 0.4;
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function buildMountains(world, cx, cz, waterY) {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);
  group.userData.keepColor = true;
  world.add(group);
  const far = new THREE.MeshStandardMaterial({ color: '#8293AE', roughness: 0.95, flatShading: true });
  const near = new THREE.MeshStandardMaterial({ color: '#A3B1C6', roughness: 0.95, flatShading: true });
  const snow = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8, flatShading: true });
  const N = 46;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI * 2 + (rnd() - 0.5) * 0.12;
    const r = 720 + rnd() * 320;
    const h = 16 + rnd() * 42;
    const base = h * (1.8 + rnd() * 1.1);
    const geo = jitter(new THREE.ConeGeometry(base, h, 7, 3), h * 0.12);
    const isFar = r > 880;
    const mtn = new THREE.Mesh(geo, isFar ? far : near);
    mtn.position.set(Math.cos(a) * r, waterY - 3 + h / 2, Math.sin(a) * r);
    mtn.rotation.y = rnd() * PI;
    group.add(mtn);
    if (h > 46) {
      const capH = h * 0.26;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(base * 0.27, capH, 7, 1), snow);
      cap.position.set(mtn.position.x, mtn.position.y + h / 2 - capH / 2 + 0.5, mtn.position.z);
      cap.rotation.y = mtn.rotation.y;
      group.add(cap);
    }
  }
  return { group, far, near, snow };
}

function buildClouds(world, cx, cz) {
  const group = new THREE.Group();
  group.userData.keepColor = true;
  world.add(group);
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, flatShading: true, transparent: true, opacity: 0.92 });
  const blob = new THREE.IcosahedronGeometry(1, 1);
  const clouds = [];
  for (let i = 0; i < 11; i++) {
    const c = new THREE.Group();
    const size = 10 + rnd() * 10;
    const puffs = 4 + Math.floor(rnd() * 3);
    for (let k = 0; k < puffs; k++) {
      const p = new THREE.Mesh(blob, mat);
      p.scale.set(size * (0.7 + rnd() * 0.6), size * (0.45 + rnd() * 0.3), size * (0.6 + rnd() * 0.4));
      p.position.set((k - puffs / 2) * size * 0.85, rnd() * size * 0.3, (rnd() - 0.5) * size * 0.6);
      c.add(p);
    }
    const a = -PI * 0.15 - rnd() * PI * 0.7; // mostly behind the ship, where the camera looks
    const r = 560 + rnd() * 420;
    clouds.push({ c, x0: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, y: 75 + rnd() * 55, drift: 0.6 + rnd() * 1.2 });
    group.add(c);
  }
  return { group, mat, clouds };
}

// Short pale streaks lying on the water; they flow past the hull when under way.
function buildStreaks(world, o, count) {
  const geo = new THREE.PlaneGeometry(1, 0.32).rotateX(-PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.userData.keepColor = true;
  mesh.frustumCulled = false;
  world.add(mesh);
  const items = [];
  const inHull = (x, z) => x > o.bowX - 6 && x < o.sternX + 4 && Math.abs(z - o.zc) < o.halfBeam + 3;
  while (items.length < count) {
    const x = -200 + rnd() * 330;
    const z = o.zc - 110 + rnd() * 200;
    if (inHull(x, z)) continue;
    items.push({ x, z, len: 2 + rnd() * 3.5, phase: rnd() * 6 });
  }
  return { mesh, mat, items, inHull };
}

// Spray thrown up at the bow when the ship cuts through the swell.
function buildSpray(world, count) {
  const geo = new THREE.IcosahedronGeometry(0.45, 0);
  const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.userData.keepColor = true;
  mesh.frustumCulled = false;
  world.add(mesh);
  return { mesh, mat, drops: Array.from({ length: count }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })) };
}

export function buildScenery(world, o) {
  const cx = -14;
  const cz = o.zc;
  const small = Boolean(o.small);

  // The sea beyond the detailed patch, out to the horizon fog.
  // Same finish as the sea round the ship, so where the swell has died away they match.
  const outerMat = new THREE.MeshStandardMaterial({ color: '#2585BD', roughness: 0.55, metalness: 0.08, flatShading: true });
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000).rotateX(-PI / 2), outerMat);
  outer.position.set(cx, o.waterY - 1.05, cz); // below the deepest trough of the patch
  outer.userData.keepColor = true;
  outer.receiveShadow = false;
  world.add(outer);

  const bodyMat = new THREE.MeshBasicMaterial({ color: '#FFF6DA', fog: false });
  const haloMat = new THREE.MeshBasicMaterial({ color: '#FFF6DA', fog: false, transparent: true, opacity: 0.22, depthWrite: false });
  const body = new THREE.Mesh(new THREE.SphereGeometry(42, 24, 16), bodyMat);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(95, 24, 16), haloMat);
  body.add(halo);
  body.userData.keepColor = true;
  world.add(body);

  const mountains = buildMountains(world, cx, cz, o.waterY);
  const clouds = buildClouds(world, cx, cz);
  const streaks = buildStreaks(world, o, small ? 60 : 110);
  const spray = buildSpray(world, small ? 40 : 70);

  const skies = {};
  const fog = new THREE.Fog('#CFE8F8', 380, 1700);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let lastT = null;

  function setTheme(themeId, waterColor) {
    const s = SKY[themeId] ?? SKY.night;
    skies[themeId] ??= skyTexture(s);
    fog.color.set(s.horizon);
    outerMat.color.set(waterColor);
    const [ax, ay] = s.sunAt;
    body.position.set(cx + ax * 1500, ay * 1500 + 30, cz - 1500);
    bodyMat.color.set(s.sun);
    haloMat.color.set(s.sun);
    haloMat.opacity = s.moon ? 0.12 : 0.22;
    body.scale.setScalar(s.moon ? 0.7 : 1);
    mountains.far.color.set(s.mountains[0]);
    mountains.near.color.set(s.mountains[1]);
    mountains.snow.color.set(s.snow);
    clouds.mat.color.set(s.cloud);
    clouds.mat.opacity = s.stars ? 0.55 : 0.92;
    return { background: skies[themeId], fog };
  }

  function update(t, travel, speed, reduced) {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const k = Math.min(1, speed / 16);

    // Far things slide by slowly; near things quickly.
    mountains.group.rotation.y = -travel * 0.00009;
    for (const cl of clouds.clouds) {
      const span = 1800;
      const x = ((((cl.x0 + (reduced ? 0 : t) * cl.drift + travel * 0.22 + 900) % span) + span) % span) - 900;
      cl.c.position.set(x, cl.y, cl.z);
    }

    // Foam streaks ride the water astern, stretched and brighter with speed.
    streaks.mat.opacity = 0.06 + 0.5 * k;
    streaks.items.forEach((it, i) => {
      it.x += speed * dt;
      if (it.x > 135) it.x -= 340;
      const hide = streaks.inHull(it.x, it.z);
      const len = (it.len + speed * 0.35) * (hide ? 0 : 1);
      v.set(it.x, o.waterY + 0.55 + o.waveAt(it.x, it.z, reduced ? 0 : t, travel), it.z);
      sc.set(Math.max(0.001, len), 1, 1 + 0.4 * Math.sin(t + it.phase));
      m4.compose(v, q.identity(), sc);
      streaks.mesh.setMatrixAt(i, m4);
    });
    streaks.mesh.instanceMatrix.needsUpdate = true;

    // Bow spray: new drops in proportion to speed, thrown out to both sides.
    const spawn = reduced ? 0 : speed * dt * 4.5;
    let budget = spawn + (rnd() < spawn % 1 ? 1 : 0);
    spray.drops.forEach((d, i) => {
      if (d.life <= 0 && budget >= 1) {
        budget -= 1;
        const side = rnd() < 0.5 ? -1 : 1;
        d.life = 0.9 + rnd() * 0.5;
        d.x = o.bowX + 4 + rnd() * 6;
        d.y = o.waterY + 0.8;
        d.z = o.zc + side * (1 + rnd() * 4);
        d.vx = 2 + rnd() * 4;
        d.vy = 5 + rnd() * 6 * (0.5 + k);
        d.vz = side * (4 + rnd() * 6);
      }
      if (d.life > 0) {
        d.life -= dt;
        d.vy -= 18 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
      }
      const s = d.life > 0 && d.y > o.waterY - 0.5 ? 0.6 + d.life * 0.8 : 0;
      v.set(d.x, d.y, d.z);
      sc.setScalar(Math.max(0.0001, s));
      m4.compose(v, q.identity(), sc);
      spray.mesh.setMatrixAt(i, m4);
    });
    spray.mesh.instanceMatrix.needsUpdate = true;
  }

  return { setTheme, update };
}
