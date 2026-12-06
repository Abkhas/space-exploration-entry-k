// TIDEFALL economy: one state object, every number reconciled from it.
// The Pale Tide is swallowing the Kestrel Reach. Captain Mara Venn flies SV GULLWING,
// a gull-winged survey cutter, to rescue who can still be saved before SOL 21.
// No drawing and no browser in here: pure rules, so shots, the live game and the
// run-gate all read the same numbers and no hull/fuel figure can drift apart.
import { LEG_COSTS, SECTOR } from './worlds.js';

export const FUEL_MAX = 60;
export const HULL_MAX = 100;
export const CHARTS_MAX = 4;
export const CONTRACTS_MAX = 12;
export const RESCUED_MAX = 300;
export const EVAC_DEADLINE_SOL = 21;
/** The tide takes RIME on this SOL and EMBERWICK on this SOL (counted from SOL 14). */
export const TIDE_TAKES = { RIME: 17, EMBERWICK: 19 };
export const SHORTCUT_SAVING = 4;

/** The canonical opening state: SOL 14, anchored at NAIAD, fuel 51. Everything later derives from it. */
export function createState() {
  return {
    sol: 14,
    at: 'NAIAD',
    fuel: 51,
    hull: 88,
    crew: 16,
    salvage: 96,
    charts: 2,
    contracts: 7,
    rescued: 214,
    shortcut: false,
    crystal: false,
    thistleDone: false,
    kesslerSkipped: false,
    lost: ['BRINE'],
    tideDay: 0,
    log: [],
    result: null, // 'saved' | 'lost-fuel' | 'lost-hull' | 'lost-tide'
    leg: null, // { from, to, cost, ride } while flying
    rover: null,
    scan: null,
  };
}

export function worldByName(name) {
  return SECTOR.find((w) => w.name === name) || null;
}

export function isLost(state, name) {
  return state.lost.includes(name);
}

export function tideTakesOn(name) {
  return TIDE_TAKES[name] ?? null;
}

/** Days until the tide takes `name` from the state's SOL; null when it never takes it. */
export function daysUntilTide(state, name) {
  const takes = tideTakesOn(name);
  if (takes === null) return null;
  return takes - state.sol;
}

/** Fuel a leg costs from the state's current world, shortcut applied when found. */
export function legCost(state, to) {
  const key = `${state.at}>${to}`;
  const base = LEG_COSTS[key];
  if (base === undefined) return null;
  const cost = state.shortcut ? Math.max(4, base - SHORTCUT_SAVING) : base;
  return { base, cost, shortcut: state.shortcut && cost < base };
}

/** Ride the tide instead of burning: 0 fuel, hull −18, salvage +60, tide +1 day. */
export function rideTheTide(state) {
  state.fuel = state.fuel; // unchanged: the tide carries the ship for free
  state.hull = Math.max(0, state.hull - 18);
  state.salvage += 60;
  state.tideDay += 1;
  state.sol += 1;
  if (state.hull <= 0) state.result = 'lost-hull';
  return state;
}

/** Fly a priced leg. Returns false when the leg is impossible (lost world, unknown route, no fuel). */
export function flyLeg(state, to) {
  if (isLost(state, to) || to === state.at) return false;
  const leg = legCost(state, to);
  if (leg === null || state.fuel < leg.cost) return false;
  state.fuel -= leg.cost;
  state.sol += 1;
  const from = state.at;
  state.at = to;
  state.leg = { from, to, cost: leg.cost, base: leg.base, ride: false };
  advanceTide(state);
  if (state.fuel <= 0) state.result = 'lost-fuel';
  return true;
}

/** The tide advances one SOL: worlds whose day has come are lost. */
export function advanceTide(state) {
  for (const name of Object.keys(TIDE_TAKES)) {
    if (state.sol >= TIDE_TAKES[name] && !state.lost.includes(name)) {
      state.lost.push(name);
      if (state.at === name) state.result = 'lost-tide';
    }
  }
  if (state.sol >= EVAC_DEADLINE_SOL && state.rescued < RESCUED_MAX) state.result = 'lost-tide';
}

/** NAIAD scan: finds the shortcut lane (−4 fuel/leg from now on). Free, same SOL. */
export function scanNaiad(state) {
  if (state.at !== 'NAIAD' || state.shortcut) return false;
  state.shortcut = true;
  state.scan = { world: 'NAIAD', progress: 100, found: 'shortcut' };
  return true;
}

/** EMBERWICK rover landing: hull 88 → 76 (−12), crystal +1 chart, crew +6, salvage +12, rescued +6. */
export function landRover(state) {
  if (state.at !== 'EMBERWICK' || state.crystal) return false;
  const hullBefore = state.hull;
  state.hull = Math.max(0, state.hull - 12);
  state.charts += 1;
  state.crew += 6;
  state.salvage += 12;
  state.rescued += 6;
  state.crystal = true;
  state.rover = { hullBefore, hullAfter: state.hull };
  if (state.hull <= 0) state.result = 'lost-hull';
  return true;
}

/** THISTLE evac: +80 souls, one contract closed, mission complete at 300. */
export function evacThistle(state) {
  if (state.at !== 'THISTLE' || state.thistleDone) return false;
  state.rescued = Math.min(RESCUED_MAX, state.rescued + 80);
  state.contracts = Math.min(CONTRACTS_MAX, state.contracts + 1);
  state.thistleDone = true;
  if (state.rescued >= RESCUED_MAX) state.result = 'saved';
  return true;
}

/** KESSLER tide chart: +1 chart, +40 salvage. */
export function recoverChart(state) {
  if (state.at !== 'KESSLER' || state.charts >= CHARTS_MAX) return false;
  state.charts += 1;
  state.salvage += 40;
  return true;
}

/** VEX salvage run: +30 salvage, hull −6 in the storm. */
export function salvageVex(state) {
  if (state.at !== 'VEX') return false;
  state.salvage += 30;
  state.hull = Math.max(0, state.hull - 6);
  if (state.hull <= 0) state.result = 'lost-hull';
  return true;
}

/** RIME rescue: +40 souls, hull −4 in the ice. */
export function rescueRime(state) {
  if (state.at !== 'RIME' || isLost(state, 'RIME')) return false;
  state.rescued = Math.min(RESCUED_MAX, state.rescued + 40);
  state.hull = Math.max(0, state.hull - 4);
  if (state.hull <= 0) state.result = 'lost-hull';
  return true;
}

/** DUSK derelict boarding: +50 salvage, one evac contract unlocked, hull −4. */
export function boardDusk(state) {
  if (state.at !== 'DUSK') return false;
  state.salvage += 50;
  state.contracts = Math.min(CONTRACTS_MAX, state.contracts + 1);
  state.hull = Math.max(0, state.hull - 4);
  if (state.hull <= 0) state.result = 'lost-hull';
  return true;
}

/** NAIAD fuel scoop: +10 fuel, capped at the tank. */
export function scoopNaiad(state) {
  if (state.at !== 'NAIAD') return false;
  state.fuel = Math.min(FUEL_MAX, state.fuel + 10);
  return true;
}

/** One-line resource summary, used by the HUD and the shots so both always agree. */
export function resourceLine(state) {
  return `FUEL ${state.fuel}/${FUEL_MAX} · HULL ${state.hull}% · CREW ${state.crew} · SALVAGE ${state.salvage} · CHARTS ${state.charts}/${CHARTS_MAX} · CONTRACTS ${state.contracts}/${CONTRACTS_MAX} · RESCUED ${state.rescued}/${RESCUED_MAX} · SOL ${state.sol}`;
}
