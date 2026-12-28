# NightWatch Observatory

A standalone, real-time 3D astronomical observatory simulator built with
Three.js. No real hardware is accessed — everything is simulated.

## Run it

```bash
npm install
npm run dev        # open the printed localhost URL
```

Production build:

```bash
npm run build
npm run preview
```

## What is inside

- **Environment** (`js/environment.js`) — 3,200-star dome, glowing Moon,
  rolling hills, distant mountains, 40 wind-swaying trees, 600 instanced
  grass tufts, gravel path, drifting clouds and rain particles.
- **Observatory** (`js/observatory.js`) — 4×4 m wooden building on a concrete
  foundation, hinged door (click it), twin roof rails, sliding roll-off roof,
  red interior light and a workstation with two monitors.
- **Telescope** (`js/telescope.js`) — white refractor with black dew shield,
  focuser/camera, guide scope and counterweights on a German equatorial mount
  with real RA/DEC pivots on a concrete pier.
- **Controls** (`js/ui.js`, `styles.css`) — right-hand dark control panel:
  roof, park/unpark, tracking, RA/DEC, interior light, weather, simulated
  temperature/humidity/wind, roof & telescope position, safety status and
  simulation speed (1–60×).

## Safety logic

- Roof will not close until the telescope is parked.
- Rain/storm stops tracking, parks the telescope and then auto-closes the roof.
- Roof cannot be opened in rain or storm weather. Blocked actions show a
  warning in the panel.

## Cameras

Orbit with the mouse (drag / scroll / right-drag). Preset buttons fly to
Overview, Interior, Telescope close-up and Top-down views.
