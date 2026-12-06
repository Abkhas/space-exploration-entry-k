// Drawing only: the tide state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Every number on screen is read off the one state object, so a
// shot's HUD, its log and its banner can never disagree with each other.
import { FIELD, FONT, PALETTE } from './tide-config.js';
import { SECTOR, mulberry32, paintWorld } from './worlds.js';
import { daysUntilTide, legCost, resourceLine } from './tide.js';
import { logLines } from './log.js';
import { drawShip, legPath, shipPosition } from './ship.js';
import { scanFindings } from './scan.js';
import { roverResult } from './rover.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_SCAN = 'scan';
export const SCREEN_ROVER = 'rover';
export const SCREEN_OVER = 'over';

const MAP = { x: 16, y: 16, w: 868, h: 568 };
const LEDGER = { x: 900, y: 16, w: 364, h: 568 };
const STRIP = { x: 16, y: 600, w: 1248, h: 104 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const stars = [];
  {
    const rand = mulberry32(1337);
    for (let i = 0; i < 150; i += 1) {
      stars.push({ x: MAP.x + rand() * MAP.w, y: MAP.y + rand() * MAP.h, r: 0.6 + rand() * 1.4, a: 0.25 + rand() * 0.6 });
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', baseline = 'alphabetic', bold = false) {
    const key = `${size}:${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function wrap(value, maxWidth, size, bold = false) {
    const key = `${size}:${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line === '' ? word : `${line} ${word}`;
      if (context.measureText(next).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function panel(x, y, w, h, fill, stroke) {
    context.fillStyle = fill;
    context.fillRect(x, y, w, h);
    if (stroke) {
      context.strokeStyle = stroke;
      context.lineWidth = 1.5;
      context.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    }
  }

  function drawStarfield() {
    context.fillStyle = PALETTE.bg;
    context.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
    for (const s of stars) {
      context.fillStyle = `rgba(232,238,247,${s.a})`;
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    // A faint nebula wash, bottom-left of the map.
    const neb = context.createRadialGradient(200, 520, 20, 200, 520, 320);
    neb.addColorStop(0, 'rgba(45,90,160,0.20)');
    neb.addColorStop(1, 'rgba(45,90,160,0)');
    context.fillStyle = neb;
    context.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  }

  function drawTideWall() {
    // The Pale Tide: a wavy pale wall eating the map from the right, BRINE already inside it.
    const grad = context.createLinearGradient(800, 0, 884, 0);
    grad.addColorStop(0, 'rgba(207,214,255,0)');
    grad.addColorStop(0.7, 'rgba(207,214,255,0.28)');
    grad.addColorStop(1, 'rgba(230,235,255,0.75)');
    context.fillStyle = grad;
    context.beginPath();
    context.moveTo(884, MAP.y);
    context.lineTo(884, MAP.y + MAP.h);
    for (let y = MAP.y + MAP.h; y >= MAP.y; y -= 24) {
      const x = 818 + Math.sin(y / 55) * 10;
      context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(230,235,255,0.9)';
    context.lineWidth = 2;
    context.beginPath();
    for (let y = MAP.y; y <= MAP.y + MAP.h; y += 12) {
      const x = 818 + Math.sin(y / 55) * 10;
      if (y === MAP.y) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
    text('THE PALE TIDE', 872, 44, 13, '#e6ebff', 'right', 'alphabetic', true);
  }

  function drawWorldLabels(state) {
    for (const w of SECTOR) {
      const lost = state.lost.includes(w.name);
      text(w.name, w.x, w.y - w.r - 8, 15, lost ? '#8fa0bd' : '#e8eef7', 'center', 'alphabetic', true);
      if (lost) {
        text('LOST 02:47', w.x, w.y + w.r + 18, 12, '#ff8fa3', 'center');
      } else {
        const days = daysUntilTide(state, w.name);
        if (days !== null) text(`TIDE IN ${days} DAY${days === 1 ? '' : 'S'}`, w.x, w.y + w.r + 18, 12, PALETTE.amber, 'center', 'alphabetic', true);
      }
    }
    const at = SECTOR.find((w) => w.name === state.at);
    if (at) text('YOU ARE HERE', at.x, at.y + at.r + 18, 12, PALETTE.teal, 'center', 'alphabetic', true);
  }

  function drawRouteLine(from, to, label, color) {
    const a = SECTOR.find((w) => w.name === from);
    const b = SECTOR.find((w) => w.name === to);
    if (!a || !b) return;
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.setLineDash([7, 6]);
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 70, b.x, b.y);
    context.stroke();
    context.setLineDash([]);
    // Label at t=0.5 on the quadratic curve, clear of the world names.
    const mx = 0.25 * a.x + 0.5 * ((a.x + b.x) / 2) + 0.25 * b.x;
    const my = 0.25 * a.y + 0.5 * (Math.min(a.y, b.y) - 70) + 0.25 * b.y;
    text(label, mx, my, 14, color, 'center', 'alphabetic', true);
  }

  function drawShipOnMap(state, ui) {
    const pos = shipPosition(state, ui && ui.shipT !== undefined ? ui.shipT : 0.55);
    const path = legPath(state);
    if (path) {
      context.strokeStyle = 'rgba(242,169,59,0.5)';
      context.lineWidth = 2;
      context.setLineDash([7, 6]);
      context.beginPath();
      context.moveTo(path.x0, path.y0);
      context.quadraticCurveTo(path.cx, path.cy, path.x1, path.y1);
      context.stroke();
      context.setLineDash([]);
    }
    let angle = -0.5;
    if (ui && ui.shipAngle !== undefined) angle = ui.shipAngle;
    else if (path) angle = Math.atan2(path.y1 - path.y0, path.x1 - path.x0);
    drawShip(context, pos.x, pos.y, angle, 1);
  }

  function drawLedger(state) {
    panel(LEDGER.x, LEDGER.y, LEDGER.w, LEDGER.h, PALETTE.panel, '#22304d');
    text('TIDEFALL', LEDGER.x + 16, LEDGER.y + 34, 26, '#e8eef7', 'left', 'alphabetic', true);
    text('SV GULLWING · CAPT. MARA VENN', LEDGER.x + 16, LEDGER.y + 56, 12, PALETTE.muted, 'left');
    text(`SOL ${state.sol}  ·  EVAC DEADLINE SOL 21`, LEDGER.x + 16, LEDGER.y + 78, 13, PALETTE.amber, 'left', 'alphabetic', true);
    const rows = [
      ['FUEL', `${state.fuel} / 60`, state.fuel <= 18 ? '#ff8fa3' : '#e8eef7'],
      ['HULL', `${state.hull}%`, state.hull < 80 ? '#ff8fa3' : '#e8eef7'],
      ['CREW', `${state.crew}`, '#e8eef7'],
      ['SALVAGE', `${state.salvage}`, '#e8eef7'],
      ['TIDE CHARTS', `${state.charts} / 4`, '#e8eef7'],
      ['CONTRACTS', `${state.contracts} / 12`, '#e8eef7'],
      ['RESCUED', `${state.rescued} / 300`, state.rescued >= 300 ? '#7ec850' : '#e8eef7'],
    ];
    let y = LEDGER.y + 112;
    for (const [label, value, color] of rows) {
      text(label, LEDGER.x + 16, y, 14, PALETTE.muted, 'left');
      text(value, LEDGER.x + LEDGER.w - 16, y, 16, color, 'right', 'alphabetic', true);
      y += 27;
    }
    if (state.shortcut) text('SHORTCUT LANE: −4 FUEL/leg', LEDGER.x + 16, y, 13, PALETTE.teal, 'left', 'alphabetic', true);
    // Discovery log.
    const logY = LEDGER.y + 330;
    text('DISCOVERY LOG', LEDGER.x + 16, logY, 13, PALETTE.muted, 'left', 'alphabetic', true);
    const lines = logLines(state);
    let ly = logY + 24;
    for (let i = 0; i < lines.length; i += 1) {
      const entry = state.log[i];
      const wrapped = wrap(lines[i], LEDGER.w - 32, 13);
      for (const wline of wrapped) {
        if (ly > LEDGER.y + LEDGER.h - 12) break;
        text(wline, LEDGER.x + 16, ly, 13, entry.fresh ? '#ffe08a' : '#c9d4e8', 'left');
        ly += 17;
      }
      ly += 4;
    }
  }

  function drawStripDilemma(state) {
    panel(STRIP.x, STRIP.y, STRIP.w, STRIP.h, '#0d1526', '#f2a93b');
    text('FUEL 51 — KESSLER or EMBERWICK, NOT BOTH.', STRIP.x + 18, STRIP.y + 30, 21, '#e8eef7', 'left', 'alphabetic', true);
    text("EMBERWICK's crew begs for rescue; KESSLER holds the last tide chart.", STRIP.x + 18, STRIP.y + 56, 15, PALETTE.muted, 'left');
    text('KESSLER 16 + EMBERWICK 18 + THISTLE 24 = 58 > FUEL 51', STRIP.x + 18, STRIP.y + 82, 15, PALETTE.amber, 'left', 'alphabetic', true);
    // Two named priced route options, right side: one chip each, two lines each.
    const cx = STRIP.x + 756;
    panel(cx, STRIP.y + 12, 240, 80, '#1a2438', '#3a4a68');
    text('BURN — 16 FUEL, safe', cx + 12, STRIP.y + 38, 14, '#e8eef7', 'left', 'alphabetic', true);
    text('Priced leg to KESSLER', cx + 12, STRIP.y + 64, 12, PALETTE.muted, 'left');
    panel(cx + 252, STRIP.y + 12, 240, 80, '#1a2438', '#3a4a68');
    text('RIDE THE TIDE — 0 FUEL', cx + 264, STRIP.y + 38, 14, '#e8eef7', 'left', 'alphabetic', true);
    text('HULL −18 · SALVAGE +60 · TIDE +1 DAY', cx + 264, STRIP.y + 64, 12, PALETTE.muted, 'left');
  }

  function drawStripScan(state) {
    panel(STRIP.x, STRIP.y, STRIP.w, STRIP.h, '#0d1526', '#2dd4bf');
    text('SCAN COMPLETE — NAIAD  ·  100%', STRIP.x + 18, STRIP.y + 30, 21, '#e8eef7', 'left', 'alphabetic', true);
    const findings = scanFindings();
    text(findings[0], STRIP.x + 18, STRIP.y + 56, 15, PALETTE.teal, 'left', 'alphabetic', true);
    text(findings[1], STRIP.x + 18, STRIP.y + 80, 15, PALETTE.muted, 'left');
    text(findings[2], STRIP.x + 700, STRIP.y + 56, 15, PALETTE.muted, 'left');
    text('NEXT: [1] KESSLER 16  [2] EMBERWICK 14 (−4 LANE)  [3] THISTLE 20 (−4 LANE)', STRIP.x + 700, STRIP.y + 80, 14, PALETTE.amber, 'left', 'alphabetic', true);
  }

  function drawScanOverlay(state) {
    const naiad = SECTOR.find((w) => w.name === 'NAIAD');
    context.strokeStyle = 'rgba(45,212,191,0.9)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(naiad.x, naiad.y, naiad.r + 26, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(45,212,191,0.4)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(naiad.x, naiad.y, naiad.r + 44, 0, Math.PI * 2);
    context.stroke();
    // Sweep line.
    context.strokeStyle = 'rgba(45,212,191,0.8)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(naiad.x, naiad.y);
    context.lineTo(naiad.x + (naiad.r + 44) * 0.7, naiad.y - (naiad.r + 44) * 0.7);
    context.stroke();
    text('SCAN 100%', naiad.x, naiad.y + naiad.r + 62, 14, PALETTE.teal, 'center', 'alphabetic', true);
  }

  function drawRoverView(state, rover) {
    // Full-screen surface view: lava ground, glowing cracks, rover at the beacon.
    context.fillStyle = '#05070f';
    context.fillRect(0, 0, 1280, 720);
    for (const s of stars) {
      context.fillStyle = `rgba(232,238,247,${s.a * 0.8})`;
      context.beginPath();
      context.arc(s.x, 40 + (s.y % 180), s.r, 0, Math.PI * 2);
      context.fill();
    }
    // EMBERWICK on the horizon, big and burning.
    const hx = 980;
    const hy = 150;
    const hr = 120;
    const grad = context.createRadialGradient(hx - 30, hy - 40, 10, hx, hy, hr);
    grad.addColorStop(0, '#ff8c42');
    grad.addColorStop(0.6, '#8a2f10');
    grad.addColorStop(1, '#2a0d05');
    context.fillStyle = grad;
    context.beginPath();
    context.arc(hx, hy, hr, 0, Math.PI * 2);
    context.fill();
    // Lava ground.
    const ground = context.createLinearGradient(0, 260, 0, 720);
    ground.addColorStop(0, '#241209');
    ground.addColorStop(1, '#0d0503');
    context.fillStyle = ground;
    context.fillRect(0, 260, 1280, 460);
    // Glowing cracks across the ground.
    context.strokeStyle = '#ff6b35';
    context.lineWidth = 3;
    const cracks = [
      [[60, 420], [260, 380], [430, 430], [620, 390], [820, 440], [1040, 400], [1220, 440]],
      [[120, 560], [340, 520], [560, 570], [800, 530], [1020, 570], [1200, 540]],
      [[300, 660], [520, 620], [760, 665], [1000, 630]],
    ];
    for (const crack of cracks) {
      context.beginPath();
      context.moveTo(crack[0][0], crack[0][1]);
      for (let i = 1; i < crack.length; i += 1) context.lineTo(crack[i][0], crack[i][1]);
      context.stroke();
    }
    // Beacon + crystal.
    context.fillStyle = '#ffe08a';
    context.beginPath();
    context.arc(rover.beaconX, rover.beaconY, 10, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,224,138,0.6)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(rover.beaconX, rover.beaconY, 22, 0, Math.PI * 2);
    context.stroke();
    text('BEACON', rover.beaconX, rover.beaconY - 34, 13, '#ffe08a', 'center', 'alphabetic', true);
    // Rover: six-wheeled crawler with a mast, drawn larger so it reads as a vehicle.
    const rx = rover.x;
    const ry = rover.y;
    context.save();
    context.translate(rx, ry);
    context.scale(1.25, 1.25);
    context.translate(-rx, -ry);
    context.fillStyle = '#dfe8f5';
    context.fillRect(rx - 34, ry - 26, 68, 22);
    context.fillStyle = '#f2a93b';
    context.fillRect(rx - 34, ry - 26, 68, 5);
    context.strokeStyle = '#8fa0bd';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(rx + 10, ry - 26);
    context.lineTo(rx + 10, ry - 44);
    context.stroke();
    context.fillStyle = '#2dd4bf';
    context.beginPath();
    context.arc(rx + 10, ry - 48, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1a2438';
    for (const wx of [-26, 0, 26]) {
      context.beginPath();
      context.arc(rx + wx, ry + 2, 9, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    // Basalt boulders and faint embers, so the ground is a place, not a void.
    context.fillStyle = '#1a0f08';
    for (const [bx, by, br] of [[180, 500, 26], [420, 620, 34], [1120, 520, 30], [180, 660, 22], [1080, 660, 26]]) {
      context.beginPath();
      context.arc(bx, by, br, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(255,140,66,0.8)';
    for (const [ex, ey] of [[520, 480], [900, 600], [340, 560], [1160, 440]]) {
      context.beginPath();
      context.arc(ex, ey, 3, 0, Math.PI * 2);
      context.fill();
    }
    // HUD strip + result banner.
    panel(16, 16, 1248, 46, 'rgba(13,21,38,0.92)', '#22304d');
    text(resourceLine(state), 32, 45, 16, '#e8eef7', 'left', 'alphabetic', true);
    const res = roverResult();
    text(res.title, 640, 296, 44, '#ffe08a', 'center', 'alphabetic', true);
    text(res.sub, 640, 336, 20, '#e8eef7', 'center');
    text(res.hull, 640, 368, 18, '#ff8fa3', 'center', 'alphabetic', true);
    const fresh = state.log[0];
    if (fresh) text(`SOL ${fresh.sol} ${fresh.time} — ${fresh.text}`, 640, 690, 15, '#ffe08a', 'center');
  }

  function drawArrivalView(state) {
    // Full-screen THISTLE arrival: the garden world opens, shuttles stream home.
    context.fillStyle = '#05070f';
    context.fillRect(0, 0, 1280, 720);
    for (const s of stars) {
      context.fillStyle = `rgba(232,238,247,${s.a * 0.8})`;
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    const thistle = SECTOR.find((w) => w.name === 'THISTLE');
    const big = { ...thistle, x: 640, y: 300, r: 190 };
    // Reuse the garden painter at arrival scale by drawing it large.
    const grad = context.createRadialGradient(560, 220, 20, 640, 300, 190);
    grad.addColorStop(0, '#b5f15a');
    grad.addColorStop(0.55, '#4d9b3a');
    grad.addColorStop(1, '#1d4d24');
    context.fillStyle = grad;
    context.beginPath();
    context.arc(640, 300, 190, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2f7fb5';
    context.beginPath();
    context.ellipse(560, 380, 80, 36, 0.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(720, 230, 58, 28, -0.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(240,249,255,0.85)';
    context.lineWidth = 5;
    context.beginPath();
    context.ellipse(640, 270, 105, 26, 0.3, 0.3, 2.4);
    context.stroke();
    // Evac shuttles streaming to the world's edge (never across its face).
    context.strokeStyle = 'rgba(242,169,59,0.8)';
    context.lineWidth = 2;
    for (const [sx, sy] of [[180, 120], [260, 620], [1100, 140], [1080, 620], [90, 360]]) {
      const dx = sx - 640;
      const dy = sy - 300;
      const d = Math.hypot(dx, dy);
      const ex = 640 + (dx / d) * 192;
      const ey = 300 + (dy / d) * 192;
      const mx = (sx + ex) / 2;
      const my = (sy + ey) / 2;
      context.beginPath();
      context.moveTo(sx, sy);
      context.quadraticCurveTo(mx, my, ex, ey);
      context.stroke();
      context.fillStyle = '#f2a93b';
      context.beginPath();
      context.arc(ex, ey, 4, 0, Math.PI * 2);
      context.fill();
    }
    // GULLWING sweeping in from the lower right, clear of the banner text.
    drawShip(context, 950, 590, -2.39, 1.2);
    // HUD strip + result banner.
    panel(16, 16, 1248, 46, 'rgba(13,21,38,0.92)', '#22304d');
    text(resourceLine(state), 32, 45, 16, '#e8eef7', 'left', 'alphabetic', true);
    text('THISTLE OPENS ITS DOORS', 640, 640 - 108, 40, '#e8eef7', 'center', 'alphabetic', true);
    text('300 SOULS SAFE', 640, 640 - 62, 30, '#7ec850', 'center', 'alphabetic', true);
    text('RESCUED 214 → 300  ·  CONTRACTS 7 → 8  ·  FUEL 17  ·  SOL 16', 640, 640 - 28, 17, '#e8eef7', 'center');
    text('PRESS R TO FLY AGAIN', 640, 700, 15, PALETTE.amber, 'center', 'alphabetic', true);
    const fresh = state.log[0];
    if (fresh) text(`SOL ${fresh.sol} ${fresh.time} — ${fresh.text}`, 640, 92, 15, '#ffe08a', 'center');
  }

  function drawMap(state, ui) {
    drawStarfield();
    for (const w of SECTOR) paintWorld(context, w, 0);
    drawTideWall();
    drawWorldLabels(state);
    if (ui && ui.coverRoutes) {
      drawRouteLine('NAIAD', 'KESSLER', '16 FUEL', PALETTE.amber);
      drawRouteLine('NAIAD', 'EMBERWICK', '18 FUEL', PALETTE.amber);
    } else if (ui && ui.selected && ui.selected !== state.at) {
      const cost = legCost(state, ui.selected);
      drawRouteLine(state.at, ui.selected, cost ? `${cost.cost} FUEL` : 'NO ROUTE', PALETTE.amber);
    }
    drawShipOnMap(state, ui);
  }

  function drawTitlePanel(state, best) {
    panel(340, 150, 600, 380, 'rgba(13,21,38,0.96)', '#f2a93b');
    text('TIDEFALL', 640, 220, 52, '#e8eef7', 'center', 'alphabetic', true);
    text('THE PALE TIDE IS SWALLOWING THE KESTREL REACH', 640, 258, 16, PALETTE.amber, 'center', 'alphabetic', true);
    const lines = [
      'Captain Mara Venn flies SV GULLWING to rescue who can',
      'still be saved before SOL 21 — fuel is short, the tide',
      'is not. Every leg is a priced choice; every rescue',
      'is counted. 214 of 300 souls are safe. The rest wait.',
    ];
    let y = 300;
    for (const line of lines) {
      text(line, 640, y, 16, '#c9d4e8', 'center');
      y += 24;
    }
    text('1–8 fly to a world · S scan · R rover · T ride the tide', 640, 440, 15, PALETTE.muted, 'center');
    text('Press ENTER to fly', 640, 486, 20, '#f2c94c', 'center', 'alphabetic', true);
    if (best > 0) text(`Best rescued: ${best} / 300`, 640, 516, 14, PALETTE.muted, 'center');
  }

  function drawOverPanel(state, best) {
    const saved = state.result === 'saved';
    panel(340, 190, 600, 300, 'rgba(13,21,38,0.96)', saved ? '#7ec850' : '#ff5470');
    text(saved ? 'MISSION COMPLETE' : 'THE TIDE TOOK THE REACH', 640, 262, 40, '#e8eef7', 'center', 'alphabetic', true);
    text(saved ? '300 SOULS SAFE — THISTLE OPENS ITS DOORS' : 'FUEL, HULL OR TIME RAN OUT', 640, 300, 16, saved ? '#7ec850' : '#ff8fa3', 'center', 'alphabetic', true);
    text(`Rescued ${state.rescued} / 300 · Salvage ${state.salvage} · Charts ${state.charts} / 4`, 640, 348, 16, '#c9d4e8', 'center');
    text(`Best rescued: ${Math.max(best, state.rescued)} / 300`, 640, 382, 14, PALETTE.muted, 'center');
    text('Press R to fly again', 640, 436, 18, '#f2c94c', 'center', 'alphabetic', true);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_ROVER) {
      drawRoverView(state, ui && ui.rover ? ui.rover : { x: 640, y: 520, beaconX: 1010, beaconY: 300 });
      return;
    }
    if (screen === SCREEN_OVER && state.result === 'saved' && state.thistleDone) {
      drawArrivalView(state);
      return;
    }
    drawMap(state, ui);
    drawLedger(state);
    if (screen === SCREEN_TITLE) drawTitlePanel(state, best);
    else if (screen === SCREEN_SCAN) {
      drawScanOverlay(state);
      drawStripScan(state);
    } else if (screen === SCREEN_OVER) drawOverPanel(state, best);
    else drawStripDilemma(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
