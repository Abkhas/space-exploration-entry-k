// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between five screens:
// title, map, scan, rover and over (mission complete or the tide took the Reach).
//
// ?shot=1|2|3|4 stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?seed=N is accepted and ignored — the scenes are
// fixed states played forward from the same opening, so every run paints the same frame.
import { createState, evacThistle, flyLeg, landRover, legCost, recoverChart, rescueRime, rideTheTide, salvageVex, boardDusk, scanNaiad, scoopNaiad } from './tide.js';
import { SECTOR } from './worlds.js';
import { addLog, seedLog } from './log.js';
import { createRover, stepRover } from './rover.js';
import { createScan, stepScan } from './scan.js';
import { createRenderer, SCREEN_MAP, SCREEN_OVER, SCREEN_ROVER, SCREEN_SCAN, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const BEST_KEY = 'tidefall.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const { state, screen, ui } = stageShot(name);
  let painted = 0;
  function paint() {
    renderer.draw(state, screen, 0, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let state = createState();
  seedLog(state);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let selected = null;
  let rideArmed = false;
  let scan = null;
  let rover = null;
  let flightT = null;
  let accumulator = 0;
  let last = performance.now();

  const held = new Set();
  const pressed = [];
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.key.toLowerCase());
    pressed.push(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  canvas.addEventListener('click', (event) => {
    if (screen !== SCREEN_MAP) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    let nearest = null;
    let nearestD = 1e9;
    for (const w of SECTOR) {
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < w.r + 18 && d < nearestD) {
        nearest = w.name;
        nearestD = d;
      }
    }
    if (nearest) {
      if (selected === nearest) confirmFly();
      else selected = nearest;
    }
  });

  function announce(message) {
    status.textContent = message;
  }

  function arriveAt(world) {
    // World actions on arrival: each one prints its own log line with the reconciled numbers.
    if (world === 'KESSLER' && recoverChart(state)) {
      addLog(state, '12:05', 'KESSLER: last tide chart recovered. CHARTS 3/4, SALVAGE +40.', true);
    } else if (world === 'VEX' && salvageVex(state)) {
      addLog(state, '12:20', 'VEX salvage run: SALVAGE +30, HULL −6 in the storm.', true);
    } else if (world === 'RIME' && rescueRime(state)) {
      addLog(state, '12:40', 'RIME rescue: +40 souls aboard. RESCUED rises.', true);
    } else if (world === 'DUSK' && boardDusk(state)) {
      addLog(state, '12:55', 'DUSK derelict boarded: SALVAGE +50, new evac contract.', true);
    } else if (world === 'NAIAD' && scoopNaiad(state)) {
      addLog(state, '13:10', 'NAIAD scoop: FUEL +10, tank caps at 60.', true);
    }
    if (state.result) {
      screen = SCREEN_OVER;
      if (state.rescued > best) {
        best = state.rescued;
        saveBest(best);
      }
    }
  }

  function confirmFly() {
    if (!selected || selected === state.at) return;
    const cost = legCost(state, selected);
    if (!cost) return;
    if (rideArmed) {
      const from = state.at;
      rideTheTide(state);
      state.at = selected;
      state.leg = { from, to: selected, cost: 0, base: cost.base, ride: true };
      addLog(state, '13:30', `RODE THE TIDE to ${selected}: 0 FUEL, HULL −18, SALVAGE +60.`, true);
      rideArmed = false;
    } else {
      if (state.fuel < cost.cost) {
        announce(`Not enough fuel for ${selected}: ${cost.cost} needed, ${state.fuel} aboard.`);
        return;
      }
      flyLeg(state, selected);
      addLog(state, '13:30', `Flew to ${selected}: ${cost.cost} FUEL${cost.shortcut ? ' (−4 shortcut lane)' : ''}.`, true);
    }
    selected = null;
    flightT = 0;
    arriveAt(state.at);
  }

  function handleKeys() {
    if (pressed.length === 0) return;
    const keys = pressed.splice(0, pressed.length);
    for (const key of keys) {
      if (screen === SCREEN_TITLE && (key === 'enter' || key === ' ')) {
        screen = SCREEN_MAP;
        announce('Kestrel Reach. Choose a world: 1 to 8, Enter to fly.');
      } else if (screen === SCREEN_OVER && key === 'r') {
        state = createState();
        seedLog(state);
        screen = SCREEN_MAP;
        selected = null;
        rideArmed = false;
        announce('A new run. SOL 14, fuel 51.');
      } else if (screen === SCREEN_MAP) {
        if (key >= '1' && key <= '8') {
          selected = SECTOR[Number(key) - 1].name;
        } else if (key === 'enter' && selected) {
          confirmFly();
        } else if (key === 't') {
          rideArmed = !rideArmed;
          announce(rideArmed ? 'Ride the tide armed: 0 fuel, hull −18, salvage +60.' : 'Ride the tide off.');
        } else if (key === 's' && state.at === 'NAIAD' && !state.shortcut) {
          scan = createScan(SECTOR.find((w) => w.name === 'NAIAD'));
          screen = SCREEN_SCAN;
        } else if (key === 'r' && state.at === 'EMBERWICK' && !state.crystal) {
          rover = createRover();
          screen = SCREEN_ROVER;
        }
      } else if (screen === SCREEN_ROVER) {
        if (key === 'escape') {
          screen = SCREEN_MAP;
          rover = null;
        }
      }
    }
  }

  function step(dt) {
    handleKeys();
    if (screen === SCREEN_SCAN && scan) {
      stepScan(scan, dt);
      if (scan.done) {
        scanNaiad(state);
        addLog(state, '11:20', 'NAIAD scan complete: shortcut lane found, −4 FUEL/leg.', true);
        scan = null;
        screen = SCREEN_MAP;
      }
    } else if (screen === SCREEN_ROVER && rover) {
      let direction = 0;
      if (held.has('arrowleft') || held.has('a')) direction = -1;
      else if (held.has('arrowright') || held.has('d')) direction = 1;
      stepRover(rover, dt, direction);
      if (rover.reached) {
        landRover(state);
        addLog(state, '04:31', 'EMBERWICK: TIDE CRYSTAL SECURED, CREW +6.', true);
        rover = null;
        screen = SCREEN_MAP;
        if (state.result) screen = SCREEN_OVER;
      }
    } else if (screen === SCREEN_MAP && flightT !== null) {
      flightT += dt / 0.9;
      if (flightT >= 1) {
        flightT = null;
        state.leg = null;
      }
    }
    // THISTLE evac: standing on THISTLE with the evac open completes the mission.
    if (screen === SCREEN_MAP && state.at === 'THISTLE' && !state.thistleDone) {
      evacThistle(state);
      addLog(state, '09:12', 'THISTLE OPENS ITS DOORS: 300 SOULS SAFE.', true);
      screen = SCREEN_OVER;
      if (state.rescued > best) {
        best = state.rescued;
        saveBest(best);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      step(STEP);
      accumulator -= STEP;
    }
    const ui = { selected, shipT: flightT === null ? 0.55 : flightT, rover };
    renderer.draw(state, screen, best, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_ROVER) {
      screen = SCREEN_MAP;
      rover = null;
    }
  });

  announce('TIDEFALL. Press Enter to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
