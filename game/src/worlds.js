// The Kestrel Reach: eight worlds, each painted as a place, not a dot.
// Positions are on the 1280x720 field; the map occupies the left ~880px and the
// right column is the ship's ledger. Leg costs are priced in fuel from each world.
export const SECTOR = [
  { name: 'KESSLER', kind: 'giant', x: 636, y: 148, r: 62, moons: 2, blurb: 'Striped ringed gas giant — holds the last tide chart', accent: '#f2a93b' },
  { name: 'NAIAD', kind: 'hurricane', x: 296, y: 208, r: 46, blurb: 'Teal hurricane world — fuel scoop, shortcut lane', accent: '#2dd4bf' },
  { name: 'VEX', kind: 'storm', x: 758, y: 372, r: 40, blurb: 'Violet storm world — salvage in the lightning', accent: '#a78bfa' },
  { name: 'EMBERWICK', kind: 'lava', x: 176, y: 468, r: 44, blurb: 'Lava world, glowing cracks — rover landing, crew rescue', accent: '#ff6b35' },
  { name: 'RIME', kind: 'ice', x: 556, y: 512, r: 38, blurb: 'Ice world, crevasses — rescue before SOL 17', accent: '#bfe8ff' },
  { name: 'BRINE', kind: 'lost', x: 812, y: 122, r: 32, blurb: 'Already LOST to the tide — went silent 02:47', accent: '#8fa0bd' },
  { name: 'DUSK', kind: 'rock', x: 428, y: 342, r: 30, blurb: 'Barren rock, derelict mine — salvage + contract', accent: '#9a8f7a' },
  { name: 'THISTLE', kind: 'garden', x: 732, y: 505, r: 50, blurb: 'Garden world — evac deadline SOL 21, 214/300 souls rescued', accent: '#7ec850' },
];

/** Priced legs, in fuel, keyed "FROM>TO". The dilemma math on the cover reads off this table. */
export const LEG_COSTS = {
  'NAIAD>KESSLER': 16, 'NAIAD>EMBERWICK': 18, 'NAIAD>THISTLE': 24, 'NAIAD>DUSK': 8,
  'NAIAD>VEX': 20, 'NAIAD>RIME': 22,
  'EMBERWICK>RIME': 12, 'EMBERWICK>THISTLE': 24, 'EMBERWICK>DUSK': 14, 'EMBERWICK>KESSLER': 20,
  'EMBERWICK>VEX': 16, 'EMBERWICK>NAIAD': 18,
  'KESSLER>VEX': 9, 'KESSLER>RIME': 15, 'KESSLER>DUSK': 12, 'KESSLER>NAIAD': 16,
  'KESSLER>THISTLE': 21, 'KESSLER>EMBERWICK': 20,
  'DUSK>VEX': 10, 'DUSK>RIME': 14, 'DUSK>THISTLE': 19, 'DUSK>NAIAD': 8,
  'DUSK>KESSLER': 12, 'DUSK>EMBERWICK': 14,
  'VEX>RIME': 11, 'VEX>THISTLE': 17, 'VEX>NAIAD': 20, 'VEX>KESSLER': 9,
  'VEX>DUSK': 10, 'VEX>EMBERWICK': 16,
  'RIME>THISTLE': 13, 'RIME>VEX': 11, 'RIME>KESSLER': 15, 'RIME>DUSK': 14,
  'RIME>NAIAD': 22, 'RIME>EMBERWICK': 12,
  'THISTLE>NAIAD': 24, 'THISTLE>EMBERWICK': 24, 'THISTLE>RIME': 13, 'THISTLE>VEX': 17,
  'THISTLE>KESSLER': 21, 'THISTLE>DUSK': 19,
};

/** Deterministic random: same seed, same stars, same frame — the run-gate demands it. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function band(ctx, x, y, r, y0, y1, color) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x - r, y + y0, r * 2, y1 - y0);
  ctx.restore();
}

/** Paint one world at its sector position. `t` is a fixed phase (0 in shots) so the frame is stable. */
export function paintWorld(ctx, world, t) {
  const { x, y, r } = world;
  ctx.save();
  if (world.kind === 'giant') {
    // KESSLER: amber bands over a deep disc, a tilted ring, two moons.
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#f7c873');
    grad.addColorStop(0.55, '#d99a35');
    grad.addColorStop(1, '#7a4d16');
    circle(ctx, x, y, r, grad);
    band(ctx, x, y, r, -r * 0.55, -r * 0.28, '#8a5a1c');
    band(ctx, x, y, r, -r * 0.12, r * 0.1, '#e8b45c');
    band(ctx, x, y, r, r * 0.3, r * 0.58, '#6e4212');
    band(ctx, x, y, r, r * 0.62, r * 0.8, '#c98f2e');
    ctx.strokeStyle = 'rgba(242,169,59,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.45, r * 0.32, -0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(242,169,59,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r * 0.42, -0.28, 0, Math.PI * 2);
    ctx.stroke();
    circle(ctx, x + r * 1.15, y - r * 0.85, 7, '#e8eef7');
    circle(ctx, x - r * 1.3, y + r * 0.7, 5, '#c9d4e8');
  } else if (world.kind === 'hurricane') {
    // NAIAD: teal disc, a spiral storm and a calm eye.
    const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#5eead4');
    grad.addColorStop(0.6, '#149a8a');
    grad.addColorStop(1, '#0a4a44');
    circle(ctx, x, y, r, grad);
    ctx.strokeStyle = 'rgba(232,238,247,0.55)';
    ctx.lineWidth = 4;
    for (let arm = 0; arm < 3; arm += 1) {
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 1.6; a += 0.25) {
        const rr = r * 0.18 + (a / (Math.PI * 1.6)) * r * 0.78;
        const px = x + Math.cos(a + (arm * Math.PI * 2) / 3 + t) * rr;
        const py = y + Math.sin(a + (arm * Math.PI * 2) / 3 + t) * rr * 0.9;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    circle(ctx, x, y, r * 0.2, '#eafffb');
    circle(ctx, x, y, r * 0.11, '#0a4a44');
  } else if (world.kind === 'storm') {
    // VEX: violet disc, jagged lightning, dark storm bands.
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#c4b5fd');
    grad.addColorStop(0.6, '#6d28d9');
    grad.addColorStop(1, '#2e1065');
    circle(ctx, x, y, r, grad);
    band(ctx, x, y, r, -r * 0.4, -r * 0.15, '#4c1d95');
    band(ctx, x, y, r, r * 0.25, r * 0.5, '#3b0764');
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, y - r * 0.7);
    ctx.lineTo(x - r * 0.1, y - r * 0.2);
    ctx.lineTo(x - r * 0.35, y + r * 0.1);
    ctx.lineTo(x, y + r * 0.65);
    ctx.stroke();
    circle(ctx, x + r * 0.45, y - r * 0.4, 4, '#fef08a');
  } else if (world.kind === 'lava') {
    // EMBERWICK: dark basalt, glowing cracks, a bright vent.
    const grad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#3f1d12');
    grad.addColorStop(0.6, '#1c0d08');
    grad.addColorStop(1, '#0d0503');
    circle(ctx, x, y, r, grad);
    ctx.strokeStyle = '#ff6b35';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y - r * 0.1);
    ctx.lineTo(x - r * 0.3, y + r * 0.15);
    ctx.lineTo(x, y - r * 0.25);
    ctx.lineTo(x + r * 0.4, y + r * 0.3);
    ctx.lineTo(x + r * 0.8, y - r * 0.05);
    ctx.stroke();
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y + r * 0.55);
    ctx.lineTo(x - r * 0.1, y + r * 0.35);
    ctx.lineTo(x + r * 0.3, y + r * 0.6);
    ctx.stroke();
    circle(ctx, x + r * 0.15, y - r * 0.35, 8, '#ff8c42');
    circle(ctx, x + r * 0.15, y - r * 0.35, 4, '#ffe08a');
  } else if (world.kind === 'ice') {
    // RIME: pale ice, blue crevasses, a glinting ridge.
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#f0f9ff');
    grad.addColorStop(0.6, '#a5d8f5');
    grad.addColorStop(1, '#5b8fb5');
    circle(ctx, x, y, r, grad);
    ctx.strokeStyle = '#2f6da3';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y - r * 0.2);
    ctx.lineTo(x - r * 0.2, y + r * 0.1);
    ctx.lineTo(x + r * 0.2, y - r * 0.3);
    ctx.lineTo(x + r * 0.7, y + r * 0.15);
    ctx.stroke();
    ctx.strokeStyle = '#7cc4ea';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.5, y + r * 0.5);
    ctx.lineTo(x, y + r * 0.25);
    ctx.lineTo(x + r * 0.55, y + r * 0.55);
    ctx.stroke();
    circle(ctx, x - r * 0.3, y - r * 0.45, 3, '#ffffff');
  } else if (world.kind === 'lost') {
    // BRINE: half-drowned in the tide — grey disc, pale wash over the right side.
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#6b7a90');
    grad.addColorStop(1, '#2c3547');
    circle(ctx, x, y, r, grad);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(207,214,255,0.55)';
    ctx.fillRect(x, y - r, r, r * 2);
    ctx.fillStyle = 'rgba(207,214,255,0.35)';
    ctx.fillRect(x - r * 0.4, y - r, r * 0.4, r * 2);
    ctx.restore();
  } else if (world.kind === 'rock') {
    // DUSK: barren rock, crater pits, a derelict mine light.
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#b8a88f');
    grad.addColorStop(0.6, '#7a6a52');
    grad.addColorStop(1, '#453a2c');
    circle(ctx, x, y, r, grad);
    circle(ctx, x - r * 0.3, y - r * 0.2, 7, '#5d4f3c');
    circle(ctx, x + r * 0.35, y + r * 0.25, 5, '#5d4f3c');
    circle(ctx, x + r * 0.1, y - r * 0.45, 4, '#6e5c44');
    circle(ctx, x + r * 0.45, y - r * 0.1, 3, '#ffd166');
  } else {
    // THISTLE: garden world — green seas, pale cloud swirls, a bright shore.
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    grad.addColorStop(0, '#a3e635');
    grad.addColorStop(0.55, '#4d9b3a');
    grad.addColorStop(1, '#1d4d24');
    circle(ctx, x, y, r, grad);
    ctx.fillStyle = '#2f7fb5';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y + r * 0.3, r * 0.42, r * 0.2, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + r * 0.4, y - r * 0.35, r * 0.3, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,249,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.1, r * 0.55, r * 0.14, 0.3, 0.3, 2.4);
    ctx.stroke();
  }
  ctx.restore();
}
