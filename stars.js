/* =========================================================================
   HAPPY NEW YEAR
     1. zoom out: the message shrinks until it is the North Star
     2. the real constellations around the North Star appear
     3. the sky turns; each constellation star flies in and draws one petal
     4. the petals fill with light
   Everything is a function of t (seconds since the tap), so change the
   times in WHEN to make any part slower or faster.
   ========================================================================= */
"use strict";

const WHEN = {               // [start, duration] in seconds
  zoom: [0, 3.6],
  lines: [2.6, 1.2],         // constellation lines appear
  linesOff: [5.4, 1.2],      // ...and fade
  spin: [5.0, 8.5],          // the sky turns
  gather: [5.6, 2.6],        // stars move to their petals
  draw: [7.8, 3.6],          // petals are traced
  fill: [10.8, 2.6],         // petals fill with colour
};
const TURNS = 1.4;           // how many times the sky goes round

/* ---------- the real sky: [right ascension in hours, declination in degrees] ---------- */
const CONSTELLATIONS = [
  { // Little Dipper (its first star, the North Star, is the centre of the screen)
    stars: [[17.54, 86.59], [16.77, 82.04], [15.73, 77.79], [14.85, 74.16], [15.35, 71.83], [16.29, 75.76]],
    lines: [[-1, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2]],
  },
  { // Big Dipper
    stars: [[11.06, 61.75], [11.03, 56.38], [11.90, 53.69], [12.26, 57.03], [12.90, 55.96], [13.40, 54.93], [13.79, 49.31]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  { // Cassiopeia
    stars: [[0.15, 59.15], [0.675, 56.54], [0.945, 60.72], [1.43, 60.24], [1.91, 63.67]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  { // Cepheus
    stars: [[21.31, 62.59], [21.48, 70.56], [23.66, 77.63], [22.83, 66.20], [22.18, 58.20]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 3]],
  },
  { // Draco
    stars: [[17.94, 51.49], [17.51, 52.30], [17.54, 55.18], [17.89, 56.87], [19.21, 67.66], [19.80, 70.27], [18.35, 72.73],
      [17.15, 65.71], [16.40, 61.51], [16.03, 58.57], [15.42, 58.97], [14.07, 64.38], [12.56, 69.79], [11.52, 69.33]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13]],
  },
];

/* ---------- the flower: one petal per constellation star, outer ring first ---------- */
// n = petals, R = length, w = width, colours are [red, green, blue]
const RINGS = [
  { n: 13, R: 178, w: 0.25, throat: [90, 12, 60], mid: [205, 50, 95], tip: [255, 165, 150] },
  { n: 11, R: 142, w: 0.28, throat: [120, 18, 60], mid: [232, 82, 100], tip: [255, 190, 155] },
  { n: 8, R: 103, w: 0.33, throat: [150, 30, 55], mid: [248, 125, 95], tip: [255, 214, 160] },
  { n: 5, R: 65, w: 0.42, throat: [185, 70, 40], mid: [255, 180, 95], tip: [255, 240, 200] },
];

const TAU = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const at = (t, [start, dur]) => smooth((t - start) / dur);      // 0 → 1 during a WHEN step
const lerp = (a, b, k) => a + (b - a) * k;
const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

let seed = 1012027;          // seeded random: the same sky every time
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------- match each real star to a petal ---------- */
const heroes = CONSTELLATIONS.flatMap((c) => (c.stars = c.stars.map(([ra, dec]) => (
  { a: ra / 24 * TAU, r: (90 - dec) * 4.6, depth: 1, size: 5.5, ph: rnd() * TAU }
))));
console.assert(heroes.length === RINGS.reduce((s, r) => s + r.n, 0), "need exactly one petal per star");
{
  const near = (x) => x - TAU * Math.round(x / TAU);            // angle between -half and +half a turn
  const pool = [...heroes].sort((p, q) => q.r - p.r);
  RINGS.forEach((ring, ri) => {
    const mine = pool.splice(0, ring.n).sort((p, q) => p.a - q.a);
    const target = (i, off) => (i + off) / ring.n * TAU + ri * 0.21;
    const cost = (off) => mine.reduce((s, h, i) => s + near(target(i, off) - h.a) ** 2, 0);
    let best = 0;
    for (let off = 1; off < ring.n; off++) if (cost(off) < cost(best)) best = off;
    ring.petals = mine.map((h, i) => {
      h.ring = ring;
      h.turn = near(target(i, best) - h.a);                     // shortest way round to its petal
      return h;
    });
  });
}
const dust = Array.from({ length: 230 }, () => (
  { a: rnd() * TAU, r: 14 + 500 * Math.sqrt(rnd()), depth: 0.35 + rnd() * 0.5, size: 1.2 + rnd() * 2.2, ph: rnd() * TAU }
));

/* ---------- movement ---------- */
const spin = (t) => t * 0.012 + TURNS * TAU * at(t, WHEN.spin);
const zoom = (t) => Math.exp(2.6 * (1 - at(t, WHEN.zoom)));     // 13× closer at the start

// one petal, pointing along its own angle: u = centre (0) → tip (1), v = across (-1 … 1)
function petal(ring, u, v, open) {
  const w = ring.w * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.85))), 0.8) * (0.72 + 0.28 * open);
  return [ring.R * u, ring.R * w * v];
}
// the outline as one path: tip → centre → tip. Its angle only ever increases, so a turning star can draw it.
const outline = (ring, s, open) => petal(ring, Math.abs(1 - 2 * s), s < 0.5 ? 1 : -1, open);

const polar = (a, r) => [r * Math.cos(a), -r * Math.sin(a)];    // the northern sky turns anticlockwise
function place(star, t) {
  const g = star.ring ? at(t, WHEN.gather) : 0;
  let a = star.a + spin(t), r = star.r * Math.pow(zoom(t), star.depth);
  if (g > 0) {
    const [x, y] = outline(star.ring, at(t, WHEN.draw), at(t, WHEN.fill));
    a += star.turn * g + Math.atan2(y, x);
    r = lerp(r, Math.hypot(x, y), g);
  }
  return polar(a, r);
}

/* ---------- drawing ---------- */
const canvas = document.querySelector("canvas"), ctx = canvas.getContext("2d");
const title = document.querySelector("h1"), button = document.querySelector("button");

const glow = document.createElement("canvas");                  // one soft dot, reused for every star
glow.width = glow.height = 64;
{
  const g = glow.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "#fff"); gr.addColorStop(0.16, "rgba(255, 244, 225, .9)");
  gr.addColorStop(0.4, "rgba(255, 205, 160, .22)"); gr.addColorStop(1, "rgba(160, 170, 255, 0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}
function dot([x, y], size, alpha) {
  ctx.globalAlpha = clamp(alpha);
  ctx.drawImage(glow, x - size, y - size, size * 2, size * 2);
  ctx.globalAlpha = 1;
}
function path(pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
}

let scale = 1, reach = 500;
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  scale = Math.min(innerWidth / 400, innerHeight / 480);
  reach = Math.hypot(innerWidth, innerHeight) / 2 / scale;      // distance to the screen corner
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, canvas.width / 2, canvas.height / 2);
}
addEventListener("resize", resize);
resize();

function drawStar(star, t, alpha) {
  // light trail: where the star was during the last moments
  const tail = lerp(0.1, 0.95, at(t, [5, 1.5])), pts = [];
  for (let k = 0; k <= 12; k++) pts.push(place(star, Math.max(0, t - tail * k / 12)));
  ctx.lineWidth = star.ring ? 1.3 : 0.7;
  for (let k = 0; k < 12; k += 3) {
    ctx.strokeStyle = star.ring ? `rgba(255, 215, 170, ${alpha * 0.7 * (1 - k / 12)})` : `rgba(170, 190, 255, ${alpha * 0.5 * (1 - k / 12)})`;
    path(pts.slice(k, k + 4)); ctx.stroke();
  }
  dot(pts[0], star.size, alpha * (0.8 + 0.2 * Math.sin(t * 2.2 + star.ph)));
}

function drawPetal(star, t) {
  const ring = star.ring, s = at(t, WHEN.draw), fill = at(t, WHEN.fill);
  const steps = 48, pts = [];
  for (let k = 0; k <= steps * s; k++) pts.push(outline(ring, k / steps, fill));
  pts.push(outline(ring, s, fill));
  ctx.save();
  ctx.rotate(-(star.a + star.turn + spin(t)));
  ctx.scale(1, -1);
  if (fill > 0) {
    const gr = ctx.createLinearGradient(0, 0, ring.R, 0);
    gr.addColorStop(0, rgba(ring.throat, fill)); gr.addColorStop(0.55, rgba(ring.mid, 0.88 * fill)); gr.addColorStop(1, rgba(ring.tip, 0.9 * fill));
    ctx.fillStyle = gr;
    path(pts); ctx.fill();
  }
  ctx.strokeStyle = rgba(ring.tip, 0.9 - 0.25 * fill);
  ctx.lineWidth = 1;
  path(pts); ctx.stroke();
  // wireframe inside the petal, appearing once the outline is nearly closed
  const wire = at(t, [WHEN.draw[0] + WHEN.draw[1] * 0.6, 1.8]);
  if (wire > 0) {
    ctx.strokeStyle = rgba(ring.tip, 0.55 - 0.1 * fill);
    ctx.lineWidth = 0.6;
    const row = (n, f) => { path(Array.from({ length: n + 1 }, (_, k) => f(k / n))); ctx.stroke(); };
    [-0.6, -0.2, 0.2, 0.6].forEach((v) => row(14, (q) => petal(ring, q * wire, v, fill)));
    [0.3, 0.5, 0.7, 0.86].forEach((u) => u < wire && row(4, (q) => petal(ring, u + 0.03 * Math.sin(q * Math.PI), q * 2 - 1, fill)));
  }
  ctx.restore();
}

function draw(t) {
  const fill = at(t, WHEN.fill), z = zoom(t);
  const bg = ctx.createRadialGradient(0, 0, 10, 0, 0, reach);
  bg.addColorStop(0, "#14204d"); bg.addColorStop(0.5, "#0a1030"); bg.addColorStop(1, "#050816");
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = bg;
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2);

  // the message is pulled away faster than the stars, until it is one of them
  const far = at(t, WHEN.zoom);
  title.style.transform = `scale(${Math.exp(-5.2 * far)})`;
  title.style.opacity = 1 - smooth((far - 0.72) / 0.25);

  ctx.globalCompositeOperation = "lighter";
  dust.forEach((s) => drawStar(s, t, 0.75));

  const lines = at(t, WHEN.lines) * (1 - at(t, WHEN.linesOff));
  if (lines > 0) {
    ctx.strokeStyle = `rgba(190, 205, 255, ${0.55 * lines})`;
    ctx.lineWidth = 0.9;
    CONSTELLATIONS.forEach((c) => c.lines.forEach(([i, j]) => {
      path([i < 0 ? [0, 0] : place(c.stars[i], t), place(c.stars[j], t)]); ctx.stroke();
    }));
  }

  if (fill > 0) {                                               // halo behind the flower
    const h = ctx.createRadialGradient(0, 0, 0, 0, 0, 260);
    h.addColorStop(0, `rgba(255, 110, 110, ${0.4 * fill})`); h.addColorStop(1, "rgba(255, 90, 130, 0)");
    ctx.fillStyle = h;
    ctx.fillRect(-260, -260, 520, 520);
  }
  ctx.globalCompositeOperation = "source-over";
  if (t > WHEN.draw[0]) RINGS.forEach((ring) => ring.petals.forEach((s) => drawPetal(s, t)));

  ctx.globalCompositeOperation = "lighter";
  heroes.forEach((s) => drawStar(s, t, 1 - 0.35 * fill));
  // the North Star, which stays as the heart of the flower
  dot([0, 0], 13 + 16 * fill + 1.5 * Math.sin(t * 2), smooth((far - 0.7) / 0.3));
}

/* ---------- start ---------- */
let start = null;                                               // set by the tap
(function frame(now) {
  draw(start === null ? 0 : Math.max(0, (now - start) / 1000));
  requestAnimationFrame(frame);
})(performance.now());
button.addEventListener("click", () => { button.disabled = true; start = performance.now(); });
