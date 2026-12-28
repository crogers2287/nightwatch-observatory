import * as THREE from 'three';

// Deterministic RNG so the scene is stable between reloads.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGravelTexture(rand) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a857c'; ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 2600; i++) {
    const g = 100 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgb(${g},${g - 4},${g - 12})`;
    const s = 1 + rand() * 3;
    ctx.fillRect(rand() * 128, rand() * 256, s, s);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,246,200,1)');
  grad.addColorStop(0.25, 'rgba(255,240,180,0.55)');
  grad.addColorStop(0.6, 'rgba(255,235,170,0.15)');
  grad.addColorStop(1, 'rgba(255,235,170,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function buildEnvironment(scene) {
  const rand = mulberry32(1337);
  const group = new THREE.Group();
  group.name = 'environment';
  scene.add(group);

  // ---- Stars: 3200 points on a dome, bounded radius ----
  const STAR_COUNT = 3200;
  const starPos = new Float32Array(STAR_COUNT * 3);
  const starCol = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(1 - rand() * 0.92); // upper hemisphere
    const r = 420;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 5;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const b = 0.55 + rand() * 0.45;
    const warm = rand() < 0.25;
    starCol[i * 3] = b; starCol[i * 3 + 1] = warm ? b * 0.92 : b; starCol[i * 3 + 2] = warm ? b * 0.78 : b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true });
  group.add(new THREE.Points(starGeo, starMat));

  // ---- Moon: emissive sphere + sprite glow ----
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffedb0, emissiveIntensity: 2.2, roughness: 0.6 })
  );
  moon.position.set(-140, 110, -260);
  group.add(moon);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(), transparent: true, opacity: 0.9, depthWrite: false, fog: false,
  }));
  glow.scale.set(70, 70, 1);
  glow.position.copy(moon.position);
  group.add(glow);

  // ---- Rolling hills: displaced plane, flattened near the centre ----
  const hillGeo = new THREE.PlaneGeometry(480, 480, 64, 64);
  const hp = hillGeo.attributes.position;
  const colors = new Float32Array(hp.count * 3);
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i); // y becomes -z after rotation
    const r = Math.hypot(x, y);
    const flat = THREE.MathUtils.smoothstep(r, 12, 34); // 0 near centre, 1 beyond
    const h = (Math.sin(x * 0.045) * Math.cos(y * 0.05) * 7
      + Math.sin(x * 0.013 + 1.7) * Math.cos(y * 0.017 + 0.6) * 12
      + (rand() - 0.5) * 1.2) * flat;
    hp.setZ(i, h);
    const t = THREE.MathUtils.clamp((h + 4) / 18, 0, 1);
    const base = new THREE.Color(0x2e5a34).lerp(new THREE.Color(0x4a7a3f), t);
    colors[i * 3] = base.r; colors[i * 3 + 1] = base.g; colors[i * 3 + 2] = base.b;
  }
  hillGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  hillGeo.computeVertexNormals();
  const hills = new THREE.Mesh(hillGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  hills.rotation.x = -Math.PI / 2;
  group.add(hills);

  // ---- Distant mountains: low-poly cones/prisms, smooth shading ----
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x3b4a5e, roughness: 1, flatShading: false });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.9, flatShading: false });
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + rand() * 0.2;
    const dist = 240 + rand() * 40;
    const h = 55 + rand() * 45, rad = 32 + rand() * 24;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 5 + Math.floor(rand() * 3)), mountainMat);
    peak.position.set(Math.cos(angle) * dist, h / 2 - 6, Math.sin(angle) * dist);
    peak.rotation.y = rand() * Math.PI;
    group.add(peak);
    if (i % 2 === 0) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.32, h * 0.3, 6), snowMat);
      cap.position.set(peak.position.x, h - 6 - h * 0.15, peak.position.z);
      group.add(cap);
    }
  }

  // ---- Gravel pathway (flat strip along +z from the centre) ----
  const path = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.18, 72),
    new THREE.MeshStandardMaterial({ map: makeGravelTexture(rand), roughness: 1 })
  );
  path.position.set(0, 0.1, 36);
  path.receiveShadow = true;
  group.add(path);

  // ---- Trees: ~40, shared geometry/materials, sway refs stored ----
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.45, 4.5, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 1 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f6b38, roughness: 1 });
  const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x3d7f45, roughness: 1 });
  const coneGeo = new THREE.ConeGeometry(2.4, 4.5, 8);
  const ballGeo = new THREE.SphereGeometry(2.1, 10, 8);
  const trees = [];
  let placed = 0;
  while (placed < 40) {
    const a = rand() * Math.PI * 2, r = 22 + rand() * 88;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 0 && Math.abs(x) < 5) continue; // keep the pathway clear
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 2.25;
    tree.add(trunk);
    const swayParts = [];
    if (rand() < 0.6) {
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(coneGeo, k % 2 ? foliageMat2 : foliageMat);
        const s = 1 - k * 0.22;
        c.scale.set(s, s, s);
        c.position.y = 4.6 + k * 2.4;
        tree.add(c); swayParts.push({ mesh: c, baseY: c.position.y, phase: rand() * Math.PI * 2, height: 1.6 + k * 0.8 });
      }
    } else {
      for (let k = 0; k < 2; k++) {
        const s = new THREE.Mesh(ballGeo, k ? foliageMat2 : foliageMat);
        s.position.y = 5.2 + k * 2.2;
        tree.add(s); swayParts.push({ mesh: s, baseY: s.position.y, phase: rand() * Math.PI * 2, height: 1.4 });
      }
    }
    tree.position.set(x, 0, z);
    tree.rotation.y = rand() * Math.PI * 2;
    const sc = 0.8 + rand() * 0.6;
    tree.scale.set(sc, sc, sc);
    group.add(tree);
    trees.push({ swayParts });
    placed++;
  }

  // ---- Grass tufts: instanced cones, sway via per-instance matrix update ----
  const GRASS_COUNT = 600;
  const grass = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.35, 1.15, 5),
    new THREE.MeshStandardMaterial({ color: 0x4d8a3d, roughness: 1 }),
    GRASS_COUNT
  );
  grass.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const grassData = [];
  for (let i = 0; i < GRASS_COUNT; i++) {
    const a = rand() * Math.PI * 2, r = 10 + rand() * 62;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 0 && Math.abs(x) < 3.4) { grassData.push(null); continue; }
    grassData.push({ x, z, scale: 0.7 + rand() * 0.9, phase: rand() * Math.PI * 2 });
  }
  group.add(grass);
  const dummy = new THREE.Object3D();
  function writeGrass(time, wind) {
    const amp = THREE.MathUtils.clamp(0.02 + wind * 0.012, 0, 0.12);
    for (let i = 0; i < GRASS_COUNT; i++) {
      const d = grassData[i];
      if (!d) { dummy.scale.set(0, 0, 0); dummy.position.set(0, -1, 0); }
      else {
        dummy.position.set(d.x, 0.45 * d.scale, d.z);
        dummy.rotation.set(Math.cos(time * 2 + d.phase) * amp, 0, Math.sin(time * 2 + d.phase) * amp);
        dummy.scale.set(d.scale, d.scale, d.scale);
      }
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    }
    grass.instanceMatrix.needsUpdate = true;
  }
  writeGrass(0, 0);

  // ---- Clouds: groups of flattened spheres drifting with the wind ----
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xc9d4e0, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false });
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  const clouds = [];
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < puffs; k++) {
      const p = new THREE.Mesh(puffGeo, cloudMat);
      p.position.set(k * 7 - puffs * 3.5, rand() * 2, (rand() - 0.5) * 6);
      p.scale.set(7 + rand() * 4, 3 + rand() * 1.5, 6 + rand() * 3);
      cloud.add(p);
    }
    cloud.position.set((rand() - 0.5) * 340, 55 + rand() * 45, (rand() - 0.5) * 340);
    group.add(cloud);
    clouds.push({ mesh: cloud, speed: 0.6 + rand() * 0.8 });
  }

  // ---- Rain: points falling in a box around the origin ----
  const RAIN_COUNT = 1500;
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  const rainVel = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (rand() - 0.5) * 120;
    rainPos[i * 3 + 1] = rand() * 55;
    rainPos[i * 3 + 2] = (rand() - 0.5) * 120;
    rainVel[i] = 16 + rand() * 12;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainPoints = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: 0xaaccee, size: 0.55, transparent: true, opacity: 0.75, depthWrite: false,
  }));
  rainPoints.visible = false;
  group.add(rainPoints);

  const CLOUD_OPACITY = { clear: 0.22, cloudy: 0.6, rain: 0.72, storm: 0.88 };

  function update(dt, state = {}) {
    dt = Math.min(dt || 0, 0.1);
    const { weather = 'clear', windSpeed = 2, time = 0 } = state;
    const wind = Math.max(0, windSpeed);

    starMat.opacity = 0.9 + Math.sin(time * 0.8) * 0.1;
    moon.rotation.y = time * 0.01;

    for (const c of clouds) {
      c.mesh.position.x += (2 + wind * 1.4) * c.speed * dt;
      if (c.mesh.position.x > 190) c.mesh.position.x = -190;
    }
    cloudMat.opacity = CLOUD_OPACITY[weather] ?? 0.55;

    const windAmp = THREE.MathUtils.clamp(0.02 + wind * 0.011, 0, 0.12);
    for (const t of trees) {
      for (const part of t.swayParts) {
        part.mesh.rotation.z = Math.sin(time * 1.8 + part.phase) * windAmp;
        part.mesh.rotation.x = Math.cos(time * 1.4 + part.phase) * windAmp * 0.6;
      }
    }
    writeGrass(time, wind);

    const raining = weather === 'rain' || weather === 'storm';
    rainPoints.visible = raining;
    if (raining) {
      const fall = weather === 'storm' ? 1.35 : 1;
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        arr[i * 3 + 1] -= rainVel[i] * fall * dt;
        arr[i * 3] += wind * 0.4 * dt;
        if (arr[i * 3 + 1] < 0) {
          arr[i * 3 + 1] = 52 + rand() * 4;
          arr[i * 3] = (rand() - 0.5) * 120;
          arr[i * 3 + 2] = (rand() - 0.5) * 120;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
  }

  return { group, clouds: clouds.map(c => c.mesh), rainPoints, update };
}
