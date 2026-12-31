/* =========================================================================
   THE LETTER
     1. she taps the letter, it opens and the message types itself
     2. a timer counts down
     3. the letter bursts into stars that swirl into a bouquet of roses, and the buds open
     4. more stars write 2027 above it
   ========================================================================= */
"use strict";

// The message is scrambled so that search engines can't read it here.
// To change it, type btoa("your new message") in the browser console and paste the result.
const MESSAGE = atob("Uml0YShNb21teSksIEkgKHlvdXIgZ29vZCBib3kpIHdpc2ggeW91IGEgSGFwcHkgTmV3IFllYXI=");
const OPENING = 1.5;          // seconds for the letter to open
const COUNTDOWN = 10;         // seconds on the timer
const ROSE_AT = OPENING + COUNTDOWN;
// after ROSE_AT: [start, duration] in seconds
const BLOOM = [3.2, 3.6], LINES = [5.2, 2.4];

const TAU = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const $ = (id) => document.getElementById(id);
let seed = 311227;            // seeded random: the same rose every time
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------- the envelope, "painted" with tiny letters ---------- */
// colour(x, y) returns [red, green, blue], or null outside the shape. back: how dark it is behind the letters
function typePaint(canvas, w, h, colour, back = () => 0.42) {
  canvas.width = w * 3; canvas.height = h * 3;
  canvas.style.width = w + "px"; canvas.style.height = h + "px";
  const g = canvas.getContext("2d");
  g.scale(3, 3);
  g.font = "bold 5.4px monospace"; g.textBaseline = "middle"; g.textAlign = "center";
  const text = "happynewyear";
  let n = 0;
  for (let y = 2; y < h; y += 4) for (let x = 1.6; x < w; x += 3.2) {
    const c = colour(x, y);
    if (!c) continue;
    g.fillStyle = `rgb(${c.map((v) => v * back(x, y))})`;
    g.fillRect(x - 1.7, y - 2.1, 3.4, 4.2);
    g.fillStyle = `rgb(${c})`;
    g.fillText(text[n++ % text.length], x, y);
  }
}
const W = 300, H = 195, FLAP = 118;
const grey = (v) => [v, v * 0.95, v * 0.9];
typePaint($("back"), W, H, () => grey(62));
typePaint($("front"), W, H, (x, y) => {
  const fold = Math.abs((H - y) - Math.min(x, W - x) * 0.72);    // the two folds rising from the bottom corners
  return grey(fold < 2.5 ? 88 : (H - y) < Math.min(x, W - x) * 0.72 ? 178 : 152);
});
typePaint($("flap"), W, FLAP, (x, y) => {
  const edge = FLAP * (1 - Math.abs(x - W / 2) / (W / 2)) - y;
  return edge < 0 ? null : grey(edge < 5 ? 105 : 205);
});
typePaint($("heart"), 66, 60, (x, y) => {
  const a = (x - 33) / 27, b = (33 - y) / 25;
  if ((a * a + b * b - 1) ** 3 - a * a * b ** 3 > 0) return null;
  const shine = Math.max(0, 1 - Math.hypot(a + 0.4, b - 0.45) * 1.6);
  return [205 + 50 * shine, 28 + 130 * shine, 48 + 120 * shine];
});

// the paper: cream, woven from pale letters, with loose white letters all along its edge
{
  const w = 280, h = 184, paper = document.createElement("canvas");
  const edge = (x, y) => x < 4 || x > w - 4 || y < 5 || y > h - 5;
  typePaint(paper, w, h, (x, y) => (edge(x, y) ? [240, 232, 218] : [250, 240, 220]), (x, y) => (edge(x, y) ? 0.12 : 0.885));
  $("card").style.backgroundImage = `url(${paper.toDataURL()})`;
}

/* ---------- one rose, as points in 3D (z is up, y is towards the viewer) ---------- */
const PETALS = 72, TURNS = 13.5;                                 // petals per rose, and turns of the spiral
const S = 128;                // size of the flower before it is scaled into the bouquet
// A known rose formula, changed for more and sharper petals: one long spiral sheet whose edge rises to a point on each petal.
// q goes along the spiral (outside → heart), x from the centre to the rim.
function rosePoint(x, q) {
  const petal = q * PETALS, side = Math.abs((petal % 1) * 2 - 1);                // side: 0 at the petal's point, 1 where two petals meet
  const th = -TAU + q * TURNS * TAU;
  const X = 1 - 0.3 * side ** 1.25 - 0.16 * side ** 7;
  return {
    X, x, phi: Math.PI / 2 * Math.exp(-th / (TURNS * 0.94 * Math.PI)), sin: Math.sin(th), cos: Math.cos(th),
    curl: 1.95653 * x * x * (1.27689 * x - 1) ** 2,
  };
}
const TILT = 0.78, cosT = Math.cos(TILT), sinT = Math.sin(TILT);
// → [screen x, screen y, closeness]. open: 0 = bud, 1 = full bloom. yaw: which side of the rose we see
function roseOnScreen(p, open, yaw) {
  const phi = p.phi * lerp(0.3, 1, open), s = Math.sin(phi), c = Math.cos(phi);
  const r = p.X * (p.x * s + p.curl * c) * S, z = p.X * (p.x * c - p.curl * s) * S;
  const x = r * (p.sin * Math.cos(yaw) - p.cos * Math.sin(yaw)), y = r * (p.sin * Math.sin(yaw) + p.cos * Math.cos(yaw));
  return [x, y * sinT - z * cosT, y * cosT + z * sinT];
}
const mix = (a, b, k) => a.map((v, i) => Math.round(clamp(lerp(v, b[i], k) / 255) * 255));

const ALONG = PETALS * 8;
const BANDS = [0, 0.6, 0.78, 0.9, 1], ACROSS = BANDS.length - 1;  // finer near the edge, the part we see
const grid = Array.from({ length: ALONG + 1 }, (_, i) => BANDS.map((x) => rosePoint(x, i / ALONG)));
const rimStars = Array.from({ length: PETALS }, (_, i) => rosePoint(1, (i + 0.5) / PETALS))    // one on each petal's point;
const sparkle = Array.from({ length: 2600 }, () => ({ p: rosePoint(Math.sqrt(rnd()), Math.pow(rnd(), 1.35)), k: rnd() }));

// three kinds of rose: [red, green, blue] in the shadows, in the light, and on the edges
const KINDS = [
  { dark: [38, 2, 14], light: [222, 26, 60], edge: [255, 178, 188], yaw: 0.2 },      // red
  { dark: [52, 10, 84], light: [186, 92, 246], edge: [238, 200, 255], yaw: 1.5 },    // purple
  { dark: [10, 20, 88], light: [58, 134, 250], edge: [190, 222, 255], yaw: 2.8 },    // blue
];
KINDS.forEach((kind) => { kind.canvas = document.createElement("canvas"); });

const BOX = { x: -170, y: -165, w: 340, h: 310 };                // room one rose needs
const CELL = 4, COLS = 100, ROWS = 100, nearest = new Float32Array(COLS * ROWS);
const cellOf = (p) => Math.floor(p[0] / CELL + COLS / 2) + COLS * Math.floor(p[1] / CELL + ROWS / 2);

// paint one kind of rose on its own small canvas; the bouquet then reuses that picture
function paintRose(kind, open, lines) {
  const k = dpr * scale * 0.62, cv = kind.canvas, g = cv.getContext("2d");
  cv.width = BOX.w * k; cv.height = BOX.h * k;                   // also clears it
  g.setTransform(k, 0, 0, k, -BOX.x * k, -BOX.y * k);
  g.lineJoin = "round";
  const step = open < 1 || lines < 1 ? 2 : 1;                    // half the detail while it moves
  const at = grid.map((row, i) => (i % step ? null : row.map((p) => roseOnScreen(p, open, kind.yaw))));
  const tiles = [];
  for (let i = 0; i < ALONG; i += step) for (let j = 0; j < ACROSS; j++) {
    const q = [at[i][j], at[i + step][j], at[i + step][j + 1], at[i][j + 1]];
    const light = 1.15 * ((BANDS[j] + BANDS[j + 1]) / 2) ** 5 * (0.3 + 0.7 * grid[i][j].X);
    tiles.push({ q, light, rim: j === ACROSS - 1, depth: q[0][2] + q[1][2] + q[2][2] + q[3][2] });
  }
  tiles.sort((a, b) => a.depth - b.depth);                       // far ones first, so near petals cover them
  nearest.fill(-1e9);
  tiles.forEach(({ q, light, rim, depth }) => {
    g.fillStyle = g.strokeStyle = `rgb(${mix(kind.dark, kind.light, light)})`;
    g.lineWidth = 0.8;
    g.beginPath();
    q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath(); g.fill(); g.stroke();
    // remember what is in front, so hidden stars stay hidden
    const c = cellOf([(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]);
    for (const n of [c, c - 1, c + 1, c - COLS, c + COLS]) nearest[n] = Math.max(nearest[n], depth / 4);
    if (!rim) return;
    g.strokeStyle = `rgba(${kind.edge}, ${0.35 + 0.55 * lines})`;
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(q[3][0], q[3][1]); g.lineTo(q[2][0], q[2][1]); g.stroke();
  });
  const seen = (p) => p[2] > nearest[cellOf(p)] - 14;
  g.fillStyle = `rgba(${kind.edge}, .5)`;
  sparkle.forEach((s) => {
    const p = roseOnScreen(s.p, open, kind.yaw);
    if (seen(p)) g.fillRect(p[0], p[1], 0.8 + 1.4 * s.k, 0.8 + 1.4 * s.k);
  });
  g.globalCompositeOperation = "lighter";
  g.globalAlpha = lines;
  rimStars.forEach((s, i) => {
    const p = roseOnScreen(s, open, kind.yaw), r = i % 3 ? 6 : 10;
    if (seen(p)) g.drawImage(glow, p[0] - r, p[1] - r, r * 2, r * 2);
  });
}

/* ---------- the bouquet ---------- */
const DOWN = 30;              // moves the bouquet and 2027 down, to centre them on the screen
const TIE = [0, 175];         // where the ribbon holds the stems
// kind (0 red, 1 purple, 2 blue), position, size. Later ones are drawn in front.
const ROSES = [
  [2, 0, -152, 0.38], [0, -68, -128, 0.4], [1, 68, -128, 0.4],
  [1, -112, -46, 0.4], [2, 112, -46, 0.4], [2, -62, 18, 0.38], [0, 64, 20, 0.4], [0, 0, -58, 0.5],
].map(([kind, x, y, size]) => ({ kind: KINDS[kind], x, y, size, turn: x * 0.0035 }));
// [x, y, direction (0 = up), length]
const LEAVES = [
  [-118, -92, -0.95, 62], [118, -92, 0.95, 62], [-128, 0, -1.7, 58], [128, 0, 1.7, 58],
  [-88, 50, -2.1, 62], [88, 50, 2.1, 62], [-34, -178, -0.4, 52], [36, -178, 0.4, 52], [-24, 62, -2.7, 58], [24, 62, 2.7, 58],
];
// little white flowers between the roses
const SPRIGS = [
  [-150, -122], [-138, -150], [-112, -182], [-88, -196], [-58, -212], [150, -122], [138, -150], [112, -182], [88, -196], [58, -212],
  [-172, -66], [172, -66], [-166, 30], [166, 30], [-14, -222], [16, -224],
];
const curve = (a, b, k) => [                                     // a stem, bending from a to b
  lerp(lerp(a[0], a[0] + (b[0] - a[0]) * 0.15, k), lerp(a[0] + (b[0] - a[0]) * 0.15, b[0], k), k),
  lerp(lerp(a[1], (a[1] + b[1]) / 2, k), lerp((a[1] + b[1]) / 2, b[1], k), k),
];
const stems = ROSES.map((r) => ({ from: TIE, to: [r.x, r.y + 20], w: 4 }))
  .concat([-44, -26, -9, 9, 26, 44].map((x, i) => ({ from: TIE, to: [x, 250 - Math.abs(x) * 0.25 + (i % 2) * 5], w: 4 })));
const leafEdge = ([x, y, dir, len], u, v) => {
  const w = len * 0.23 * Math.sin(Math.PI * Math.pow(u, 0.75)) * v;
  return [x + Math.sin(dir) * len * u + Math.cos(dir) * w, y - Math.cos(dir) * len * u + Math.sin(dir) * w];
};

/* ---------- "2027", drawn as constellations ---------- */
const TWO = [[0, 0.24], [0.22, 0.03], [0.62, 0], [0.94, 0.2], [0.82, 0.48], [0.4, 0.76], [0, 1], [1, 1]];
const ZERO = [[0.5, 0], [0.88, 0.16], [1, 0.5], [0.88, 0.84], [0.5, 1], [0.12, 0.84], [0, 0.5], [0.12, 0.16], [0.5, 0]];
const SEVEN = [[0, 0], [0.5, 0.02], [1, 0], [0.7, 0.45], [0.42, 1]];
const YEAR = [TWO, ZERO, TWO, SEVEN].map((digit, i) => digit.map(([x, y]) => [-122 + i * 67 + x * 43, -326 + y * 72]));

/* ---------- the stars that fly from the letter to the bouquet ---------- */
let points = [];
function addPoint([x, y], rgb) {
  const onCard = rnd() < 0.5, [red, green, blue] = mix(rgb, rgb, 0);
  points.push({
    x, y, pixel: (255 << 24 | blue << 16 | green << 8 | red) >>> 0,          // the colour as one number, for drawDot
    x0: (rnd() - 0.5) * (onCard ? 274 : 300), y0: onCard ? -190 + rnd() * 165 : -27 + rnd() * 195,
    delay: rnd() * 1.1, ph: rnd() * TAU,
  });
}
ROSES.forEach((r) => {
  for (let i = 0; i < 800; i++) {
    const s = sparkle[Math.floor(rnd() * sparkle.length)], [x, y] = roseOnScreen(s.p, 0, r.kind.yaw);
    addPoint([r.x + x * r.size, r.y + y * r.size], mix(r.kind.light, r.kind.edge, rnd() * 0.6));
  }
});
stems.forEach((s) => { for (let i = 0; i < 70; i++) { const p = curve(s.from, s.to, rnd()); addPoint([p[0] + rnd() * 4 - 2, p[1]], [45, 150, 92]); } });
LEAVES.forEach((l) => { for (let i = 0; i < 90; i++) addPoint(leafEdge(l, rnd(), rnd() * 2 - 1), [48, 160, 98]); });
YEAR.forEach((digit) => {
  for (let i = 0; i < 230; i++) {
    const n = Math.floor(rnd() * (digit.length - 1)), k = rnd();
    addPoint([lerp(digit[n][0], digit[n + 1][0], k) + rnd() * 4 - 2, lerp(digit[n][1], digit[n + 1][1], k) + rnd() * 4 - 2], [255, 214, 140]);
  }
});
let polished = false, turn = 0;
const twinkles = Array.from({ length: 34 }, () => points[Math.floor(rnd() * points.length)]);

/* ---------- sky ---------- */
const canvas = $("sky"), ctx = canvas.getContext("2d");
const glow = document.createElement("canvas");
glow.width = glow.height = 48;
{
  const g = glow.getContext("2d"), gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, "#fff"); gr.addColorStop(0.18, "rgba(255, 240, 235, .85)");
  gr.addColorStop(0.45, "rgba(255, 190, 190, .2)"); gr.addColorStop(1, "rgba(255, 170, 190, 0)");
  g.fillStyle = gr; g.fillRect(0, 0, 48, 48);
}
// thousands of dots are written straight into one picture: much faster than drawing them one by one
const dots = document.createElement("canvas"), dctx = dots.getContext("2d");
let image, pixels;
function drawDot(x, y, pixel) {
  const w = dots.width, size = Math.max(1, Math.round(1.5 * dpr * scale));
  const left = Math.round(x * dpr * scale + w / 2 - size / 2), top = Math.round(y * dpr * scale + dots.height / 2 - size / 2);
  if (left < 0 || top < 0 || left + size > w || top + size > dots.height) return;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) pixels[(top + j) * w + left + i] = pixel;
}

const bell = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;      // random, but mostly near 0
const TINTS = ["255, 255, 255", "190, 210, 255", "255, 224, 190", "255, 200, 214"];
const skyStars = Array.from({ length: 2600 }, (_, i) => {
  const milky = i % 5 < 3, along = rnd() * 1.6 - 0.8;            // more than half of them form the Milky Way
  return {
    x: milky ? along * 0.75 + bell() * 0.35 : rnd() - 0.5, y: milky ? -along * 0.9 + bell() * 0.26 : rnd() - 0.5,
    r: 0.35 + 0.95 * rnd() ** 4, a: 0.25 + 0.75 * rnd(), tint: TINTS[Math.floor(rnd() * 4)],
  };
});
const bright = Array.from({ length: 130 }, () => ({ x: rnd() - 0.5, y: rnd() - 0.5, r: 1.6 + 4.2 * rnd() ** 3, ph: rnd() * TAU }));
const falling = Array.from({ length: 9 }, () => ({ x: rnd() - 0.5, y: rnd(), v: 0.02 + rnd() * 0.035, r: 2 + rnd() * 3, ph: rnd() * TAU }));
const night = document.createElement("canvas");                 // the still part of the sky, painted once
function paintNight() {
  night.width = canvas.width; night.height = canvas.height;
  const g = night.getContext("2d");
  g.setTransform(dpr * scale, 0, 0, dpr * scale, night.width / 2, night.height / 2);
  const bg = g.createLinearGradient(0, -vh / 2, 0, vh / 2);
  bg.addColorStop(0, "#060a24"); bg.addColorStop(0.55, "#120c2c"); bg.addColorStop(1, "#070618");
  g.fillStyle = bg; g.fillRect(-vw / 2, -vh / 2, vw, vh);
  g.globalCompositeOperation = "lighter";
  [[0, 0, 0.5, "96, 64, 170"], [0.3, -0.33, 0.42, "60, 84, 190"], [-0.3, 0.33, 0.42, "150, 56, 120"], [0.12, -0.14, 0.3, "180, 90, 130"]].forEach(([x, y, r, tint]) => {
    const R = r * Math.max(vw, vh * 0.7), c = g.createRadialGradient(x * vw, y * vh, 0, x * vw, y * vh, R);
    c.addColorStop(0, `rgba(${tint}, .26)`); c.addColorStop(1, `rgba(${tint}, 0)`);
    g.fillStyle = c; g.fillRect(-vw / 2, -vh / 2, vw, vh);
  });
  skyStars.forEach((s) => {
    g.fillStyle = `rgba(${s.tint}, ${s.a})`;
    g.beginPath(); g.arc(s.x * vw, s.y * vh, s.r, 0, TAU); g.fill();
  });
}

let dpr = 1, scale = 1, vw = 400, vh = 760;
let sharpness = 2;
function resize() {
  dpr = Math.min(sharpness, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  scale = Math.min(innerWidth / 400, innerHeight / 700);
  vw = innerWidth / scale; vh = innerHeight / scale;
  dots.width = canvas.width; dots.height = canvas.height;
  image = dctx.createImageData(dots.width, dots.height);
  pixels = new Uint32Array(image.data.buffer);
  KINDS.forEach((kind) => { kind.painted = null; });
  paintNight();
}
addEventListener("resize", resize);
resize();

function star(x, y, r, alpha) {
  ctx.globalAlpha = clamp(alpha);
  ctx.drawImage(glow, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
function drawSky(now) {
  ctx.drawImage(night, -vw / 2, -vh / 2, vw, vh);
  bright.forEach((s) => {
    const a = 0.6 + 0.4 * Math.sin(now * 1.7 + s.ph), x = s.x * vw, y = s.y * vh;
    star(x, y, s.r, a);
    if (s.r < 4) return;                                         // the biggest ones sparkle in a cross
    ctx.strokeStyle = `rgba(255, 240, 235, ${0.5 * a})`; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(x - s.r * 1.7, y); ctx.lineTo(x + s.r * 1.7, y); ctx.moveTo(x, y - s.r * 1.7); ctx.lineTo(x, y + s.r * 1.7); ctx.stroke();
  });
  ctx.globalAlpha = 0.6; ctx.fillStyle = "#a3203f";              // falling rose petals
  falling.forEach((p) => {
    const y = ((p.y + p.v * now) % 1.1 - 0.55) * vh;
    ctx.beginPath();
    ctx.ellipse(p.x * vw + 16 * Math.sin(now * 0.7 + p.ph), y, p.r, p.r * (0.35 + 0.3 * Math.abs(Math.sin(now + p.ph))), now * 0.6 + p.ph, 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

/* ---------- drawing the bouquet ---------- */
function trace(pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
}
const steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

function drawGreens(lines) {
  stems.forEach((s) => {
    const pts = steps(14, (k) => curve(s.from, s.to, k));
    trace(pts); ctx.strokeStyle = "#17573a"; ctx.lineWidth = s.w; ctx.stroke();
    ctx.strokeStyle = `rgba(150, 245, 200, ${0.2 + 0.4 * lines})`; ctx.lineWidth = 0.8; ctx.stroke();
  });
  SPRIGS.forEach((p) => {
    trace(steps(12, (k) => curve(TIE, p, k)));
    ctx.strokeStyle = "rgba(120, 200, 165, .4)"; ctx.lineWidth = 0.8; ctx.stroke();
  });
  LEAVES.forEach((l) => {
    trace([...steps(12, (u) => leafEdge(l, u, 1)), ...steps(12, (u) => leafEdge(l, 1 - u, -1))]);
    ctx.fillStyle = "#17573a"; ctx.fill();
    ctx.strokeStyle = `rgba(150, 245, 200, ${0.3 + 0.5 * lines})`; ctx.lineWidth = 0.9; ctx.stroke();
    trace([leafEdge(l, 0, 0), leafEdge(l, 1, 0)]); ctx.stroke();
    [0.35, 0.6].forEach((u) => { trace([leafEdge(l, u, 0.95), leafEdge(l, u - 0.15, 0), leafEdge(l, u, -0.95)]); ctx.stroke(); });
    star(...leafEdge(l, 1, 0), 5, lines);
  });
  SPRIGS.forEach(([x, y]) => [[0, 0, 7], [-7, 5, 5], [7, 4, 5], [1, -8, 4.5]].forEach(([a, b, r]) => star(x + a, y + b, r, 0.9)));
}
function drawRibbon() {
  ctx.save();
  ctx.translate(TIE[0], TIE[1]);
  ctx.strokeStyle = "rgba(255, 215, 222, .85)"; ctx.lineWidth = 0.9;
  [-1, 1].forEach((side) => {
    const g = ctx.createLinearGradient(0, 0, side * 50, 10);
    g.addColorStop(0, "#7d0f2b"); g.addColorStop(1, "#d33a5e");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, 0);                           // tail
    ctx.bezierCurveTo(side * 14, 22, side * 22, 38, side * 42, 68); ctx.lineTo(side * 34, 66); ctx.lineTo(side * 27, 73);
    ctx.bezierCurveTo(side * 14, 44, side * 6, 26, 0, 0); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0);                           // loop
    ctx.bezierCurveTo(side * 18, -26, side * 54, -26, side * 52, -2); ctx.bezierCurveTo(side * 50, 18, side * 18, 14, 0, 0);
    ctx.fill(); ctx.stroke();
  });
  ctx.fillStyle = "#c22b4f";
  ctx.beginPath(); ctx.ellipse(0, 0, 9, 7.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawYear(k, t) {                                        // k: 0 → 1, the lines are being drawn
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  YEAR.forEach((digit) => {
    const reach = k * (digit.length - 1), whole = Math.floor(reach), pts = digit.slice(0, whole + 1);
    if (whole < digit.length - 1) pts.push([lerp(digit[whole][0], digit[whole + 1][0], reach - whole), lerp(digit[whole][1], digit[whole + 1][1], reach - whole)]);
    trace(pts);
    [[11, 0.1], [5, 0.22], [1.8, 0.95]].forEach(([w, a]) => { ctx.strokeStyle = `rgba(255, 214, 140, ${a})`; ctx.lineWidth = w; ctx.stroke(); });
    digit.slice(0, whole + 1).forEach(([x, y], i) => star(x, y, 8 + 1.5 * Math.sin(t * 2.4 + i * 1.9 + x), 1));
  });
  ctx.restore();
}

function growFromRibbon(k, draw) {
  ctx.save();
  ctx.translate(TIE[0], TIE[1]); ctx.scale(k, k); ctx.translate(-TIE[0], -TIE[1]);
  draw();
  ctx.restore();
}

function drawFlyingStars(t, alpha) {
  pixels.fill(0);
  points.forEach((p) => {
    const k = smooth((t - p.delay) / 2.3), swirl = Math.sin(k * Math.PI);
    drawDot(
      lerp(p.x0 / scale, p.x, k) + 75 * swirl * Math.cos(p.ph + t * 3.2),
      lerp(p.y0 / scale - DOWN, p.y, k) + 34 * swirl * Math.sin(p.ph + t * 3.2), p.pixel);
  });
  dctx.putImageData(image, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(dots, -vw / 2, -vh / 2, vw, vh);
  ctx.globalAlpha = 1;
}

function drawBouquet(t) {
  const open = smooth((t - BLOOM[0]) / BLOOM[1]), lines = smooth((t - LINES[0]) / LINES[1]);
  const solid = smooth((t - 2.2) / 1.5);                         // the flowers appear once the stars have landed
  if (solid > 0) {
    // repaint at most one kind of rose per frame while they open: lighter for the phone
    const wanted = open + lines, late = KINDS.filter((kind) => kind.painted !== wanted);
    if (sharpness < 2 && turn++ % 2 && late.every((kind) => kind.painted !== null)) late.length = 0;            // slow phone: only every other frame
    const missing = late.filter((kind) => kind.painted === null);
    (missing.length ? missing : late.sort((a, b) => a.painted - b.painted).slice(0, 1)).forEach((kind) => {
      paintRose(kind, open, lines); kind.painted = wanted;
    });
    ctx.save();
    ctx.translate(TIE[0], TIE[1]); ctx.rotate(0.018 * Math.sin(t * 0.7)); ctx.translate(-TIE[0], -TIE[1]);
    growFromRibbon(solid, () => drawGreens(lines));
    ROSES.forEach((r) => {
      ctx.save();
      ctx.translate(r.x, r.y); ctx.rotate(r.turn); ctx.scale(r.size, r.size);
      ctx.globalAlpha = solid;
      ctx.drawImage(r.kind.canvas, BOX.x, BOX.y, BOX.w, BOX.h);
      ctx.restore();
    });
    growFromRibbon(solid, drawRibbon);
    ctx.globalCompositeOperation = "lighter";
    twinkles.forEach((p) => star(p.x, p.y, 7, lines * Math.max(0, Math.sin(t * 1.5 + p.ph)) ** 6));
    ctx.restore();
  }
  const flying = 1 - smooth((t - 3.6) / 1.4);
  if (flying > 0) drawFlyingStars(t, flying);
  const year = smooth((t - 3.2) / 2.6);
  if (year > 0) drawYear(year, t);
}

/* ---------- the story ---------- */
let tapped = null;                                               // the moment she taps the letter
const card = $("card"), timer = $("timer"), letter = $("letter");
function update(t) {                                             // t = seconds since the tap
  const typed = Math.min(MESSAGE.length, Math.floor(Math.max(0, t - OPENING) / 0.055));
  if (card.dataset.typed !== String(typed)) {
    card.dataset.typed = typed;
    const line = document.createElement("div"), wish = MESSAGE.indexOf("Happy");
    const part = (name, text) => { const e = document.createElement("span"); e.className = name; e.textContent = text; line.append(e); };
    const cut = wish < 0 ? MESSAGE.length : wish;                // "Happy New Year" is written in red
    part("", MESSAGE.slice(0, Math.min(typed, cut)));
    part("red", MESSAGE.slice(cut, Math.max(typed, cut)));
    part("cursor", "");
    part("soon", MESSAGE.slice(typed));
    card.replaceChildren(line);
  }
  timer.classList.toggle("gone", t < OPENING || t >= ROSE_AT);
  timer.textContent = Math.max(1, Math.min(COUNTDOWN, Math.ceil(ROSE_AT - t)));
  letter.classList.toggle("gone", t >= ROSE_AT);
}
// on a slow phone, draw a little less until it moves smoothly
let frames = 0, since = 0;
function keepSmooth(ms) {
  if (frames++ === 0) since = ms;
  if (frames < 12) return;
  const each = (ms - since) / 11;
  frames = 0;
  // over 250 ms means the page was in the background, not that the phone is slow
  if (each < 45 || each > 250 || sharpness <= 1.5) return;
  sharpness = Math.max(1.5, sharpness * 0.75);
  points = points.filter(() => rnd() < 0.7);
  resize();
}
(function frame(ms) {
  const t = tapped === null ? -1 : (ms - tapped) / 1000;
  if (t > ROSE_AT + 8.5 && !polished) {                          // nothing moves much any more: use every pixel of a good screen
    polished = true;
    sharpness = sharpness === 2 ? 3 : 2;                         // 2 again if the phone had to slow down before
    frames = 0;
    resize();
  }
  if (t > ROSE_AT) keepSmooth(ms);                               // before drawing: it can resize the canvas, which clears it
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, canvas.width / 2, canvas.height / 2);
  drawSky(ms / 1000);
  if (t >= 0) update(t);
  if (t > ROSE_AT) { ctx.translate(0, DOWN); drawBouquet(t - ROSE_AT); }
  requestAnimationFrame(frame);
})(performance.now());
letter.addEventListener("click", () => {
  tapped = performance.now();
  letter.disabled = true;
  letter.classList.add("open");
  $("hint").style.opacity = 0;
});
