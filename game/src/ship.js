// SV GULLWING — a gull-winged survey cutter: a slim hull, swept wings, twin amber
// engines with a visible thrust trail and a dashed drift vector. No drawing
// happens anywhere else; the map, the cover and the live game all call drawShip.
import { worldByName } from './tide.js';

/** Ship position on the map: at its world, or mid-leg along the leg curve (`t` 0..1). */
export function shipPosition(state, t = 0.55) {
  if (!state.leg) {
    const at = worldByName(state.at);
    return { x: at.x, y: at.y - at.r - 44, leg: null };
  }
  const from = worldByName(state.leg.from);
  const to = worldByName(state.leg.to);
  const mx = (from.x + to.x) / 2;
  const my = Math.min(from.y, to.y) - 70;
  const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * mx + t * t * to.x;
  const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * my + t * t * to.y;
  return { x, y, leg: state.leg };
}

/** The leg's curved path, for the dashed route line. */
export function legPath(state) {
  if (!state.leg) return null;
  const from = worldByName(state.leg.from);
  const to = worldByName(state.leg.to);
  return {
    x0: from.x, y0: from.y,
    cx: (from.x + to.x) / 2, cy: Math.min(from.y, to.y) - 70,
    x1: to.x, y1: to.y,
  };
}

/** Draw the cutter at (x, y), nose pointing along `angle`, scale `s`. */
export function drawShip(ctx, x, y, angle, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  // Thrust trail: two amber gradients streaming back from the engines.
  const trail = ctx.createLinearGradient(-14, 0, -64, 0);
  trail.addColorStop(0, 'rgba(242,169,59,0.9)');
  trail.addColorStop(1, 'rgba(242,169,59,0)');
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.moveTo(-12, -7);
  ctx.lineTo(-62, -3);
  ctx.lineTo(-62, 3);
  ctx.lineTo(-12, 7);
  ctx.fill();
  // Gull wings: swept back, pale hull with an amber edge.
  ctx.fillStyle = '#dfe8f5';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-6, -20);
  ctx.lineTo(-16, -20);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-16, 20);
  ctx.lineTo(-6, 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f2a93b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Hull spine and twin engine glows.
  ctx.fillStyle = '#8fa0bd';
  ctx.fillRect(-14, -3, 30, 6);
  ctx.fillStyle = '#f2a93b';
  ctx.beginPath();
  ctx.arc(-13, -6, 3.5, 0, Math.PI * 2);
  ctx.arc(-13, 6, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(-13, -6, 1.6, 0, Math.PI * 2);
  ctx.arc(-13, 6, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Drift vector: dashed line ahead of the nose.
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(242,169,59,0.65)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(58, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#f2a93b';
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(54, -4);
  ctx.lineTo(54, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
