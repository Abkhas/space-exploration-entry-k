// The screenshot scenes behind ?shot=1..4. Each one builds its state by playing the
// real rules forward from the canonical opening — scan, fly, land, evac — so the
// frame is what a real playthrough looks like at that moment, and every number in
// it reconciles with the same state object. Same seed, same frame, every run.
import { createState, evacThistle, flyLeg, landRover, scanNaiad } from './tide.js';
import { addLog, seedLog } from './log.js';
import { createRover } from './rover.js';
import { SCREEN_MAP, SCREEN_OVER, SCREEN_ROVER, SCREEN_SCAN } from './render.js';

/** Shot 1 — the cover: SOL 14 at NAIAD, the lived dilemma, both priced options. */
function shotCover() {
  const state = createState();
  seedLog(state);
  addLog(state, '11:02', 'FUEL 51. KESSLER or EMBERWICK — not both.', true);
  return { state, screen: SCREEN_MAP, ui: { coverRoutes: true } };
}

/** Shot 2 — the NAIAD scan: sweep complete, shortcut lane found, trade-off printed. */
function shotScan() {
  const state = createState();
  seedLog(state);
  scanNaiad(state);
  addLog(state, '11:20', 'NAIAD scan complete: shortcut lane found, −4 FUEL/leg.', true);
  return { state, screen: SCREEN_SCAN, ui: { shipAngle: -0.5 } };
}

/** Shot 3 — the EMBERWICK rover: crystal secured, hull 88 → 76, crew +6. */
function shotRover() {
  const state = createState();
  seedLog(state);
  scanNaiad(state);
  flyLeg(state, 'EMBERWICK'); // 18 − 4 shortcut = 14 fuel: 51 → 37, SOL 14 → 15
  landRover(state); // hull 88 → 76, charts 2 → 3, crew 16 → 22, salvage 96 → 108, rescued 214 → 220
  addLog(state, '04:31', 'EMBERWICK: TIDE CRYSTAL SECURED, CREW +6.', true);
  const rover = createRover();
  rover.x = rover.beaconX - 30;
  rover.y = rover.beaconY + 12;
  rover.reached = true;
  return { state, screen: SCREEN_ROVER, ui: { rover } };
}

/** Shot 4 — the THISTLE arrival: 300 souls safe, mission complete. */
function shotArrival() {
  const staged = shotRover();
  const { state } = staged;
  flyLeg(state, 'THISTLE'); // 24 − 4 shortcut = 20 fuel: 37 → 17, SOL 15 → 16
  evacThistle(state); // rescued 220 → 300, contracts 7 → 8, result 'saved'
  addLog(state, '09:12', 'THISTLE OPENS ITS DOORS: 300 SOULS SAFE.', true);
  return { state, screen: SCREEN_OVER, ui: {} };
}

/**
 * Set up the named scene (1, 2, 3 or 4; any other value is the cover) and return
 * the state, the screen to draw and the UI hints for the renderer.
 */
export function stageShot(name) {
  if (name === '2') return shotScan();
  if (name === '3') return shotRover();
  if (name === '4') return shotArrival();
  return shotCover();
}
