import * as THREE from 'three';

// Authentic high-DPI country flag textures and multi-harmonic wind cloth physics
// for both the galleon (stern ensign, courtesy flag, mast burgees) and every island flagpole.

const PI = Math.PI;
const textureCache = new Map();

function drawStar(ctx, cx, cy, outerR, innerR, points = 5, rotation = -PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotation + (i * PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawUnionJack(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Navy field
  ctx.fillStyle = '#012169';
  ctx.fillRect(x, y, w, h);

  // White saltire (St Andrew)
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.min(w, h) * 0.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.stroke();

  // Red diagonal saltire (St Patrick, counterchanged half-width)
  ctx.strokeStyle = '#C8102E';
  ctx.lineWidth = Math.min(w, h) * 0.085;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.stroke();

  // White fimbriation for St George cross
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x + w * 0.4, y, w * 0.2, h);
  ctx.fillRect(x, y + h * 0.34, w, h * 0.32);

  // Red St George cross
  ctx.fillStyle = '#C8102E';
  ctx.fillRect(x + w * 0.44, y, w * 0.12, h);
  ctx.fillRect(x, y + h * 0.4, w, h * 0.2);

  ctx.restore();
}

function drawCountryArtwork(ctx, code, W, H) {
  const cc = String(code || 'ID').trim().toUpperCase();

  if (cc === 'ID') {
    // Sang Merah Putih
    ctx.fillStyle = '#CE1126';
    ctx.fillRect(0, 0, W, H * 0.5);
    ctx.fillStyle = '#FBF9F5';
    ctx.fillRect(0, H * 0.5, W, H * 0.5);
    return;
  }

  if (cc === 'US') {
    const stripeH = H / 13;
    for (let i = 0; i < 13; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#B22234' : '#FFFFFF';
      ctx.fillRect(0, i * stripeH, W, stripeH + 0.5);
    }
    const cw = W * 0.4;
    const ch = stripeH * 7;
    ctx.fillStyle = '#3C3B6E';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#FFFFFF';
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      const cols = r % 2 === 0 ? 6 : 5;
      const y = ((r + 0.85) / (rows + 0.7)) * ch;
      for (let c = 0; c < cols; c++) {
        const x =
          r % 2 === 0
            ? ((c + 0.65) / 6.3) * cw
            : ((c + 1.15) / 6.3) * cw;
        drawStar(ctx, x, y, H * 0.025, H * 0.01, 5);
        ctx.fill();
      }
    }
    return;
  }

  if (cc === 'GB' || cc === 'UK') {
    drawUnionJack(ctx, 0, 0, W, H);
    return;
  }

  if (cc === 'JP') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#BC002D';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.5, H * 0.3, 0, PI * 2);
    ctx.fill();
    return;
  }

  if (cc === 'AU') {
    ctx.fillStyle = '#012169';
    ctx.fillRect(0, 0, W, H);
    drawUnionJack(ctx, 0, 0, W * 0.5, H * 0.5);
    ctx.fillStyle = '#FFFFFF';
    // Commonwealth 7-pointed star
    drawStar(ctx, W * 0.25, H * 0.74, H * 0.145, H * 0.062, 7);
    ctx.fill();
    // Southern Cross
    const stars = [
      [0.75, 0.2, 0.062, 7],
      [0.64, 0.44, 0.062, 7],
      [0.86, 0.39, 0.062, 7],
      [0.75, 0.82, 0.062, 7],
      [0.8, 0.54, 0.036, 5],
    ];
    for (const [sx, sy, sr, pts] of stars) {
      drawStar(ctx, W * sx, H * sy, H * sr, H * sr * 0.44, pts);
      ctx.fill();
    }
    return;
  }

  if (cc === 'NZ') {
    ctx.fillStyle = '#012169';
    ctx.fillRect(0, 0, W, H);
    drawUnionJack(ctx, 0, 0, W * 0.5, H * 0.5);
    const stars = [
      [0.76, 0.2, 0.062],
      [0.65, 0.45, 0.056],
      [0.86, 0.4, 0.054],
      [0.76, 0.8, 0.068],
    ];
    for (const [sx, sy, sr] of stars) {
      drawStar(ctx, W * sx, H * sy, H * sr, H * sr * 0.42, 5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      drawStar(ctx, W * sx, H * sy, H * sr * 0.72, H * sr * 0.3, 5);
      ctx.fillStyle = '#CC142B';
      ctx.fill();
    }
    return;
  }

  if (cc === 'DE') {
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, W, H / 3);
    ctx.fillStyle = '#DD0000';
    ctx.fillRect(0, H / 3, W, H / 3);
    ctx.fillStyle = '#FFCE00';
    ctx.fillRect(0, (2 * H) / 3, W, H / 3);
    return;
  }

  if (cc === 'HU') {
    ctx.fillStyle = '#CD2A3E';
    ctx.fillRect(0, 0, W, H / 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, H / 3, W, H / 3);
    ctx.fillStyle = '#436F4D';
    ctx.fillRect(0, (2 * H) / 3, W, H / 3);
    return;
  }

  if (cc === 'TR') {
    ctx.fillStyle = '#E30A17';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(W * 0.36, H * 0.5, H * 0.25, 0, PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E30A17';
    ctx.beginPath();
    ctx.arc(W * 0.415, H * 0.5, H * 0.2, 0, PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawStar(ctx, W * 0.58, H * 0.5, H * 0.115, H * 0.045, 5, -PI / 10);
    ctx.fill();
    return;
  }

  if (cc === 'EU') {
    ctx.fillStyle = '#003399';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#FFCC00';
    const ringR = H * 0.33;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2 - PI / 2;
      drawStar(ctx, W * 0.5 + Math.cos(a) * ringR, H * 0.5 + Math.sin(a) * ringR, H * 0.055, H * 0.022, 5);
      ctx.fill();
    }
    return;
  }

  if (cc === 'KR') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    const cx = W * 0.5;
    const cy = H * 0.5;
    const r = H * 0.24;
    // Taegeuk
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.58);
    ctx.fillStyle = '#CD2E3A';
    ctx.beginPath();
    ctx.arc(0, 0, r, PI, 0);
    ctx.fill();
    ctx.fillStyle = '#0047A0';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, PI);
    ctx.fill();
    ctx.fillStyle = '#CD2E3A';
    ctx.beginPath();
    ctx.arc(-r / 2, 0, r / 2, 0, PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0047A0';
    ctx.beginPath();
    ctx.arc(r / 2, 0, r / 2, 0, PI * 2);
    ctx.fill();
    ctx.restore();

    // 4 Trigrams
    const trigrams = [
      { dx: -1, dy: -1, angle: -0.95, bars: [1, 1, 1] },
      { dx: 1, dy: 1, angle: -0.95, bars: [0, 0, 0] },
      { dx: 1, dy: -1, angle: 0.95, bars: [0, 1, 0] },
      { dx: -1, dy: 1, angle: 0.95, bars: [1, 0, 1] },
    ];
    ctx.fillStyle = '#111111';
    for (const tr of trigrams) {
      ctx.save();
      ctx.translate(cx + tr.dx * W * 0.22, cy + tr.dy * H * 0.26);
      ctx.rotate(tr.angle);
      const bw = H * 0.22;
      const bh = H * 0.032;
      const gap = H * 0.02;
      tr.bars.forEach((solid, idx) => {
        const y = (idx - 1) * (bh + gap) - bh / 2;
        if (solid) {
          ctx.fillRect(-bw / 2, y, bw, bh);
        } else {
          ctx.fillRect(-bw / 2, y, bw * 0.44, bh);
          ctx.fillRect(bw * 0.06, y, bw * 0.44, bh);
        }
      });
      ctx.restore();
    }
    return;
  }

  // Maritime burgee fallback (navy & brass compass pennant)
  ctx.fillStyle = '#12284A';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#C9A14A';
  ctx.fillRect(0, H * 0.44, W, H * 0.12);
  drawStar(ctx, W * 0.3, H * 0.5, H * 0.18, H * 0.075, 4);
  ctx.fillStyle = '#F4ECE0';
  ctx.fill();
}

function applyClothFinish(ctx, W, H) {
  // Hoist reinforcement band & subtle grommet shadow on left edge
  const hoistGrad = ctx.createLinearGradient(0, 0, W * 0.07, 0);
  hoistGrad.addColorStop(0, 'rgba(20, 16, 12, 0.32)');
  hoistGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.12)');
  hoistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = hoistGrad;
  ctx.fillRect(0, 0, W * 0.07, H);

  // Subtle woven fabric crosshatch grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.035)';
  for (let x = 0; x < W; x += 6) ctx.fillRect(x, 0, 1, H);

  // Delicate hem stitch line along edges
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, W - 6, H - 6);
}

export function getCountryFlagTexture(code) {
  const key = String(code || 'ID').trim().toUpperCase();
  if (textureCache.has(key)) return textureCache.get(key);

  const W = 512;
  const H = 320;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  drawCountryArtwork(ctx, key, W, H);
  applyClothFinish(ctx, W, H);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function getPennantTexture(primaryHex, stripeHex = '#F4ECE0') {
  const key = `PENNANT_${primaryHex}_${stripeHex}`;
  if (textureCache.has(key)) return textureCache.get(key);
  const W = 384;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, W, H);
  // Nautical gold/ivory trim stripe along top & bottom edges
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 14, W, 14);
  ctx.fillRect(0, 0, 36, H);
  applyClothFinish(ctx, W, H);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

export function createWavingFlag(parent, w, h, codeOrMaterial, opts = {}) {
  const {
    taper = false,
    swallowtail = false,
    segX = 24,
    segY = 12,
    transparent = false,
    phase = Math.random() * PI * 2,
    waveAmp = 0.55,
  } = opts;

  const geo = new THREE.PlaneGeometry(w, h, segX, segY).translate(w / 2, 0, 0);
  const pos = geo.attributes.position.array;
  for (let i = 0; i < pos.length; i += 3) {
    const u = Math.max(0, Math.min(1, pos[i] / w));
    if (taper) {
      pos[i + 1] *= 1 - u * 0.78;
    } else if (swallowtail && u > 0.72) {
      const vNorm = Math.abs(pos[i + 1]) / (h * 0.5);
      const notch = (1 - vNorm) * ((u - 0.72) / 0.28) * w * 0.22;
      pos[i] -= notch;
    }
  }
  geo.computeVertexNormals();

  const material =
    typeof codeOrMaterial === 'string'
      ? new THREE.MeshStandardMaterial({
          map: getCountryFlagTexture(codeOrMaterial),
          roughness: 0.74,
          metalness: 0.04,
          side: THREE.DoubleSide,
          transparent,
        })
      : codeOrMaterial;

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.userData.keepColor = true;
  parent.add(mesh);

  return {
    kind: 'flag',
    mesh,
    material,
    geo,
    base: pos.slice(),
    w,
    h,
    phase,
    waveAmp,
    code: typeof codeOrMaterial === 'string' ? codeOrMaterial.toUpperCase() : null,
  };
}

export function setFlagCountry(flagObj, code) {
  if (!flagObj || !code) return;
  const cc = String(code).trim().toUpperCase();
  if (flagObj.code === cc) return;
  flagObj.code = cc;
  flagObj.material.map = getCountryFlagTexture(cc);
  flagObj.material.needsUpdate = true;
}

// Multi-harmonic realistic cloth physics: pinned cleanly at hoist (u = 0),
// progressive traveling billow + secondary diagonal flutter + gravity sag at low wind.
export function updateFlagCloth(flagObj, t, windStrength = 0.55) {
  if (!flagObj || !flagObj.geo) return;
  const pos = flagObj.geo.attributes.position.array;
  const b = flagObj.base;
  const w = flagObj.w;
  const h = Math.max(0.1, flagObj.h);
  const wind = Math.max(0.18, Math.min(1.8, windStrength));
  const freq1 = 4.6 + wind * 3.1;
  const freq2 = 8.4 + wind * 4.2;
  const amp = flagObj.waveAmp * (0.55 + 0.55 * wind);
  const sag = Math.max(0, 1 - wind * 0.85) * h * 0.24;

  for (let i = 0; i < pos.length; i += 3) {
    const bx = b[i];
    const by = b[i + 1];
    const u = Math.max(0, Math.min(1, bx / w));
    const v = by / (h * 0.5); // -1..1
    const env = Math.pow(u, 1.18);

    // Primary traveling billow + secondary shear ripple + trailing-edge flutter
    const wave1 = Math.sin(u * 5.6 - t * freq1 + flagObj.phase);
    const wave2 = Math.sin(u * 10.4 - v * 1.9 - t * freq2 + flagObj.phase * 1.7) * 0.36;
    const flutter = Math.sin(u * 16.0 + v * 3.2 - t * (freq2 * 1.35) + flagObj.phase) * 0.14 * u;
    const zDisp = (wave1 + wave2 + flutter) * amp * env;

    // Slight physical cloth foreshortening as wave bends out of plane + gentle gravity drape
    const xShorten = Math.min(bx * 0.14, (zDisp * zDisp) / (w * 1.15));
    const yDrape = -sag * u * u + Math.cos(u * 4.8 - t * freq1 * 0.7 + flagObj.phase) * 0.08 * amp * env;

    pos[i] = bx - xShorten;
    pos[i + 1] = by + yDrape;
    pos[i + 2] = zDisp;
  }

  flagObj.geo.attributes.position.needsUpdate = true;
  flagObj.geo.computeVertexNormals();
}

// Builds a ceremonial harbour flagpole with stone plinth, tapered mast, crosstree,
// brass truck finial, and a prominently visible waving country flag on any island.
export function buildIslandFlagpole(parent, pal, code, x, y, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  parent.add(g);

  const stoneMat = pal.m('#CEC7BA', { roughness: 0.9 });
  const poleMat = pal.m('#EDE7DC', { roughness: 0.55, metalness: 0.08 });
  const brassMat = pal.m('#D4A64A', { roughness: 0.35, metalness: 0.55 });
  const ropeMat = pal.m('#A89878', { roughness: 0.9 });

  // Stepped stone pedestal
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.35, 1.0, 8), stoneMat);
  base1.position.y = 0.5;
  base1.castShadow = true;
  base1.receiveShadow = true;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 0.9, 8), stoneMat);
  base2.position.y = 1.45;
  base2.castShadow = true;
  g.add(base2);

  // Tapered white naval mast (height 26 in island local space)
  const poleH = 26;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, poleH, 12), poleMat);
  mast.position.y = 1.9 + poleH / 2;
  mast.castShadow = true;
  g.add(mast);

  // Brass collar & finial sphere at top
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.45, 10), brassMat);
  collar.position.y = 1.9 + poleH - 0.15;
  g.add(collar);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), brassMat);
  finial.position.y = 1.9 + poleH + 0.4;
  g.add(finial);

  // Nautical yardarm crosstree halfway up
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 5.2, 8), poleMat);
  yard.rotation.z = PI / 2;
  yard.position.y = 1.9 + poleH * 0.68;
  g.add(yard);

  // Subtle halyard line
  const halyard = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, poleH - 2, 6), ropeMat);
  halyard.position.set(0.32, 1.9 + (poleH - 2) / 2, 0);
  g.add(halyard);

  // Prominent waving country flag mounted cleanly at top of pole, streaming seaward/right
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0.22, 1.9 + poleH - 3.6, 0);
  // Angle slightly toward the camera so the country emblem is clearly readable
  flagPivot.rotation.y = 0.22;
  g.add(flagPivot);

  const flagMat = new THREE.MeshStandardMaterial({
    map: getCountryFlagTexture(code || 'ID'),
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
    transparent: true,
  });
  pal.mats.push(flagMat);

  const flagObj = createWavingFlag(flagPivot, 10.6, 6.6, flagMat, {
    segX: 24,
    segY: 14,
    transparent: true,
    waveAmp: 0.85,
  });
  flagObj.code = String(code || 'ID').toUpperCase();

  return { group: g, flag: flagObj };
}
