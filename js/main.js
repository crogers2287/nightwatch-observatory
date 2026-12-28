import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildEnvironment } from './environment.js';
import { buildObservatory } from './observatory.js';
import { buildTelescope } from './telescope.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050914);
scene.fog = new THREE.FogExp2(0x071022, 0.006);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1200);
camera.position.set(14, 9, 14);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 1.2;
controls.maxDistance = 120;

// Lighting: faint ambient + moonlight (directional, shadows)
scene.add(new THREE.AmbientLight(0x334466, 0.55));
const moonLight = new THREE.DirectionalLight(0xbfd4ff, 1.6);
moonLight.position.set(-30, 42, -18);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.left = -25; moonLight.shadow.camera.right = 25;
moonLight.shadow.camera.top = 25; moonLight.shadow.camera.bottom = -25;
moonLight.shadow.bias = -0.0005;
scene.add(moonLight);
const porchLight = new THREE.PointLight(0xffd9a0, 6, 12, 1.8);
porchLight.position.set(0, 2.4, 3.2);
scene.add(porchLight);

const env = buildEnvironment(scene);
const obs = buildObservatory(scene);
const tel = buildTelescope(scene);

// ---- State ----
const state = {
  weather: 'Clear', speed: 1, parked: false, tracking: false,
  interior: true, raHours: 6, decDeg: 30, roofPct: 0,
  roofTarget: 0, temperature: 9, humidity: 42, windSpeed: 3.5,
  safety: 'Safe', warning: '', camera: 'overview', counterweight: 50,
  pendingRoofClose: false, slewing: null, doorOpen: false,
};
let roofZ = obs.roofClosedZ;
const rad = THREE.MathUtils.degToRad;
const WEATHER_ENV = {
  Clear: 'clear', Cloudy: 'cloudy', Rain: 'rain', Storm: 'storm',
};
const WEATHER_BASE = {
  Clear: { temp: 9, humidity: 42, wind: 3.5 },
  Cloudy: { temp: 8, humidity: 62, wind: 6 },
  Rain: { temp: 7, humidity: 88, wind: 9 },
  Storm: { temp: 6, humidity: 95, wind: 18 },
};

function applyPose() {
  if (state.slewing) return; // tween owns the pivots while slewing
  tel.setRA(state.raHours * Math.PI / 12);
  tel.setDEC(rad(state.decDeg));
}
function warn(msg, status = 'Warning') { state.warning = msg; state.safety = status; }
function clearWarn() { state.warning = ''; state.safety = 'Safe'; }

function slewTo(raRad, decRad, done) {
  const fromRA = tel.raPivot.rotation.y, fromDEC = tel.decPivot.rotation.z;
  state.slewing = { t: 0, fromRA, toRA: raRad, fromDEC, toDEC: decRad, done };
}
function setRoofTarget(pct) {
  state.roofTarget = THREE.MathUtils.clamp(pct, 0, 100);
  state.roofPct = state.roofPct; // pct derived from z in loop
}

// ---- Actions ----
function doRoofOpen() {
  if (state.weather === 'Rain' || state.weather === 'Storm') {
    warn('Roof locked: unsafe weather (' + state.weather + ').', 'Unsafe');
    return;
  }
  clearWarn(); setRoofTarget(100);
}
function doRoofClose() {
  if (!state.parked) {
    warn('Roof cannot close: telescope must be parked first.');
    return;
  }
  clearWarn(); setRoofTarget(0);
}
function doPark() {
  if (state.tracking) tel.setTracking(false), state.tracking = false;
  slewTo(tel.parkPose.ra, tel.parkPose.dec, () => {
    state.parked = true; state.raHours = 0; state.decDeg = -90;
    if (state.pendingRoofClose) { state.pendingRoofClose = false; doRoofClose(); }
    clearWarn();
  });
}
function doUnpark() {
  slewTo(tel.unparkPose.ra, tel.unparkPose.dec, () => {
    state.parked = false; state.raHours = 0; state.decDeg = 0;
  });
}
function setWeather(w) {
  state.weather = w;
  if (w === 'Rain' || w === 'Storm') {
    if (state.tracking) { tel.setTracking(false); state.tracking = false; }
    warn(w + ': tracking stopped, parking telescope and closing roof.', 'Unsafe');
    if (!state.parked) { state.pendingRoofClose = true; doPark(); }
    else setRoofTarget(0);
  } else clearWarn();
}
const PRESETS = {
  overview: { pos: [14, 9, 14], tgt: [0, 2, 0] },
  interior: { pos: [1.5, 1.7, 1.5], tgt: [0, 1.3, -0.6] },
  telescope: { pos: [2.6, 2.3, 2.6], tgt: [0, 1.6, 0] },
  top: { pos: [0.01, 24, 0.01], tgt: [0, 0, 0] },
};
let camTween = null;
function goCamera(name) {
  const p = PRESETS[name]; if (!p) return;
  state.camera = name;
  camTween = {
    t: 0,
    fromPos: camera.position.clone(), toPos: new THREE.Vector3(...p.pos),
    fromTgt: controls.target.clone(), toTgt: new THREE.Vector3(...p.tgt),
  };
}

// ---- UI ----
const ui = createUI({
  onAction(a) {
    ({ 'roof-open': doRoofOpen, 'roof-close': doRoofClose, park: doPark,
       unpark: doUnpark,
       'tracking-start': () => { if (!state.parked) { state.tracking = true; tel.setTracking(true); } else warn('Unpark the telescope before tracking.'); },
       'tracking-stop': () => { state.tracking = false; tel.setTracking(false); } }[a] || (() => {}))();
  },
  onWeather: setWeather,
  onSpeed: (v) => { state.speed = v; },
  onRA: (h) => { if (!state.parked) { state.raHours = ((h % 24) + 24) % 24; applyPose(); } else warn('Telescope is parked.'); },
  onDEC: (d) => { if (!state.parked) { state.decDeg = d; applyPose(); } else warn('Telescope is parked.'); },
  onInterior: (on) => { state.interior = on; obs.setInteriorLight(on); },
  onCamera: goCamera,
  onCounterweight: (pct) => {
    state.counterweight = pct;
    tel.setCounterweight(0, 0.15 + (pct / 100) * 0.6);
    tel.setCounterweight(1, Math.min(0.75, 0.15 + (pct / 100) * 0.6 + 0.12));
  },
});
tel.setCounterweight(0, 0.45); tel.setCounterweight(1, 0.6);
obs.setRoofOffset(roofZ);

// Door click toggle
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let doorTarget = 0;
renderer.domElement.addEventListener('click', (e) => {
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  if (ray.intersectObject(obs.door, true).length) {
    state.doorOpen = !state.doorOpen; doorTarget = state.doorOpen ? -1.9 : 0;
  }
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
let elapsed = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const sdt = dt * state.speed;
  elapsed += sdt;

  // Roof slide
  const targetZ = THREE.MathUtils.lerp(obs.roofClosedZ, obs.roofOpenZ, state.roofTarget / 100);
  roofZ += (targetZ - roofZ) * Math.min(1, dt * 2.2);
  if (Math.abs(targetZ - roofZ) < 0.001) roofZ = targetZ;
  obs.setRoofOffset(roofZ);
  state.roofPct = Math.round(THREE.MathUtils.clamp(
    (roofZ - obs.roofClosedZ) / (obs.roofOpenZ - obs.roofClosedZ) * 100, 0, 100));

  // Slewing tween
  if (state.slewing) {
    const s = state.slewing;
    s.t += dt / 1.4;
    const k = 1 - Math.pow(1 - Math.min(s.t, 1), 3);
    tel.setRA(s.fromRA + (s.toRA - s.fromRA) * k);
    tel.setDEC(s.fromDEC + (s.toDEC - s.fromDEC) * k);
    if (s.t >= 1) { const done = s.done; state.slewing = null; done?.(); }
  } else if (state.tracking && !state.parked) {
    // Sidereal tracking: 360° per 24 h of simulated time
    state.raHours = (state.raHours + sdt * 360 / 86400 / 15) % 24; // hours
    applyPose();
  }

  // Door
  obs.door.rotation.y += (doorTarget - obs.door.rotation.y) * Math.min(1, dt * 6);

  // Weather drift
  const base = WEATHER_BASE[state.weather];
  state.temperature = base.temp + Math.sin(elapsed * 0.02) * 1.2;
  state.humidity = THREE.MathUtils.clamp(base.humidity + Math.sin(elapsed * 0.015) * 5, 0, 100);
  state.windSpeed = Math.max(0.5, base.wind + Math.sin(elapsed * 0.3) * 1.5);

  if (camTween) {
    camTween.t += dt / 1.2;
    const k = 1 - Math.pow(1 - Math.min(camTween.t, 1), 3);
    camera.position.lerpVectors(camTween.fromPos, camTween.toPos, k);
    controls.target.lerpVectors(camTween.fromTgt, camTween.toTgt, k);
    if (camTween.t >= 1) camTween = null;
  }

  env.update(dt, { weather: WEATHER_ENV[state.weather], windSpeed: state.windSpeed, time: elapsed });
  controls.update();
  ui.updateUI({
    roofPosition: state.roofPct, ra: state.raHours, dec: state.decDeg,
    tracking: state.tracking, parked: state.parked, interiorLight: state.interior,
    weather: state.weather, temperature: state.temperature, humidity: state.humidity,
    windSpeed: state.windSpeed, safety: state.safety, warning: state.warning,
    simulationSpeed: state.speed, camera: state.camera, counterweight: state.counterweight,
  });
  renderer.render(scene, camera);
}
applyPose();
animate();
