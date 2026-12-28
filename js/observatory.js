import * as THREE from 'three';

const W = 4; // building width (X)
const D = 4; // building depth (Z)
const WALL_H = 2.6;
const WALL_T = 0.12;
const FOUNDATION_H = 0.3;
const FLOOR_Y = FOUNDATION_H; // top of foundation / floor base
const WALL_TOP = FLOOR_Y + WALL_H; // 2.9
const DOOR_W = 1.0;
const DOOR_H = 2.1;

export function buildObservatory(scene) {
  const group = new THREE.Group();
  group.name = 'observatory';

  // ---- canvas textures (no external assets) ----
  function makeWoodTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(0, 0, 256, 256);
    // horizontal grain streaks
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * 256;
      const shade = Math.random() > 0.5 ? 'rgba(60,38,18,0.35)' : 'rgba(190,140,85,0.3)';
      ctx.strokeStyle = shade;
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 2.5);
      }
      ctx.stroke();
    }
    // knots
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * 256, y = Math.random() * 256;
      ctx.strokeStyle = 'rgba(50,32,14,0.6)';
      for (let r = 2; r < 10; r += 3) {
        ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeMonitorTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#08131f';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = 'rgba(80,180,255,0.25)';
    for (let x = 0; x <= 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 160); ctx.stroke(); }
    for (let y = 0; y <= 160; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
    // star field + chart curve
    ctx.fillStyle = '#cfe8ff';
    for (let i = 0; i < 40; i++) ctx.fillRect(Math.random() * 256, Math.random() * 160, 2, 2);
    ctx.strokeStyle = '#ff5544'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(10, 140);
    for (let x = 10; x <= 246; x += 10) ctx.lineTo(x, 140 - Math.sin(x * 0.06) * 45 - Math.sin(x * 0.013) * 25);
    ctx.stroke();
    ctx.fillStyle = '#ffcc66';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('NIGHTWATCH', 12, 22);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const woodTex = makeWoodTexture();
  woodTex.repeat.set(2, 2);
  const monitorTex = makeMonitorTexture();

  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85, metalness: 0.0 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x9a7a5c, roughness: 0.9 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.95 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.35, metalness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5, metalness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55, metalness: 0.6 });
  const blackPlasticMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.6, metalness: 0.2 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1f3a5f, roughness: 0.8 });

  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    (parent || group).add(m);
    return m;
  }

  // ---- foundation (concrete) ----
  box(W + 0.4, FOUNDATION_H, D + 0.4, concreteMat, 0, FOUNDATION_H / 2, 0);
  // interior floor slab
  box(W - 2 * WALL_T, 0.06, D - 2 * WALL_T, woodDarkMat, 0, FLOOR_Y + 0.03, 0);

  // ---- walls (wooden) ----
  // Back wall (z = -2)
  box(W, WALL_H, WALL_T, woodMat, 0, FLOOR_Y + WALL_H / 2, -(D / 2 - WALL_T / 2));
  // Side walls (x = +/-2), inset between front/back walls
  const sideLen = D - 2 * WALL_T;
  box(WALL_T, WALL_H, sideLen, woodMat, -(W / 2 - WALL_T / 2), FLOOR_Y + WALL_H / 2, 0);
  box(WALL_T, WALL_H, sideLen, woodMat, (W / 2 - WALL_T / 2), FLOOR_Y + WALL_H / 2, 0);
  // Front wall (z = +2): two segments beside door + lintel above door
  const segW = (W - DOOR_W) / 2;
  const frontZ = D / 2 - WALL_T / 2;
  box(segW, WALL_H, WALL_T, woodMat, -(DOOR_W / 2 + segW / 2), FLOOR_Y + WALL_H / 2, frontZ);
  box(segW, WALL_H, WALL_T, woodMat, (DOOR_W / 2 + segW / 2), FLOOR_Y + WALL_H / 2, frontZ);
  const lintelH = WALL_H - DOOR_H;
  box(DOOR_W, lintelH, WALL_T, woodMat, 0, FLOOR_Y + DOOR_H + lintelH / 2, frontZ);
  // corner trim for a finished look
  box(0.16, WALL_H, 0.16, woodDarkMat, -(W / 2 - 0.08), FLOOR_Y + WALL_H / 2, frontZ);
  box(0.16, WALL_H, 0.16, woodDarkMat, (W / 2 - 0.08), FLOOR_Y + WALL_H / 2, frontZ);

  // ---- door (hinged pivot group) ----
  const door = new THREE.Group();
  door.name = 'door';
  door.position.set(-DOOR_W / 2, FLOOR_Y, frontZ); // hinge on west jamb
  group.add(door);
  const doorLeaf = box(DOOR_W, DOOR_H, 0.06, woodDarkMat, DOOR_W / 2, DOOR_H / 2, 0, door);
  doorLeaf.castShadow = true;
  // door handle + frame strip
  box(0.06, 0.06, 0.12, metalMat, DOOR_W - 0.14, 1.05, 0.06, door);
  box(DOOR_W, 0.08, 0.08, darkMetalMat, DOOR_W / 2, DOOR_H - 0.06, 0.01, door);

  // ---- external roof support rails (sides, along Z) ----
  const railLen = 6.8;
  const railX = W / 2 + 0.18; // 2.18
  const railZ = -0.4; // extends well behind the building for the open position
  for (const sx of [-1, 1]) {
    box(0.12, 0.12, railLen, metalMat, sx * railX, WALL_TOP + 0.06, railZ);
    // support brackets from wall top to rail
    for (const bz of [-2.8, 1.8]) {
      box(0.3, 0.1, 0.14, darkMetalMat, sx * (W / 2 - 0.02), WALL_TOP - 0.02, bz);
      box(0.1, 0.35, 0.1, darkMetalMat, sx * railX, WALL_TOP - 0.2, bz);
    }
    // rail end caps
    box(0.14, 0.14, 0.06, darkMetalMat, sx * railX, WALL_TOP + 0.06, railZ - railLen / 2);
    box(0.14, 0.14, 0.06, darkMetalMat, sx * railX, WALL_TOP + 0.06, railZ + railLen / 2);
  }

  // ---- roll-off pitched roof (slides along Z) ----
  const roofClosedZ = 0;
  const roofOpenZ = -3.0; // slides back (north) away from the front door
  const roof = new THREE.Group();
  roof.name = 'roof';
  roof.position.set(0, WALL_TOP + 0.12, roofClosedZ); // sits on rails
  group.add(roof);

  const halfSpan = W / 2 + 0.3; // 2.3 incl. overhang
  const rise = 0.7;
  const slopeLen = Math.hypot(halfSpan, rise);
  const pitch = Math.atan2(rise, halfSpan);
  const roofDepth = D + 0.6; // 4.6
  const westSlab = box(slopeLen, 0.08, roofDepth, roofMat, -halfSpan / 2, rise / 2, 0, roof);
  westSlab.rotation.z = pitch;
  const eastSlab = box(slopeLen, 0.08, roofDepth, roofMat, halfSpan / 2, rise / 2, 0, roof);
  eastSlab.rotation.z = -pitch;
  // ridge cap
  box(0.18, 0.08, roofDepth, darkMetalMat, 0, rise + 0.02, 0, roof);
  // eave fascia
  box(0.1, 0.12, roofDepth, darkMetalMat, -halfSpan - 0.02, -0.02, 0, roof);
  box(0.1, 0.12, roofDepth, darkMetalMat, halfSpan + 0.02, -0.02, 0, roof);
  // rollers under the slabs, riding the rails
  for (const sx of [-1, 1]) {
    for (const rz of [-1.8, 1.8]) {
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.1, 16),
        metalMat
      );
      roller.rotation.x = Math.PI / 2;
      roller.position.set(sx * (railX - 0.1), -0.16, rz);
      roller.castShadow = true;
      roof.add(roller);
    }
  }

  function setRoofOffset(z) {
    const lo = Math.min(roofClosedZ, roofOpenZ);
    const hi = Math.max(roofClosedZ, roofOpenZ);
    roof.position.z = THREE.MathUtils.clamp(z, lo, hi);
  }

  // ---- interior workstation ----
  const deskZ = -1.4;
  // desk top + legs
  box(1.8, 0.06, 0.7, woodMat, 0, FLOOR_Y + 0.76, deskZ);
  box(0.08, 0.76, 0.08, darkMetalMat, -0.8, FLOOR_Y + 0.38, deskZ - 0.28);
  box(0.08, 0.76, 0.08, darkMetalMat, 0.8, FLOOR_Y + 0.38, deskZ - 0.28);
  box(0.08, 0.76, 0.08, darkMetalMat, -0.8, FLOOR_Y + 0.38, deskZ + 0.28);
  box(0.08, 0.76, 0.08, darkMetalMat, 0.8, FLOOR_Y + 0.38, deskZ + 0.28);
  // computer tower under desk
  box(0.28, 0.5, 0.55, blackPlasticMat, -0.6, FLOOR_Y + 0.25, deskZ);
  // two monitors, screens facing +Z (toward the chair)
  const screenMat = new THREE.MeshStandardMaterial({
    map: monitorTex, emissive: 0xffffff, emissiveMap: monitorTex,
    emissiveIntensity: 1.2, roughness: 0.4
  });
  for (const mx of [-0.45, 0.45]) {
    box(0.7, 0.45, 0.05, blackPlasticMat, mx, FLOOR_Y + 1.05, deskZ - 0.25);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.37), screenMat);
    screen.position.set(mx, FLOOR_Y + 1.05, deskZ - 0.222);
    screen.castShadow = false;
    group.add(screen);
    box(0.06, 0.12, 0.06, darkMetalMat, mx, FLOOR_Y + 0.78, deskZ - 0.25);
  }
  // chair: seat, back, centre post, base
  box(0.5, 0.06, 0.5, seatMat, 0, FLOOR_Y + 0.48, deskZ + 0.7);
  box(0.5, 0.55, 0.06, seatMat, 0, FLOOR_Y + 0.8, deskZ + 0.92);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 12), darkMetalMat);
  post.position.set(0, FLOOR_Y + 0.26, deskZ + 0.7);
  post.castShadow = true;
  group.add(post);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.04, 16), darkMetalMat);
  base.position.set(0, FLOOR_Y + 0.04, deskZ + 0.7);
  base.castShadow = true;
  group.add(base);
  // small interior shelf on back wall
  box(1.4, 0.05, 0.35, woodMat, 0, FLOOR_Y + 1.7, -(D / 2 - WALL_T - 0.18));

  // ---- interior red lighting ----
  const interiorLight = new THREE.AmbientLight(0xff3322, 0.35);
  const interiorPoint = new THREE.PointLight(0xff2211, 12, 6.5, 2);
  interiorPoint.position.set(0, WALL_TOP - 0.6, 0.3);
  interiorPoint.castShadow = false;
  group.add(interiorLight, interiorPoint);

  let interiorOn = true;
  function setInteriorLight(on) {
    interiorOn = Boolean(on);
    interiorLight.visible = interiorOn;
    interiorPoint.visible = interiorOn;
    interiorLight.intensity = interiorOn ? 0.35 : 0;
    interiorPoint.intensity = interiorOn ? 12 : 0;
  }

  scene.add(group);

  return {
    group,
    roof,
    roofClosedZ,
    roofOpenZ,
    door,
    interiorLight,
    interiorPoint,
    setInteriorLight,
    setRoofOffset
  };
}
