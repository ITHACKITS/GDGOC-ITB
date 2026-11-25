import * as THREE from 'three';

// Realistic atmospheric sky dome (GLSL Rayleigh/Mie scattering + twinkling stars),
// sculpted multi-octave fBM coastal mountain chains with elevation vertex colors,
// smooth volumetric cloud strata, organic sea-foam whitecaps, and bow spray.

const PI = Math.PI;

export const SKY = {
  morning: {
    top: '#2E6CB0',
    mid: '#7EB7E2',
    horizon: '#F5CDA8',
    glow: '#FFDCA6',
    sun: '#FFF2CC',
    sunDir: [-0.48, 0.17, -0.86],
    moon: false,
    stars: 0.0,
    mtnLow: '#4B637A',
    mtnMid: '#6E859C',
    mtnHigh: '#A9B9C8',
    snow: '#FFF7EE',
    cloudTop: '#FFF6EB',
    cloudBot: '#C9D6E4',
    cloudOpacity: 0.88,
    seaDeep: '#103B5E',
    seaMid: '#1C6A99',
    seaScatter: '#2FA3A8',
    seaSpec: '#FFE5B4',
    fog: '#DFC9B5',
  },
  afternoon: {
    top: '#1858A8',
    mid: '#5299DA',
    horizon: '#C6E2F5',
    glow: '#EAF5FF',
    sun: '#FFFBE6',
    sunDir: [0.34, 0.38, -0.86],
    moon: false,
    stars: 0.0,
    mtnLow: '#3D5D73',
    mtnMid: '#5E8096',
    mtnHigh: '#97B0C2',
    snow: '#F8FBFF',
    cloudTop: '#FFFFFF',
    cloudBot: '#B8CDE0',
    cloudOpacity: 0.9,
    seaDeep: '#0B355C',
    seaMid: '#166CA3',
    seaScatter: '#28A6B8',
    seaSpec: '#FFF8DF',
    fog: '#BBD9EE',
  },
  evening: {
    top: '#141736',
    mid: '#4C3B68',
    horizon: '#E3845A',
    glow: '#FFA66B',
    sun: '#FFB26E',
    sunDir: [0.46, 0.08, -0.88],
    moon: false,
    stars: 0.18,
    mtnLow: '#23203A',
    mtnMid: '#3C3252',
    mtnHigh: '#6D546E',
    snow: '#EABBA8',
    cloudTop: '#F4AE8F',
    cloudBot: '#4A3A5B',
    cloudOpacity: 0.84,
    seaDeep: '#0F1830',
    seaMid: '#243456',
    seaScatter: '#4C5A76',
    seaSpec: '#FFA866',
    fog: '#A66C66',
  },
  night: {
    top: '#040917',
    mid: '#0B1730',
    horizon: '#1A2D4F',
    glow: '#35507A',
    sun: '#E5EEFC',
    sunDir: [-0.34, 0.26, -0.9],
    moon: true,
    stars: 1.0,
    mtnLow: '#0D1628',
    mtnMid: '#16243D',
    mtnHigh: '#273A5C',
    snow: '#8DA5C7',
    cloudTop: '#2D4164',
    cloudBot: '#101B32',
    cloudOpacity: 0.56,
    seaDeep: '#050C1C',
    seaMid: '#0D213D',
    seaScatter: '#1A4566',
    seaSpec: '#B8D2F2',
    fog: '#152542',
  },
};

let seed = 1234;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Deterministic 2D value noise + fBM for sculpted organic mountain chains
function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function ridgeFbm(x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = noise2(x * freq, y * freq);
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += ridge * ridge * amp;
    norm += amp;
    freq *= 2.05;
    amp *= 0.48;
  }
  return sum / norm;
}

// ---------------------------------------------------------------------------
// 1. Atmospheric GLSL Sky Dome (Rayleigh/Mie gradient, sun/moon aureole, stars)
// ---------------------------------------------------------------------------
function buildSkyDome(world, cx, cz) {
  const uniforms = {
    uTop: { value: new THREE.Color(SKY.night.top) },
    uMid: { value: new THREE.Color(SKY.night.mid) },
    uHorizon: { value: new THREE.Color(SKY.night.horizon) },
    uGlow: { value: new THREE.Color(SKY.night.glow) },
    uSunColor: { value: new THREE.Color(SKY.night.sun) },
    uSunDir: { value: new THREE.Vector3(...SKY.night.sunDir).normalize() },
    uStars: { value: 1.0 },
    uMoon: { value: 1.0 },
    uTime: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uStars;
      uniform float uMoon;
      uniform float uTime;
      varying vec3 vDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Smooth atmospheric Rayleigh gradient
        vec3 col = mix(uHorizon, uMid, pow(h, 0.48));
        col = mix(col, uTop, smoothstep(0.18, 0.85, h));

        // Subtle warm/cool horizon haze band
        float horizonBand = exp(-abs(d.y) * 9.5);
        col = mix(col, uGlow, horizonBand * 0.38);

        // Solar / lunar Mie forward scattering + crisp celestial disc
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float mieWide = pow(sunDot, 5.0) * (uMoon > 0.5 ? 0.14 : 0.36);
        float mieTight = pow(sunDot, 42.0) * (uMoon > 0.5 ? 0.32 : 0.65);
        float discRadius = uMoon > 0.5 ? 0.99915 : 0.9986;
        float disc = smoothstep(discRadius - 0.0005, discRadius + 0.0003, sunDot);
        col += uGlow * mieWide + uSunColor * (mieTight + disc * 1.15);

        // Crisp procedural twinkling starfield at dusk/night
        if (uStars > 0.01 && d.y > 0.04) {
          vec3 cell = floor(d * 210.0);
          float r = hash3(cell);
          if (r > 0.9935) {
            vec3 center = normalize((cell + 0.5) / 210.0);
            float dist = length(d - center) * 210.0;
            float starCore = smoothstep(0.42, 0.04, dist);
            float twinkle = 0.65 + 0.35 * sin(uTime * (1.8 + fract(r * 97.0) * 3.0) + r * 60.0);
            float fade = smoothstep(0.04, 0.25, d.y);
            col += vec3(0.86, 0.92, 1.0) * starCore * twinkle * fade * uStars * 0.95;
          }
        }

        // Below horizon smoothly matches horizon fog
        if (d.y < 0.0) {
          col = mix(uHorizon, uMid * 0.55, clamp(-d.y * 2.5, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 36, 24), mat);
  dome.position.set(cx, 0, cz);
  dome.userData.keepColor = true;
  dome.frustumCulled = false;
  world.add(dome);
  return { dome, uniforms };
}

// ---------------------------------------------------------------------------
// 2. Sculpted Multi-Octave fBM Coastal Mountain Chains (Zero Cones!)
// ---------------------------------------------------------------------------
function buildMountainRing(radius, thickness, maxHeight, segAngle, segDepth, seedOffset) {
  const geo = new THREE.PlaneGeometry(1, 1, segAngle, segDepth);
  const pos = geo.attributes.position.array;
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const elevs = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const colIdx = i % (segAngle + 1);
    const rowIdx = Math.floor(i / (segAngle + 1));
    const u = colIdx / segAngle; // 0..1 around full 360 deg ring
    const v = rowIdx / segDepth; // 0 (inner water edge) .. 1 (outer back edge)
    const angle = u * PI * 2;

    // Cross-section profile: rises steeply from coast, crests at v=0.45, tapers behind
    const profile = Math.sin(v * PI);
    const nx = Math.cos(angle) * 2.8 + seedOffset;
    const nz = Math.sin(angle) * 2.8 + seedOffset * 0.7;

    // Combine broad massif clusters with jagged alpine ridge detail
    const massif = 0.22 + 0.78 * Math.pow(noise2(nx * 1.15, nz * 1.15), 1.25);
    const detail = ridgeFbm(nx * 2.6, nz * 2.6, 4);
    const gapMask = Math.max(0, Math.min(1, (noise2(nx * 0.75 + 11.3, nz * 0.75 - 4.7) - 0.18) * 1.7));
    const h = profile * massif * detail * gapMask * maxHeight;

    const r = radius + (v - 0.5) * thickness + (detail - 0.5) * thickness * 0.18;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = h - 3.5;

    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    elevs[i] = Math.max(0, Math.min(1, h / Math.max(1, maxHeight * 0.72)));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return { geo, elevs };
}

function tintMountainColors(ring, lowHex, midHex, highHex, snowHex) {
  const cLow = new THREE.Color(lowHex);
  const cMid = new THREE.Color(midHex);
  const cHigh = new THREE.Color(highHex);
  const cSnow = new THREE.Color(snowHex);
  const tmp = new THREE.Color();
  const colArr = ring.geo.attributes.color.array;
  const elevs = ring.elevs;

  for (let i = 0; i < elevs.length; i++) {
    const e = elevs[i];
    if (e < 0.42) {
      tmp.copy(cLow).lerp(cMid, e / 0.42);
    } else if (e < 0.78) {
      tmp.copy(cMid).lerp(cHigh, (e - 0.42) / 0.36);
    } else {
      tmp.copy(cHigh).lerp(cSnow, Math.min(1, (e - 0.78) / 0.22));
    }
    colArr[i * 3] = tmp.r;
    colArr[i * 3 + 1] = tmp.g;
    colArr[i * 3 + 2] = tmp.b;
  }
  ring.geo.attributes.color.needsUpdate = true;
}

function buildMountains(world, cx, cz, waterY, small) {
  const group = new THREE.Group();
  group.position.set(cx, waterY, cz);
  group.userData.keepColor = true;
  world.add(group);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: false,
    side: THREE.DoubleSide,
  });

  // Two overlapping parallax coastal mountain ranges (near foothills + far alpine peaks)
  const nearRing = buildMountainRing(840, 170, 58, small ? 120 : 180, small ? 10 : 14, 3.7);
  const farRing = buildMountainRing(1120, 220, 108, small ? 120 : 180, small ? 10 : 14, 17.4);

  const nearMesh = new THREE.Mesh(nearRing.geo, mat);
  nearMesh.userData.keepColor = true;
  group.add(nearMesh);

  const farMesh = new THREE.Mesh(farRing.geo, mat);
  farMesh.userData.keepColor = true;
  group.add(farMesh);

  return { group, nearRing, farRing, mat };
}

// ---------------------------------------------------------------------------
// 3. Soft Layered Atmospheric Cloud Strata (Smooth shaded + top/bottom tint)
// ---------------------------------------------------------------------------
function buildClouds(world, cx, cz) {
  const group = new THREE.Group();
  group.userData.keepColor = true;
  world.add(group);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });

  // Shared smooth cloud puff geometry with top/bottom gradient attribute
  const puffGeo = new THREE.SphereGeometry(1, 14, 10);
  const pPos = puffGeo.attributes.position.array;
  const pCol = new Float32Array(puffGeo.attributes.position.count * 3);
  const pHeight = new Float32Array(puffGeo.attributes.position.count);
  for (let i = 0; i < puffGeo.attributes.position.count; i++) {
    // Flatten underside slightly like real cumulus clouds
    const y = pPos[i * 3 + 1];
    if (y < 0) pPos[i * 3 + 1] = y * 0.55;
    pHeight[i] = Math.max(0, Math.min(1, (y + 0.65) / 1.65));
  }
  puffGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  puffGeo.computeVertexNormals();

  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    const size = 14 + rnd() * 16;
    const puffs = 5 + Math.floor(rnd() * 4);
    for (let k = 0; k < puffs; k++) {
      const p = new THREE.Mesh(puffGeo, mat);
      const t = puffs > 1 ? k / (puffs - 1) - 0.5 : 0;
      const arch = 1 - Math.abs(t) * 1.15;
      p.scale.set(
        size * (0.9 + rnd() * 0.65),
        size * (0.28 + arch * 0.28 + rnd() * 0.14),
        size * (0.58 + rnd() * 0.35),
      );
      p.position.set(
        t * size * 3.1 + (rnd() - 0.5) * size * 0.4,
        arch * size * 0.25 + rnd() * size * 0.15,
        (rnd() - 0.5) * size * 0.85,
      );
      c.add(p);
    }
    const a = -PI * 0.12 - rnd() * PI * 0.76;
    const r = 640 + rnd() * 520;
    clouds.push({
      c,
      x0: cx + Math.cos(a) * r,
      z: cz + Math.sin(a) * r,
      y: 95 + rnd() * 75,
      drift: 0.7 + rnd() * 1.4,
    });
    group.add(c);
  }

  return { group, mat, puffGeo, pHeight, clouds };
}

function tintClouds(clouds, topHex, botHex, opacity) {
  const cTop = new THREE.Color(topHex);
  const cBot = new THREE.Color(botHex);
  const tmp = new THREE.Color();
  const arr = clouds.puffGeo.attributes.color.array;
  for (let i = 0; i < clouds.pHeight.length; i++) {
    tmp.copy(cBot).lerp(cTop, clouds.pHeight[i]);
    arr[i * 3] = tmp.r;
    arr[i * 3 + 1] = tmp.g;
    arr[i * 3 + 2] = tmp.b;
  }
  clouds.puffGeo.attributes.color.needsUpdate = true;
  clouds.mat.opacity = opacity;
}

// ---------------------------------------------------------------------------
// 4. Organic Sea-Foam Whitecaps (replaces straight white dashes!)
// ---------------------------------------------------------------------------
function foamPatchTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 128, 64);

  // Soft wispy organic foam crest built from overlapping radial puffs
  const blobs = [
    [64, 32, 46, 16, 0.36],
    [44, 30, 28, 12, 0.42],
    [84, 34, 26, 11, 0.38],
    [58, 28, 18, 9, 0.55],
    [74, 33, 16, 8, 0.48],
    [32, 34, 14, 7, 0.3],
    [98, 30, 13, 6, 0.28],
  ];
  for (const [bx, by, rx, ry, alpha] of blobs) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
    grad.addColorStop(0, `rgba(245, 250, 255, ${alpha})`);
    grad.addColorStop(0.55, `rgba(225, 240, 252, ${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(225, 240, 252, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFoamWhitecaps(world, o, count) {
  const geo = new THREE.PlaneGeometry(1, 0.52).rotateX(-PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: foamPatchTexture(),
    color: '#EAF4FF',
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.userData.keepColor = true;
  mesh.frustumCulled = false;
  world.add(mesh);
  const items = [];
  const inHull = (x, z) => x > o.bowX - 7 && x < o.sternX + 5 && Math.abs(z - o.zc) < o.halfBeam + 4;
  while (items.length < count) {
    const x = -220 + rnd() * 380;
    const z = o.zc - 130 + rnd() * 240;
    if (inHull(x, z)) continue;
    items.push({
      x,
      z,
      len: 4.5 + rnd() * 6.5,
      rot: (rnd() - 0.5) * 0.32,
      phase: rnd() * 6.28,
    });
  }
  return { mesh, mat, items, inHull };
}

// Bow spray thrown up as the hull slices through swell.
function buildSpray(world, count) {
  const geo = new THREE.SphereGeometry(0.42, 6, 5);
  const mat = new THREE.MeshBasicMaterial({ color: '#F0F6FC', transparent: true, opacity: 0.78, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.userData.keepColor = true;
  mesh.frustumCulled = false;
  world.add(mesh);
  return {
    mesh,
    mat,
    drops: Array.from({ length: count }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })),
  };
}

export function buildScenery(world, o) {
  const cx = -14;
  const cz = o.zc;
  const small = Boolean(o.small);

  const skyDome = buildSkyDome(world, cx, cz);
  const mountains = buildMountains(world, cx, cz, o.waterY, small);
  const clouds = buildClouds(world, cx, cz);
  const foamCaps = buildFoamWhitecaps(world, o, small ? 48 : 85);
  const spray = buildSpray(world, small ? 40 : 72);

  // Far outer ocean ring seamlessly matching the shader ocean out to horizon fog
  const outerMat = new THREE.MeshStandardMaterial({
    color: SKY.night.seaDeep,
    roughness: 0.35,
    metalness: 0.18,
  });
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(7600, 7600).rotateX(-PI / 2), outerMat);
  outer.position.set(cx, o.waterY - 1.35, cz);
  outer.userData.keepColor = true;
  outer.receiveShadow = false;
  world.add(outer);

  const fog = new THREE.FogExp2(SKY.night.fog, 0.00072);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let lastT = null;

  function setTheme(themeId) {
    const s = SKY[themeId] ?? SKY.night;

    // Sky dome uniforms
    skyDome.uniforms.uTop.value.set(s.top);
    skyDome.uniforms.uMid.value.set(s.mid);
    skyDome.uniforms.uHorizon.value.set(s.horizon);
    skyDome.uniforms.uGlow.value.set(s.glow);
    skyDome.uniforms.uSunColor.value.set(s.sun);
    skyDome.uniforms.uSunDir.value.set(...s.sunDir).normalize();
    skyDome.uniforms.uStars.value = s.stars;
    skyDome.uniforms.uMoon.value = s.moon ? 1.0 : 0.0;

    // Atmospheric fog & distant sea floor
    fog.color.set(s.fog);
    fog.density = themeId === 'night' ? 0.00072 : themeId === 'evening' ? 0.00068 : 0.00056;
    outerMat.color.set(s.seaDeep);

    // Sculpted mountain vertex-color elevation shading
    tintMountainColors(mountains.nearRing, s.mtnLow, s.mtnMid, s.mtnHigh, s.snow);
    tintMountainColors(mountains.farRing, s.mtnLow, s.mtnMid, s.mtnHigh, s.snow);

    // Soft clouds & foam tint
    tintClouds(clouds, s.cloudTop, s.cloudBot, s.cloudOpacity);
    foamCaps.mat.color.set(s.moon ? '#B6CDE6' : '#F4F8FC');

    return { background: null, fog, palette: s };
  }

  function update(t, travel, speed, reduced) {
    const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const k = Math.min(1, speed / 16);

    skyDome.uniforms.uTime.value = reduced ? 0 : t;

    // Slow parallax drift on distant mountains & clouds
    mountains.group.rotation.y = -travel * 0.00008;
    for (const cl of clouds.clouds) {
      const span = 2100;
      const x = ((((cl.x0 + (reduced ? 0 : t) * cl.drift + travel * 0.18 + 1050) % span) + span) % span) - 1050;
      cl.c.position.set(x, cl.y, cl.z);
    }

    // Organic sea-foam whitecaps riding the swell crests
    foamCaps.mat.opacity = 0.14 + 0.34 * k;
    foamCaps.items.forEach((it, i) => {
      if (!reduced) {
        it.x += (speed * 0.92 + 1.2) * dt;
        if (it.x > 160) it.x -= 380;
      }
      const hide = foamCaps.inHull(it.x, it.z);
      const pulse = 0.65 + 0.35 * Math.sin((reduced ? 0 : t) * 1.4 + it.phase);
      const len = (it.len + speed * 0.25) * pulse * (hide ? 0 : 1);
      const wy = o.waveAt(it.x, it.z, reduced ? 0 : t, travel);
      v.set(it.x, o.waterY + 0.36 + wy, it.z);
      q.setFromAxisAngle(yAxis, it.rot);
      sc.set(Math.max(0.001, len), 1, Math.max(0.001, len * 0.42));
      m4.compose(v, q, sc);
      foamCaps.mesh.setMatrixAt(i, m4);
    });
    foamCaps.mesh.instanceMatrix.needsUpdate = true;

    // Bow spray
    const spawn = reduced ? 0 : speed * dt * 4.5;
    let budget = spawn + (rnd() < spawn % 1 ? 1 : 0);
    spray.drops.forEach((d, i) => {
      if (d.life <= 0 && budget >= 1) {
        budget -= 1;
        const side = rnd() < 0.5 ? -1 : 1;
        d.life = 0.85 + rnd() * 0.5;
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
      const s = d.life > 0 && d.y > o.waterY - 0.5 ? 0.55 + d.life * 0.75 : 0;
      v.set(d.x, d.y, d.z);
      sc.setScalar(Math.max(0.0001, s));
      m4.compose(v, q.identity(), sc);
      spray.mesh.setMatrixAt(i, m4);
    });
    spray.mesh.instanceMatrix.needsUpdate = true;
  }

  return { setTheme, update };
}
