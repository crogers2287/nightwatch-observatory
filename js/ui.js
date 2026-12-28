// NightWatch Observatory — control panel UI (no Three.js dependency).
//
// Usage:
//   import { createUI, updateUI } from './js/ui.js';
//   const ui = createUI({
//     onAction(action),        // 'roof-open' | 'roof-close' | 'park' | 'unpark'
//                              // | 'tracking-start' | 'tracking-stop'
//     onWeather(weather),      // 'Clear' | 'Cloudy' | 'Rain' | 'Storm'
//     onSpeed(value),          // simulation speed multiplier (number)
//     onRA(hours),             // 0–24
//     onDEC(degrees),          // -90–90
//     onInterior(on),          // boolean
//     onCamera(preset),        // 'overview' | 'interior' | 'telescope' | 'top'
//     onCounterweight(value),  // 0–100 (percent)
//   });
//   ui.updateUI(state);        // or the exported updateUI(state)
//   ui.destroy();
//
// Accepted state shape (all fields optional; nested or flat forms supported):
//   { roofPosition|roof:{position}, ra|telescope:{ra,dec,tracking,parked,counterweight},
//     dec, tracking, parked, interiorLight|interior, weather|weather:{type},
//     temperature|temp, humidity, windSpeed|wind, safety|safety:{status,safe,warning},
//     warning, simulationSpeed|speed, camera, counterweight }

const WEATHERS = ['Clear', 'Cloudy', 'Rain', 'Storm'];
const CAMERAS = [
  ['Overview', 'overview'],
  ['Interior', 'interior'],
  ['Telescope', 'telescope'],
  ['Top', 'top'],
];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const pick = (obj, ...keys) => {
  for (const key of keys) {
    if (obj && obj[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return undefined;
};
const formatRA = (hours) => {
  const total = ((num(hours, 0) % 24) + 24) % 24;
  const h = Math.floor(total);
  const m = Math.floor((total - h) * 60);
  const s = Math.floor(((total - h) * 60 - m) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
const formatDEC = (deg) => {
  const sign = num(deg, 0) < 0 ? '-' : '+';
  const a = Math.abs(num(deg, 0));
  const d = Math.floor(a);
  const m = Math.floor((a - d) * 60);
  const s = Math.floor(((a - d) * 60 - m) * 60);
  return `${sign}${String(d).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
const matchWeather = (value) =>
  WEATHERS.find((w) => String(value).toLowerCase() === w.toLowerCase()) || null;

let activeInstance = null;

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(label, { primary = false, danger = false } = {}) {
  const b = el('button', `nw-btn${primary ? ' primary' : ''}${danger ? ' danger' : ''}`, label);
  b.type = 'button';
  return b;
}

export function createUI(callbacks = {}, options = {}) {
  const cb = callbacks || {};
  const root = el('div');
  root.id = 'nightwatch-ui';

  const toggle = el('button', 'nw-toggle', '☰ NightWatch Controls');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => {
    const expanded = root.classList.toggle('expanded');
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? '✕ NightWatch Controls' : '☰ NightWatch Controls';
  });
  root.appendChild(toggle);

  const body = el('div', 'nw-body');
  root.appendChild(body);

  const title = el('h1');
  title.appendChild(el('span', 'star', '✦'));
  title.appendChild(document.createTextNode(' NightWatch Observatory'));
  body.appendChild(title);
  body.appendChild(el('p', 'subtitle', 'Control Panel'));

  const warning = el('div', 'nw-warning', '⚠ Warning');
  body.appendChild(warning);

  // Safety
  const safetySection = el('section', 'nw-section');
  safetySection.appendChild(el('h2', '', 'Safety'));
  const safetyRow = el('div', 'nw-safety');
  const safetyDot = el('span', 'dot');
  const safetyText = el('div');
  const safetyLabel = el('span', 'label', 'Safe');
  const safetyDetail = el('span', 'detail', 'No warnings');
  safetyText.append(safetyLabel, safetyDetail);
  safetyRow.append(safetyDot, safetyText);
  safetySection.appendChild(safetyRow);
  body.appendChild(safetySection);

  // Weather + environment
  const weatherSection = el('section', 'nw-section');
  weatherSection.appendChild(el('h2', '', 'Weather'));
  const weatherRow = el('div', 'nw-btn-row');
  const weatherButtons = {};
  for (const weather of WEATHERS) {
    const b = button(weather);
    b.dataset.weather = weather;
    b.addEventListener('click', () => {
      for (const [key, btn] of Object.entries(weatherButtons)) btn.classList.toggle('active', key === weather);
      cb.onWeather?.(weather);
    });
    weatherButtons[weather] = b;
    weatherRow.appendChild(b);
  }
  weatherSection.appendChild(weatherRow);
  const envList = el('dl', 'nw-grid');
  const envTemp = el('dd'); const envHumidity = el('dd'); const envWind = el('dd');
  envList.append(
    el('dt', '', 'Temperature'), envTemp,
    el('dt', '', 'Humidity'), envHumidity,
    el('dt', '', 'Wind'), envWind,
  );
  weatherSection.appendChild(envList);
  body.appendChild(weatherSection);

  // Roof
  const roofSection = el('section', 'nw-section');
  roofSection.appendChild(el('h2', '', 'Roof'));
  const roofBtnRow = el('div', 'nw-btn-row');
  const roofOpenBtn = button('Open Roof', { primary: true });
  roofOpenBtn.addEventListener('click', () => cb.onAction?.('roof-open'));
  const roofCloseBtn = button('Close Roof', { danger: true });
  roofCloseBtn.addEventListener('click', () => cb.onAction?.('roof-close'));
  roofBtnRow.append(roofOpenBtn, roofCloseBtn);
  roofSection.appendChild(roofBtnRow);
  const roofLine = el('div', 'nw-readout-line');
  roofLine.append(el('span', '', 'Roof Position'));
  const roofPct = el('span', '', '0%');
  roofLine.appendChild(roofPct);
  roofSection.appendChild(roofLine);
  const roofMeter = el('div', 'nw-meter');
  const roofFill = el('span');
  roofMeter.appendChild(roofFill);
  roofSection.appendChild(roofMeter);
  body.appendChild(roofSection);

  // Telescope actions
  const teleSection = el('section', 'nw-section');
  teleSection.appendChild(el('h2', '', 'Telescope'));
  const actionRow = el('div', 'nw-btn-row');
  const parkBtn = button('Park');
  parkBtn.addEventListener('click', () => cb.onAction?.('park'));
  const unparkBtn = button('Unpark');
  unparkBtn.addEventListener('click', () => cb.onAction?.('unpark'));
  const trackStartBtn = button('Start Tracking', { primary: true });
  trackStartBtn.addEventListener('click', () => cb.onAction?.('tracking-start'));
  const trackStopBtn = button('Stop Tracking');
  trackStopBtn.addEventListener('click', () => cb.onAction?.('tracking-stop'));
  actionRow.append(parkBtn, unparkBtn, trackStartBtn, trackStopBtn);
  teleSection.appendChild(actionRow);

  const readoutGrid = el('div', 'nw-readouts');
  const raReadout = el('div', 'nw-readout');
  raReadout.append(el('div', 'name', 'RA'));
  const raValue = el('div', 'value', '0.00');
  const raFormatted = el('div', 'formatted', '00:00:00');
  raReadout.append(raValue, raFormatted);
  const decReadout = el('div', 'nw-readout');
  decReadout.append(el('div', 'name', 'DEC'));
  const decValue = el('div', 'value', '0.0°');
  const decFormatted = el('div', 'formatted', '+00:00:00');
  decReadout.append(decValue, decFormatted);
  readoutGrid.append(raReadout, decReadout);
  teleSection.appendChild(readoutGrid);
  body.appendChild(teleSection);

  // RA / DEC controls
  const coordSection = el('section', 'nw-section');
  coordSection.appendChild(el('h2', '', 'Coordinates'));
  function coordField(label, min, max, step, initial, onInput, onNumber, valueEl, formattedEl) {
    const field = el('div', 'nw-field');
    const lab = el('label', '', label);
    const out = el('output', '', String(initial));
    lab.appendChild(out);
    const range = document.createElement('input');
    range.type = 'range';
    range.className = 'nw-range';
    range.min = String(min);
    range.max = String(max);
    range.step = String(step);
    range.value = String(initial);
    range.addEventListener('input', () => {
      const v = num(range.value);
      out.textContent = range.value;
      onInput(v);
    });
    const numberRow = el('div', 'nw-number-row');
    const number = document.createElement('input');
    number.type = 'number';
    number.min = String(min);
    number.max = String(max);
    number.step = String(step);
    number.value = String(initial);
    number.addEventListener('change', () => {
      const v = clamp(num(number.value, initial), min, max);
      range.value = String(v);
      out.textContent = String(v);
      onInput(v);
    });
    numberRow.appendChild(number);
    field.append(lab, range, numberRow);
    coordSection.appendChild(field);
    return { range, number, out, sync(v) {
      out.textContent = String(v);
      if (document.activeElement !== range) range.value = String(v);
      if (document.activeElement !== number) number.value = String(v);
    } };
  }
  const raField = coordField('RA (hours)', 0, 24, 0.01, 0, (v) => cb.onRA?.(v), null, raValue, raFormatted);
  const decField = coordField('DEC (degrees)', -90, 90, 0.1, 0, (v) => cb.onDEC?.(v), null, decValue, decFormatted);

  // Counterweight
  const cwField = el('div', 'nw-field');
  const cwLab = el('label', '', 'Counterweight');
  const cwOut = el('output', '', '50%');
  cwLab.appendChild(cwOut);
  const cwRange = document.createElement('input');
  cwRange.type = 'range';
  cwRange.className = 'nw-range';
  cwRange.min = '0'; cwRange.max = '100'; cwRange.step = '1'; cwRange.value = '50';
  cwRange.addEventListener('input', () => {
    cwOut.textContent = `${cwRange.value}%`;
    cb.onCounterweight?.(num(cwRange.value));
  });
  cwField.append(cwLab, cwRange);
  coordSection.appendChild(cwField);
  body.appendChild(coordSection);

  // Interior light
  const interiorSection = el('section', 'nw-section');
  interiorSection.appendChild(el('h2', '', 'Interior'));
  const interiorRow = el('label', 'nw-switch-row');
  interiorRow.appendChild(el('span', '', 'Interior Light'));
  const interiorInput = document.createElement('input');
  interiorInput.type = 'checkbox';
  const interiorSwitch = el('span', 'nw-switch');
  interiorInput.addEventListener('change', () => cb.onInterior?.(interiorInput.checked));
  interiorRow.append(interiorInput, interiorSwitch);
  interiorSection.appendChild(interiorRow);
  body.appendChild(interiorSection);

  // Simulation speed
  const speedSection = el('section', 'nw-section');
  speedSection.appendChild(el('h2', '', 'Simulation'));
  const speedField = el('div', 'nw-field');
  const speedLab = el('label', '', 'Simulation Speed');
  const speedOut = el('output', '', '1×');
  speedLab.appendChild(speedOut);
  const speedRange = document.createElement('input');
  speedRange.type = 'range';
  speedRange.className = 'nw-range';
  speedRange.min = '1'; speedRange.max = '60'; speedRange.step = '1'; speedRange.value = '1';
  speedRange.addEventListener('input', () => {
    const v = num(speedRange.value);
    speedOut.textContent = `${v}×`;
    cb.onSpeed?.(v);
  });
  speedField.append(speedLab, speedRange);
  speedSection.appendChild(speedField);
  body.appendChild(speedSection);

  // Camera presets
  const cameraSection = el('section', 'nw-section');
  cameraSection.appendChild(el('h2', '', 'Camera'));
  const cameraRow = el('div', 'nw-btn-row');
  const cameraButtons = {};
  for (const [label, preset] of CAMERAS) {
    const b = button(label);
    b.dataset.camera = preset;
    b.addEventListener('click', () => {
      for (const [key, btn] of Object.entries(cameraButtons)) btn.classList.toggle('active', key === preset);
      cb.onCamera?.(preset);
    });
    cameraButtons[preset] = b;
    cameraRow.appendChild(b);
  }
  cameraSection.appendChild(cameraRow);
  body.appendChild(cameraSection);

  (options.container || document.body).appendChild(root);

  function updateUI(state = {}) {
    const s = state || {};
    const telescope = s.telescope || {};

    const roofRaw = pick(s, 'roofPosition', 'roofOpenPct', 'roofPct', 'roofOpen');
    const roofObj = pick(s, 'roof');
    const roof = roofRaw !== undefined
      ? (typeof roofRaw === 'boolean' ? (roofRaw ? 100 : 0) : num(roofRaw))
      : roofObj ? num(pick(roofObj, 'position', 'openPct', 'pct', 'open'), 0) : 0;
    const roofClamped = clamp(roof, 0, 100);
    roofPct.textContent = `${Math.round(roofClamped)}%`;
    roofFill.style.width = `${roofClamped}%`;

    const ra = num(pick(s, 'ra', 'rightAscension'), num(pick(telescope, 'ra', 'rightAscension'), 0));
    const dec = num(pick(s, 'dec', 'declination'), num(pick(telescope, 'dec', 'declination'), 0));
    raValue.textContent = ra.toFixed(2);
    raFormatted.textContent = formatRA(ra);
    decValue.textContent = `${dec.toFixed(1)}°`;
    decFormatted.textContent = formatDEC(dec);
    raField.sync(ra);
    decField.sync(dec);

    const cw = clamp(num(pick(s, 'counterweight', 'counterweightPct'), num(pick(telescope, 'counterweight'), 50)), 0, 100);
    cwOut.textContent = `${Math.round(cw)}%`;
    if (document.activeElement !== cwRange) cwRange.value = String(cw);

    const tracking = pick(s, 'tracking', 'isTracking') ?? pick(telescope, 'tracking', 'isTracking') ?? false;
    const parked = pick(s, 'parked', 'isParked') ?? pick(telescope, 'parked', 'isParked') ?? false;
    parkBtn.classList.toggle('active', Boolean(parked));
    unparkBtn.classList.toggle('active', Boolean(!parked));
    trackStartBtn.classList.toggle('active', Boolean(tracking));
    trackStopBtn.classList.toggle('active', !tracking);

    let interior = pick(s, 'interiorLight', 'interior', 'lightsOn') ?? pick(telescope, 'interiorLight');
    if (interior && typeof interior === 'object') interior = pick(interior, 'light', 'on', 'value');
    if (interior !== undefined) interiorInput.checked = Boolean(interior);

    const weatherRaw = pick(s, 'weather', 'currentWeather') ?? pick(s.weather, 'type');
    const weather = typeof weatherRaw === 'object' ? pick(weatherRaw, 'type', 'name') : weatherRaw;
    const matched = matchWeather(weather);
    for (const [key, btn] of Object.entries(weatherButtons)) btn.classList.toggle('active', key === matched);

    const camera = typeof pick(s, 'camera') === 'string'
      ? pick(s, 'camera').toLowerCase()
      : pick(s.camera, 'preset');
    for (const [key, btn] of Object.entries(cameraButtons)) btn.classList.toggle('active', key === camera);

    envTemp.textContent = `${num(pick(s, 'temperature', 'temp'), pick(s.weather, 'temperature'), 0).toFixed(1)}°C`;
    envHumidity.textContent = `${Math.round(num(pick(s, 'humidity'), pick(s.weather, 'humidity'), 0))}%`;
    const wind = num(pick(s, 'windSpeed', 'wind'), num(pick(s.weather, 'windSpeed', 'wind'), 0));
    envWind.textContent = `${wind.toFixed(1)} km/h`;

    const speed = clamp(num(pick(s, 'simulationSpeed', 'speed', 'timeScale'), 1), 1, 60);
    speedOut.textContent = `${speed}×`;
    if (document.activeElement !== speedRange) speedRange.value = String(speed);

    const safety = s.safety || {};
    const safetyStatus = typeof safety === 'string'
      ? safety
      : pick(s, 'safetyStatus') ?? pick(safety, 'status') ?? (s.safe === false || safety.safe === false ? 'Unsafe' : 'Safe');
    const warningText = pick(s, 'warning', 'safetyMessage') ?? pick(safety, 'warning', 'message');
    safetyLabel.textContent = String(safetyStatus);
    safetyDetail.textContent = warningText ? String(warningText) : 'No warnings';
    const lower = String(safetyStatus).toLowerCase();
    safetyDot.className = `dot${lower.includes('unsafe') || lower.includes('danger') || lower.includes('critical') ? ' bad' : lower.includes('warn') || lower.includes('caution') ? ' warn' : ''}`;
    if (warningText) {
      warning.textContent = '';
      warning.append(el('strong', '', '⚠ Warning: '), document.createTextNode(String(warningText)));
      warning.classList.add('visible');
    } else {
      warning.classList.remove('visible');
    }
  }

  const instance = {
    element: root,
    root,
    updateUI,
    destroy() {
      if (activeInstance === instance) activeInstance = null;
      root.remove();
    },
  };
  activeInstance = instance;
  return instance;
}

export function updateUI(state) {
  activeInstance?.updateUI(state);
}

export default createUI;
