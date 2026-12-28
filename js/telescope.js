import * as THREE from 'three';

const DEG = Math.PI / 180;

// Polar axis elevation above the horizon (latitude). RA axis points north (-X)
// and up: polar vector = (-cos(lat), sin(lat), 0). Rotating local +Y about Z
// by (90 - lat) gives exactly that vector.
const POLAR_TILT_Z = (90 - 50) * DEG; // 40 deg

const CW_MIN = 0.15;
const CW_MAX = 0.75;

function mat(color, roughness = 0.6, metalness = 0.25) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Cylinder along its local Y axis, remapped to +X (tube forward).
function tubeAlongX(radius, length, material, x = 0, y = 0, z = 0, segments = 32) {
  const m = mesh(new THREE.CylinderGeometry(radius, radius, length, segments), material, x, y, z);
  m.rotation.z = -Math.PI / 2; // +Y -> +X
  return m;
}

export function buildTelescope(scene) {
  const group = new THREE.Group();
  group.name = 'telescope';

  const concrete = mat(0x9a9a98, 0.95, 0.0);
  const darkMetal = mat(0x2a2d31, 0.45, 0.8);
  const metal = mat(0x777d84, 0.35, 0.9);
  const whitePaint = mat(0xf2f2ee, 0.35, 0.15);
  const black = mat(0x111214, 0.55, 0.3);
  const accent = mat(0xc8a23a, 0.4, 0.6);

  // --- Concrete pier (vertical, world Y) ---
  const pier = mesh(new THREE.CylinderGeometry(0.32, 0.4, 1.4, 28), concrete, 0, 0.7, 0);
  group.add(pier);
  const pierBase = mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.18, 28), concrete, 0, 0.09, 0);
  group.add(pierBase);
  const pierCap = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.14, 28), darkMetal, 0, 1.47, 0);
  group.add(pierCap);
  const mountHead = mesh(new THREE.BoxGeometry(0.5, 0.22, 0.42), darkMetal, 0, 1.6, 0);
  group.add(mountHead);

  // --- RA axis: static polar tilt, then a real pivot about local Y ---
  const raTilt = new THREE.Group();
  raTilt.name = 'raTilt';
  raTilt.position.set(0, 1.78, 0);
  raTilt.rotation.z = POLAR_TILT_Z;
  group.add(raTilt);

  // Polar shaft housing (does not rotate with RA).
  const polarShaft = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 20), metal, 0, 0, 0);
  raTilt.add(polarShaft);
  const polarKnob = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 20), darkMetal, 0, -0.28, 0);
  raTilt.add(polarKnob);

  const raPivot = new THREE.Group();
  raPivot.name = 'raPivot';
  raPivot.position.set(0, 0, 0); // mount head / polar-axis origin
  raTilt.add(raPivot);

  // Rotating RA sleeve along the polar axis.
  const raSleeve = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 20), accent, 0, 0.1, 0);
  raPivot.add(raSleeve);
  const raCap = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 20), darkMetal, 0, 0.35, 0);
  raPivot.add(raCap);

  // --- DEC axis: child of RA, offset along the polar axis, rotates about local Z ---
  // Origin is at the tube saddle (end of the RA shaft); the tube extends along +X.
  const decPivot = new THREE.Group();
  decPivot.name = 'decPivot';
  decPivot.position.set(0, 0.38, 0);
  raPivot.add(decPivot);

  const decAxis = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 16), metal, 0, 0, 0);
  decAxis.rotation.x = Math.PI / 2; // along local Z (DEC axis)
  decPivot.add(decAxis);
  const decKnob = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), darkMetal, 0, 0, 0.26);
  decPivot.add(decKnob);

  // Saddle / dovetail under the tube, centred on decPivot.
  const saddle = mesh(new THREE.BoxGeometry(0.55, 0.1, 0.18), darkMetal, 0, -0.18, 0);
  decPivot.add(saddle);

  // Main white refractor tube along +X.
  const mainTube = tubeAlongX(0.14, 1.6, whitePaint, 0, 0, 0);
  decPivot.add(mainTube);
  const tubeRingFront = tubeAlongX(0.155, 0.08, darkMetal, 0.55, 0, 0);
  decPivot.add(tubeRingFront);
  const tubeRingBack = tubeAlongX(0.155, 0.08, darkMetal, -0.55, 0, 0);
  decPivot.add(tubeRingBack);
  // Objective cell at the front end.
  const objective = tubeAlongX(0.15, 0.1, black, 0.8, 0, 0);
  decPivot.add(objective);

  // Black dew shield over the front.
  const dewShield = tubeAlongX(0.17, 0.28, black, 0.92, 0, 0);
  decPivot.add(dewShield);

  // Focuser + camera box at the back (-X).
  const focuser = tubeAlongX(0.06, 0.22, metal, -0.9, 0, 0);
  decPivot.add(focuser);
  const cameraBox = mesh(new THREE.BoxGeometry(0.28, 0.22, 0.22), black, -1.08, 0, 0);
  decPivot.add(cameraBox);
  const cameraLens = tubeAlongX(0.07, 0.08, darkMetal, -0.9, 0, 0);
  decPivot.add(cameraLens);

  // Guide scope: small parallel tube offset radially (+local Y) from the main
  // tube, held by two rings / brackets.
  const guideScope = new THREE.Group();
  guideScope.name = 'guideScope';
  guideScope.position.set(0, 0.24, 0);
  decPivot.add(guideScope);
  guideScope.add(tubeAlongX(0.045, 0.7, whitePaint, 0, 0, 0, 20));
  guideScope.add(tubeAlongX(0.055, 0.06, black, 0.35, 0, 0, 20)); // front cap
  guideScope.add(tubeAlongX(0.04, 0.1, darkMetal, -0.38, 0, 0, 20)); // back finder
  for (const rx of [-0.28, 0.28]) {
    const ring = mesh(new THREE.TorusGeometry(0.052, 0.012, 10, 24), darkMetal, rx, 0, 0);
    ring.rotation.y = Math.PI / 2; // torus plane perpendicular to tube axis X
    guideScope.add(ring);
    // Strut from main tube up to this ring.
    const strut = mesh(new THREE.BoxGeometry(0.06, 0.24, 0.05), darkMetal, rx, -0.12, 0);
    decPivot.add(strut);
  }

  // --- Counterweights: shaft on the opposite side of the RA axis from decPivot ---
  const cwGroup = new THREE.Group();
  cwGroup.name = 'counterweightShaft';
  cwGroup.position.set(0, -0.08, 0); // opposite end of the RA shaft
  raPivot.add(cwGroup);

  const cwShaft = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 14), metal, 0, -0.45, 0);
  cwGroup.add(cwShaft);

  const counterweights = [0.45, 0.65].map((dist, i) => {
    const disc = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 28), darkMetal, 0, -dist, 0);
    disc.name = `counterweight-${i}`;
    cwGroup.add(disc);
    return disc;
  });

  // --- State + API ---
  let tracking = false;
  let currentRA = 0;
  let currentDEC = 0;

  function setRA(rad) {
    currentRA = rad;
    raPivot.rotation.y = rad;
  }
  function setDEC(rad) {
    currentDEC = rad;
    decPivot.rotation.z = rad;
  }
  function setTracking(on) {
    tracking = !!on;
    api.tracking = tracking;
  }
  function setCounterweight(i, z) {
    const disc = counterweights[i];
    if (!disc) return;
    const dist = Math.min(CW_MAX, Math.max(CW_MIN, z));
    disc.position.y = -dist; // z = distance out along the shaft (local -Y)
  }

  // Pose helpers: plain data (.ra/.dec) that are also callable to apply.
  function makePose(name, ra, dec) {
    const pose = function applyPose() {
      setRA(ra);
      setDEC(dec);
    };
    // `name` param is documentation only; Function.name is read-only.
    pose.ra = ra;
    pose.dec = dec;
    return pose;
  }
  // Park: DEC swung -90 deg from the home axis.
  const parkPose = makePose('park', 0, -Math.PI / 2);
  // Unpark: home / stow position, tube along +X of decPivot.
  const unparkPose = makePose('unpark', 0, 0);

  const api = {
    group,
    raPivot,
    decPivot,
    counterweights,
    tracking: false,
    setRA,
    setDEC,
    setTracking,
    getTracking: () => tracking,
    setCounterweight,
    parkPose,
    unparkPose,
  };

  setRA(0);
  setDEC(0);
  scene.add(group);
  return api;
}
