// The EMBERWICK rover: a second mode. The rover lands (HULL 88 → 76, −12, printed
// on the shot so the drop reconciles), drives to the beacon, and secures the tide
// crystal: +1 chart, crew +6, salvage +12, rescued +6. Arrow keys / A D drive it;
// reaching the beacon ends the mode.
export function createRover() {
  return {
    x: 170, y: 560, // starts at the lander, bottom-left of the surface view
    beaconX: 760, beaconY: 420,
    crystal: false,
    speed: 260,
    reached: false,
  };
}

export function stepRover(rover, dt, direction) {
  if (rover.reached) return rover;
  rover.x = Math.min(1180, Math.max(90, rover.x + direction * rover.speed * dt));
  const dx = rover.beaconX - rover.x;
  const dy = rover.beaconY - rover.y;
  if (Math.abs(dx) < 46 && Math.abs(dy) < 46) rover.reached = true;
  return rover;
}

export function roverResult() {
  return {
    title: 'TIDE CRYSTAL SECURED',
    sub: 'CREW RESCUED 6 · CHARTS 2 → 3 · SALVAGE +12',
    hull: 'HULL 88 → 76 (−12 LANDING)',
  };
}
