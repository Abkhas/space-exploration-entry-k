// The NAIAD scan: a sweep ring that closes over the hurricane, then the findings.
// Scanning is free and takes no SOL — the prize is the shortcut lane: −4 fuel/leg.
// The trade-off is printed with the finding, never hidden: the storm cell costs
// HULL −6 if flown through, so the lane is the safe way to spend the saving.
export function createScan(world) {
  return { world: world.name, x: world.x, y: world.y, r: world.r, progress: 0, done: false };
}

export function stepScan(scan, dt) {
  if (scan.done) return scan;
  scan.progress = Math.min(100, scan.progress + dt * 55);
  if (scan.progress >= 100) scan.done = true;
  return scan;
}

export function scanFindings() {
  return [
    'SHORTCUT LANE FOUND — −4 FUEL/leg from now on',
    'STORM CELL: flying through costs HULL −6 — take the lane',
    'FUEL SCOOP READY: +10 FUEL at NAIAD, tank caps at 60',
  ];
}
