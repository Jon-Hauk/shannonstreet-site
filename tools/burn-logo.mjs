// Turns assets/logo.webp into a seamless burning loop. Needs ffmpeg. Usage: node tools/burn-logo.mjs OUT_DIR [--still]
// Fire drifts outward from the disc along the logo's own shape. Letters and the dark centre are copied through unchanged.
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { spawnSync, spawn } from "node:child_process";
import { cpus } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const W = 1100, H = 614, N = W * H, FPS = 30, SECS = 6, F = FPS * SECS, k = W / 1375;
const CX = 848 * k, CY = 379 * k, R = 219 * k;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

function blur(src, r) { // three box passes, close to a Gaussian
  let a = Float32Array.from(src), b = new Float32Array(N);
  for (let p = 0; p < 3; p++) {
    for (let y = 0; y < H; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * W + clamp(x, 0, W - 1)];
      for (let x = 0; x < W; x++) { b[y * W + x] = s / (2 * r + 1); s += a[y * W + Math.min(x + r + 1, W - 1)] - a[y * W + Math.max(x - r, 0)]; } }
    for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[clamp(y, 0, H - 1) * W + x];
      for (let y = 0; y < H; y++) { a[y * W + x] = s / (2 * r + 1); s += b[Math.min(y + r + 1, H - 1) * W + x] - b[Math.max(y - r, 0) * W + x]; } }
  }
  return a;
}

// Letters: flood the dark metal inside the S and T, then grow the mask over the glowing outline.
function keepMask(img) {
  const m = new Float32Array(N), stack = [];
  for (const [x, y] of [[130, 290], [180, 340], [250, 380], [130, 410], [230, 255], [350, 300], [350, 420], [290, 260], [415, 260]]) stack.push(Math.round((y + 50) * k) * W + Math.round((x + 300) * k));
  const x0 = 400 * k, x1 = 735 * k, y0 = 282 * k, y1 = 490 * k;
  while (stack.length) { const i = stack.pop(), x = i % W, y = (i / W) | 0;
    if (m[i] || x < x0 || x > x1 || y < y0 || y > y1) continue;
    const r = img[i * 3], b = img[i * 3 + 2]; if (r - b > 45) continue;
    m[i] = 1; stack.push(i + 1, i - 1, i + W, i - W); }
  const g = Math.round(9 * k), out = new Float32Array(N);
  for (let i = 0; i < N; i++) if (m[i]) for (let dy = -g; dy <= g; dy++) for (let dx = -g; dx <= g; dx++) if (dx * dx + dy * dy <= g * g) out[i + dy * W + dx] = 1;
  const soft = blur(out, 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, X = x / k - 300, Y = y / k - 50;
    const word = Math.min(smooth(436, 444, X) * (1 - smooth(926, 946, X)), smooth(252, 264, Y) * (1 - smooth(420, 432, Y)));
    const lower = X > 800 ? 1 - smooth(338, 352, Y) : 1;
    const disc = 1 - smooth(R - 5, R - 1, Math.hypot(x - CX, y - CY));
    if (X > 434 && X < 948 && Y > 250 && Y < (X > 800 ? 354 : 434)) out[i] = 1; // never drag the words into the fire
    soft[i] = Math.max(soft[i], word * lower, disc); }
  return { all: soft, letters: out };
}

const perm = new Uint8Array(512); { let s = 7; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y, z, px, py, pz) { // Perlin noise that repeats every px, py, pz
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), w = (a, p) => ((a % p) + p) % p;
  x -= X; y -= Y; z -= Z; const u = fade(x), v = fade(y), t = fade(z), x0 = w(X, px), x1 = w(X + 1, px), y0 = w(Y, py), y1 = w(Y + 1, py), z0 = w(Z, pz), z1 = w(Z + 1, pz);
  const h = (a, b, c) => perm[perm[perm[a] + b] + c], L = (a, b, t) => a + (b - a) * t;
  return L(L(L(grad(h(x0, y0, z0), x, y, z), grad(h(x1, y0, z0), x - 1, y, z), u), L(grad(h(x0, y1, z0), x, y - 1, z), grad(h(x1, y1, z0), x - 1, y - 1, z), u), v),
    L(L(grad(h(x0, y0, z1), x, y, z - 1), grad(h(x1, y0, z1), x - 1, y, z - 1), u), L(grad(h(x0, y1, z1), x, y - 1, z - 1), grad(h(x1, y1, z1), x - 1, y - 1, z - 1), u), v), t);
}

function prepare(img) {
  const { all, letters } = keepMask(img), w = letters.map(v => 1 - v), wb = blur(w, 9);
  // Smooth dark plate behind the fire, so only the fire itself moves.
  const plate = [0, 1, 2].map(c => { let a = new Float32Array(N); const r = 6;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 255; for (let d = -r; d <= r; d += 2) { v = Math.min(v, img[(y * W + clamp(x + d, 0, W - 1)) * 3 + c], img[(clamp(y + d, 0, H - 1) * W + x) * 3 + c]); } a[y * W + x] = v; }
    return blur(a, 7); });
  const warm = new Float32Array(N); for (let i = 0; i < N; i++) warm[i] = w[i] * Math.max(0, img[i * 3] - img[i * 3 + 2] - 12) / 150;
  const heat = blur(warm, 9); for (let i = 0; i < N; i++) heat[i] = clamp(heat[i] / (wb[i] + .15) * 1.5);
  const jit = new Float32Array(N), dir = new Float32Array(N * 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = Math.atan2(y - CY, x - CX), d = Math.hypot(x - CX, y - CY) - R;
    jit[i] = noise(x / 170, y / 170, 3.3, 256, 256, 256) * .9;
    const tw = a + noise(x / 110, y / 110, 9.1, 256, 256, 256) * 1.2, s = 30 * k * 1.25 * smooth(-2, 45, d);
    dir[i * 2] = Math.cos(tw) * s; dir[i * 2 + 1] = Math.sin(tw) * s; }
  return { all, w, plate, heat, jit, dir };
}

function frame(img, P, t, out) { // t runs 0..1 over the loop
  const s = [0, 0, 0, 0], sample = (x, y) => { x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001); const X = x | 0, Y = y | 0, fx = x - X, fy = y - Y; s[0] = s[1] = s[2] = s[3] = 0;
    for (let q = 0; q < 4; q++) { const j = (Y + (q >> 1)) * W + X + (q & 1), v = (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy) * P.w[j]; for (let c = 0; c < 3; c++) s[c] += v * Math.max(0, img[j * 3 + c] - P.plate[c][j]); s[3] += v; } };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, keep = P.all[i];
    if (keep > .995) { for (let c = 0; c < 3; c++) out[i * 3 + c] = img[i * 3 + c]; continue; }
    const p1 = (((t * 2 + P.jit[i]) % 1) + 1) % 1, p2 = (p1 + .5) % 1, w1 = 1 - Math.abs(2 * p1 - 1), w2 = 1 - w1, n = Math.sqrt(w1 * w1 + w2 * w2), e = [0, 0, 0];
    for (const [p, w] of [[p1, w1], [p2, w2]]) { sample(x - P.dir[i * 2] * (p - .5) * 2, y - P.dir[i * 2 + 1] * (p - .5) * 2);
      for (let c = 0; c < 3; c++) e[c] += w * (s[c] + .05 * Math.max(0, img[i * 3 + c] - P.plate[c][i])) / (s[3] + .05); }
    const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy) - R, a = Math.atan2(dy, dx) / (2 * Math.PI) + .5, h = P.heat[i];
    let fl = 0, gl = 1;
    if (h > .01) { const rr = Math.sqrt(Math.max(0, d) + 4) * .62;
      const f1 = noise(a * 26, rr - t * 8, t * 4, 26, 8, 4), f2 = noise(a * 58 + f1, rr * 2 - t * 16, t * 6 + 2, 58, 16, 6), f3 = noise(a * 120 + f2, rr * 4 - t * 32, t * 8, 120, 32, 8);
      const f = f1 + .55 * f2 + .3 * f3; gl = 1 + .55 * f; fl = h * smooth(-.05, .75, f) * 1.15; }
    const hot = [255 * clamp(fl * 1.7), 215 * Math.pow(clamp(fl * 1.15), 1.5), 110 * Math.pow(clamp(fl), 2.6)];
    for (let c = 0; c < 3; c++) { const base = clamp(P.plate[c][i] + e[c] / n * gl, 0, 255), v = 255 - (255 - base) * (255 - hot[c]) / 255; out[i * 3 + c] = clamp(v * (1 - keep) + img[i * 3 + c] * keep + .5, 0, 255); } }
  // Loose embers, thrown outward and fading before each one restarts.
  let sd = 99; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let q = 0; q < 420; q++) { const a = rnd() * 6.2832, o = rnd(), far = (40 + 130 * rnd() * rnd()) * k * 1.25, bend = rnd() - .5, size = .7 + rnd() * .9, warmth = rnd(), l = (t * (rnd() < .5 ? 1 : 2) + o) % 1;
    const X0 = CX + Math.cos(a) * (R + 14), Y0 = CY + Math.sin(a) * (R + 14), src = P.heat[clamp(Y0 | 0, 0, H - 1) * W + clamp(X0 | 0, 0, W - 1)]; if (src < .12) continue;
    const an = a + bend * l * .5, rad = R + 2 + far * Math.pow(l, .8), X = CX + Math.cos(an) * rad, Y = CY + Math.sin(an) * rad, br = Math.sin(Math.PI * Math.pow(l, .6)) * clamp(src * 2);
    for (let yy = Math.floor(Y - 3); yy <= Y + 3; yy++) for (let xx = Math.floor(X - 3); xx <= X + 3; xx++) { if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const i = yy * W + xx, g = br * Math.exp(-((xx - X) ** 2 + (yy - Y) ** 2) / (size * size)) * (1 - P.all[i]); if (g < .01) continue;
      const col = [255, 120 + 100 * warmth, 40 + 60 * warmth]; for (let c = 0; c < 3; c++) out[i * 3 + c] = 255 - (255 - out[i * 3 + c]) * (1 - g * col[c] / 255); } }
}

if (isMainThread) {
  const dir = process.argv[2], still = process.argv.includes("--still"), src = fileURLToPath(new URL("../assets/logo.webp", import.meta.url));
  const raw = spawnSync("ffmpeg", ["-v", "error", "-i", src, "-vf", `scale=${W}:${H}:flags=lanczos`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1e9 }).stdout;
  const img = new Uint8Array(new SharedArrayBuffer(N * 3)); img.set(raw);
  const count = still ? 6 : F, all = new Uint8Array(new SharedArrayBuffer(N * 3 * count)), next = new Int32Array(new SharedArrayBuffer(4));
  await Promise.all(Array.from({ length: Math.max(1, cpus().length - 2) }, () => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: { img, all, next, count } }).on("exit", ok).on("error", no))));
  const rate = still ? 1 : FPS, enc = (args, data = all) => new Promise((ok, no) => { const p = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", `${rate}`, "-i", "-", ...args], { stdio: ["pipe", "inherit", "inherit"] }); p.on("exit", c => c ? no(Error("ffmpeg failed")) : ok()); p.stdin.end(data); });
  if (still) await enc([join(dir, "f%d.png")]);
  else await Promise.all([
    enc(["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-crf", "25", "-preset", "slow", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", join(dir, "logo-sun.mp4")]),
    enc(["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libsvtav1", "-crf", "38", "-preset", "6", "-pix_fmt", "yuv420p10le", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", join(dir, "logo-sun.webm")]),
    enc(["-frames:v", "1", "-c:v", "libwebp", "-quality", "86", join(dir, "logo-still.webp")], all.subarray(0, N * 3))]);
  // Checks: the step from last frame to first must look like any other step, and the lettering must not change.
  const diff = (a, b) => { let s = 0; for (let i = 0; i < N * 3; i++) s += Math.abs(all[a * N * 3 + i] - all[b * N * 3 + i]); return s / N / 3; };
  if (!still) { const steps = [10, 50, 90, 130, 170].map(f => diff(f, f + 1)); console.log("normal steps", steps.map(v => v.toFixed(2)).join(" "), "| loop join", diff(F - 1, 0).toFixed(2)); }
  const P = prepare(img); let moved = 0, kept = 0; for (let f = 0; f < count; f += still ? 1 : 15) for (let i = 0; i < N; i++) if (P.all[i] > .995) { kept++; for (let c = 0; c < 3; c++) if (all[(f * N + i) * 3 + c] !== img[i * 3 + c]) { moved++; break; } }
  console.log("protected pixels that changed:", moved, "of", kept);
} else {
  const { img, all, next, count } = workerData, P = prepare(img);
  for (let f; (f = Atomics.add(next, 0, 1)) < count;) frame(img, P, f / count, all.subarray(f * N * 3, (f + 1) * N * 3));
}
