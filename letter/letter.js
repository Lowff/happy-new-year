/* =========================================================================
   THE LETTER
     1. she taps the letter, it opens and the message types itself
     2. a timer counts down
     3. the letter bursts into stars that swirl into a rose, and the bud opens
     4. constellation lines join the stars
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
// colour(x, y) returns [red, green, blue], or null outside the shape
function typePaint(canvas, w, h, colour) {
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
    g.fillStyle = `rgb(${c.map((v) => v * 0.42)})`;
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

/* ---------- the rose, as points in 3D (z is up, y is towards the viewer) ---------- */
const S = 128;                // size of the flower
// A known rose formula: one long spiral sheet whose edge waves in and out to make about 30 petals.
// q goes along the spiral (outside → heart), x from the centre to the rim.
function rosePoint(x, q) {
  const th = -TAU + q * 17 * Math.PI;
  const wave = ((3.6 * th) % TAU + TAU) % TAU;
  const X = 1 - 0.5 * (1.25 * (1 - wave / Math.PI) ** 2 - 0.25) ** 2;
  return {
    X, x, phi: Math.PI / 2 * Math.exp(-th / (8 * Math.PI)), sin: Math.sin(th), cos: Math.cos(th),
    curl: 1.95653 * x * x * (1.27689 * x - 1) ** 2,
  };
}
function rosePosition(p, open) {                                // open: 0 = bud, 1 = full bloom
  const phi = p.phi * lerp(0.3, 1, open), s = Math.sin(phi), c = Math.cos(phi);
  const r = p.X * (p.x * s + p.curl * c) * S;
  return [r * p.sin, r * p.cos, p.X * (p.x * c - p.curl * s) * S];
}
const stem = (z) => [9 * Math.sin(z / 95), 0, z];                // z from 0 (flower) down to -420
// [height on the stem, direction around it, length]
const LEAVES = [[-215, 0.3, 74], [-275, 3.35, 78]].flatMap(([z, dir, len]) => (
  [[0, 1], [0.85, 0.72], [-0.85, 0.72]].map(([turn, k]) => ({ z, dir, turn, len: len * k }))
));
function leafPosition(leaf, u, v) {
  const [bx, by, bz] = stem(leaf.z), a = leaf.dir + leaf.turn;
  const w = leaf.len * 0.3 * Math.sin(Math.PI * Math.pow(u, 0.75)) * v, out = leaf.len * u;
  return [
    bx + 30 * Math.cos(leaf.dir) + out * Math.cos(a) - w * Math.sin(a),
    by + 30 * Math.sin(leaf.dir) + out * Math.sin(a) + w * Math.cos(a),
    bz + 22 + out * 0.42 - out * u * 0.35 + Math.abs(w) * 0.35,
  ];
}

let points = [];
function addPoint(place, rgb) {
  // every star starts somewhere on the open letter
  const onCard = rnd() < 0.5;
  const [red, green, blue] = rgb.map((v) => Math.round(clamp(v / 255) * 255));
  points.push({
    ...place, pixel: (255 << 24 | blue << 16 | green << 8 | red) >>> 0,        // the colour as one number, for drawDots
    x0: (rnd() - 0.5) * (onCard ? 274 : 300), y0: onCard ? -190 + rnd() * 165 : -27 + rnd() * 195,
    delay: rnd() * 1.1, ph: rnd() * TAU,
  });
}
for (let i = 0; i < 7000; i++) {
  const q = Math.pow(rnd(), 1.35), x = Math.sqrt(rnd());
  const light = (0.25 + 0.75 * x ** 3) * (0.85 + 0.35 * rnd());
  addPoint({ rose: rosePoint(x, q) }, [lerp(105, 255, light), lerp(4, 96, light * x), lerp(26, 125, light)]);
}
for (let i = 0; i < 900; i++) {
  const [x, y, z] = stem(-420 * rnd()), a = rnd() * TAU, l = 0.6 + 0.4 * rnd();
  addPoint({ at: [x + 4 * Math.cos(a), y + 4 * Math.sin(a), z] }, [40 * l, 135 * l, 85 * l]);
}
LEAVES.forEach((leaf) => {
  for (let i = 0; i < 420; i++) {
    const v = rnd() * 2 - 1, l = (Math.abs(v) < 0.08 ? 1.35 : 0.65 + 0.4 * rnd());
    addPoint({ at: leafPosition(leaf, rnd(), v) }, [45 * l, 150 * l, 92 * l]);
  }
});
// the petals' surface: a grid of small tiles between the stars
const ACROSS = 5, ALONG = 238;
const grid = Array.from({ length: ALONG + 1 }, (_, i) => (
  Array.from({ length: ACROSS + 1 }, (_, j) => ({ rose: rosePoint(j / ACROSS, i / ALONG) }))
));
const tiles = [];
for (let i = 0; i < ALONG; i++) for (let j = 0; j < ACROSS; j++) {
  const k = ((j + 0.5) / ACROSS) ** 2.8, petalEdge = grid[i][j].rose.X;
  const l = (0.1 + 0.9 * k) * (0.35 + 0.65 * petalEdge);
  tiles.push({
    a: grid[i][j], b: grid[i + 1][j], c: grid[i + 1][j + 1], d: grid[i][j + 1], rim: j === ACROSS - 1,
    rgb: `rgb(${Math.round(34 + 158 * l)}, ${Math.round(3 + 24 * l * l)}, ${Math.round(14 + 52 * l)})`,
  });
}

// the constellation: chains of bright stars joined by lines
const PER_PETAL = 5, NODES = Math.round(30.6 * PER_PETAL);
const chains = [
  { petal: true, nodes: Array.from({ length: NODES + 1 }, (_, i) => ({ rose: rosePoint(1, i / NODES) })) },
  { stalk: 8, nodes: Array.from({ length: 8 }, (_, i) => ({ at: stem(-i * 60) })) },
  ...LEAVES.map((leaf) => ({
    leaf: true,
    nodes: [[0, 0], [0.3, 1], [0.65, 1], [1, 0], [0.65, -1], [0.3, -1], [0, 0]].map(([u, v]) => ({ at: leafPosition(leaf, u, v) })),
  })),
  ...[[-215, 0], [-275, 3]].map(([z, i]) => ({ stalk: 3, nodes: [{ at: stem(z) }, { at: leafPosition(LEAVES[i], 0, 0) }] })),
];

/* ---------- sky ---------- */
const canvas = $("sky"), ctx = canvas.getContext("2d");
const dust = Array.from({ length: 150 }, () => ({ x: rnd() - 0.5, y: rnd() - 0.5, r: 0.8 + rnd() * 1.6, ph: rnd() * TAU }));
const falling = Array.from({ length: 16 }, () => ({ x: rnd() - 0.5, y: rnd(), v: 0.02 + rnd() * 0.035, r: 2 + rnd() * 3.5, ph: rnd() * TAU }));
const glow = document.createElement("canvas");
glow.width = glow.height = 48;
{
  const g = glow.getContext("2d"), gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, "#fff"); gr.addColorStop(0.18, "rgba(255, 235, 235, .85)");
  gr.addColorStop(0.45, "rgba(255, 150, 170, .2)"); gr.addColorStop(1, "rgba(255, 120, 150, 0)");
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
}
addEventListener("resize", resize);
resize();

/* ---------- drawing the rose ---------- */
const TILT = 0.78, cosT = Math.cos(TILT), sinT = Math.sin(TILT), ROSE_Y = -80;
let yawSin = 0, yawCos = 1;
function project([x, y, z]) {                                    // 3D → [screen x, screen y, closeness]
  const rx = x * yawCos - y * yawSin, ry = x * yawSin + y * yawCos;
  return [rx, ROSE_Y - z * cosT + ry * sinT, ry * cosT + z * sinT];
}
// what is in front hides what is behind: remember the closest star in each small square of the screen
const CELL = 4, COLS = 110, ROWS = 200, nearest = new Float32Array(COLS * ROWS);
const cellOf = (x, y) => Math.floor(x / CELL + COLS / 2) + COLS * Math.floor(y / CELL + ROWS / 2);
const visible = (p, slack) => p[2] > nearest[cellOf(p[0], p[1])] - slack;

const layer = document.createElement("canvas"), lctx = layer.getContext("2d");
const BOX = { x: -170, y: -240, w: 340, h: 300 };              // the part of the screen the flower fills
function drawPetals(open, lines) {
  const k = dpr * scale;
  layer.width = BOX.w * k; layer.height = BOX.h * k;             // also clears it
  lctx.setTransform(k, 0, 0, k, -BOX.x * k, -BOX.y * k);
  lctx.lineJoin = "round";
  grid.forEach((row) => row.forEach((p) => {
    if (p.open !== open) { p.at = rosePosition(p.rose, open); p.open = open; }
    p.s = project(p.at);
  }));
  tiles.forEach((q) => { q.depth = q.a.s[2] + q.b.s[2] + q.c.s[2] + q.d.s[2]; });
  tiles.sort((p, q) => p.depth - q.depth);                       // far ones first, so near petals cover them
  tiles.forEach(({ a, b, c, d, rim, rgb }) => {
    lctx.fillStyle = lctx.strokeStyle = rgb;
    lctx.lineWidth = 0.7;
    lctx.beginPath();
    lctx.moveTo(a.s[0], a.s[1]); lctx.lineTo(b.s[0], b.s[1]); lctx.lineTo(c.s[0], c.s[1]); lctx.lineTo(d.s[0], d.s[1]);
    lctx.closePath(); lctx.fill(); lctx.stroke();
    if (!rim) return;
    lctx.strokeStyle = `rgba(255, 185, 198, ${0.3 + 0.6 * lines})`;
    lctx.lineWidth = 1.1;
    lctx.beginPath(); lctx.moveTo(d.s[0], d.s[1]); lctx.lineTo(c.s[0], c.s[1]); lctx.stroke();
  });
}

function drawRose(t) {
  const open = smooth((t - BLOOM[0]) / BLOOM[1]), lines = smooth((t - LINES[0]) / LINES[1]);
  const yaw = 0.4 * Math.sin(t * 0.4);                           // sways, so the leaves stay on each side
  yawSin = Math.sin(yaw); yawCos = Math.cos(yaw);
  const where = (p) => project(p.rose ? rosePosition(p.rose, open) : p.at);

  nearest.fill(-1e9);
  points.forEach((p) => {
    if (p.rose && p.open !== open) { p.at = rosePosition(p.rose, open); p.open = open; }   // only while it is opening
    p.s = project(p.at);
    const c = cellOf(p.s[0], p.s[1]), d = p.s[2];
    if (d > nearest[c]) nearest[c] = d;
    if (d > nearest[c - 1]) nearest[c - 1] = d;
    if (d > nearest[c + 1]) nearest[c + 1] = d;
    if (d > nearest[c - COLS]) nearest[c - COLS] = d;
    if (d > nearest[c + COLS]) nearest[c + COLS] = d;
  });

  const solid = smooth((t - 1.9) / 1.8);                         // the petals appear once the stars have landed
  if (solid > 0) {
    chains.forEach((chain) => {
      if (chain.petal) return;
      ctx.fillStyle = ctx.strokeStyle = `rgba(16, 66, 42, ${0.8 * solid})`;
      ctx.lineWidth = chain.stalk;
      ctx.beginPath();
      chain.nodes.forEach((n) => { const p = where(n); ctx.lineTo(p[0], p[1]); });
      if (chain.leaf) ctx.fill(); else ctx.stroke();
    });
    drawPetals(open, lines);
    ctx.globalAlpha = solid;
    ctx.drawImage(layer, BOX.x, BOX.y, BOX.w, BOX.h);
  }

  pixels.fill(0);
  points.forEach((p) => {
    const k = smooth((t - p.delay) / 2.3);
    let [x, y] = p.s;
    if (k < 1) {                                                 // still flying: swirl from the letter to the rose
      const swirl = Math.sin(k * Math.PI);
      x = lerp(p.x0 / scale, x, k) + 75 * swirl * Math.cos(p.ph + t * 3.2);
      y = lerp(p.y0 / scale, y, k) + 34 * swirl * Math.sin(p.ph + t * 3.2);
    } else if (!visible(p.s, 9)) return;
    drawDot(x, y, p.pixel);
  });
  dctx.putImageData(image, 0, 0);
  ctx.globalAlpha = 1 - 0.2 * lines;                             // let the constellation stand out
  ctx.drawImage(dots, -vw / 2, -vh / 2, vw, vh);
  ctx.globalAlpha = 1;

  if (lines <= 0) return;
  ctx.globalCompositeOperation = "lighter";
  chains.forEach((chain) => {
    const at = chain.nodes.map(where), seen = at.map((p) => visible(p, 20));
    ctx.strokeStyle = `rgba(170, 255, 215, ${0.6 * lines})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    at.forEach((p, i) => {
      if (chain.petal || !i || !seen[i] || !seen[i - 1]) return;
      const q = at[i - 1];
      ctx.moveTo(q[0], q[1]); ctx.lineTo(lerp(q[0], p[0], lines), lerp(q[1], p[1], lines));
    });
    ctx.stroke();
    at.forEach((p, i) => {
      if (!seen[i]) return;
      const r = (i % PER_PETAL === 2 || !chain.petal ? 5 : 3) * (0.85 + 0.2 * Math.sin(t * 2.5 + i * 1.7));
      ctx.globalAlpha = lines;
      ctx.drawImage(glow, p[0] - r, p[1] - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    });
  });
  ctx.globalCompositeOperation = "source-over";
}

function drawSky(now) {
  const bg = ctx.createRadialGradient(0, 0, 10, 0, 0, Math.hypot(vw, vh) / 2);
  bg.addColorStop(0, "#170a18"); bg.addColorStop(0.55, "#090714"); bg.addColorStop(1, "#04040c");
  ctx.fillStyle = bg; ctx.fillRect(-vw / 2, -vh / 2, vw, vh);
  dust.forEach((s) => {
    ctx.globalAlpha = 0.45 + 0.35 * Math.sin(now * 1.6 + s.ph);
    ctx.drawImage(glow, s.x * vw - s.r, s.y * vh - s.r, s.r * 2, s.r * 2);
  });
  ctx.globalAlpha = 0.6; ctx.fillStyle = "#8e1730";              // falling rose petals
  falling.forEach((p) => {
    const y = ((p.y + p.v * now) % 1.1 - 0.55) * vh;
    ctx.beginPath();
    ctx.ellipse(p.x * vw + 16 * Math.sin(now * 0.7 + p.ph), y, p.r, p.r * (0.35 + 0.3 * Math.sin(now + p.ph)), now * 0.6 + p.ph, 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

/* ---------- the story ---------- */
let tapped = null;                                               // the moment she taps the letter
const card = $("card"), timer = $("timer"), letter = $("letter");
function update(t) {                                             // t = seconds since the tap
  const typed = Math.min(MESSAGE.length, Math.floor(Math.max(0, t - OPENING) / 0.055));
  if (card.dataset.typed !== String(typed)) {
    card.dataset.typed = typed;
    const soon = document.createElement("span"), line = document.createElement("div");
    soon.className = "soon"; soon.textContent = MESSAGE.slice(typed);
    line.append(MESSAGE.slice(0, typed), soon);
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
  if (t > ROSE_AT) keepSmooth(ms);                               // before drawing: it can resize the canvas, which clears it
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, canvas.width / 2, canvas.height / 2);
  drawSky(ms / 1000);
  if (t >= 0) update(t);
  if (t > ROSE_AT) drawRose(t - ROSE_AT);
  requestAnimationFrame(frame);
})(performance.now());
letter.addEventListener("click", () => {
  tapped = performance.now();
  letter.disabled = true;
  letter.classList.add("open");
  $("hint").style.opacity = 0;
});
