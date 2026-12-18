import { detour, nodes, rocks } from "./world";

type Point = { x: number; y: number };
type C = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const tau = Math.PI * 2;
const { sin, cos, floor, max, min, abs } = Math;
const clamp = (n: number) => max(0, min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Randomness belongs to a world cell, never to the camera or the rendering order.
function hash(x: number, y: number) {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number, scale: number) {
  x /= scale;
  y /= scale;
  const i = floor(x),
    j = floor(y);
  const u = x - i,
    v = y - j;
  return (
    mix(
      mix(hash(i, j), hash(i + 1, j), u * u * (3 - 2 * u)),
      mix(hash(i, j + 1), hash(i + 1, j + 1), u * u * (3 - 2 * u)),
      v * v * (3 - 2 * v),
    ) - 0.5
  );
}

function sheet(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.lineJoin = c.lineCap = "round";
  return c;
}

function oval(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  color: Paint,
  angle = 0,
) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, tau);
  c.fill();
}

const paths = new Map<string, Path2D>();
function path(c: C, d: string, fill: Paint | null, stroke?: Paint, width = 2) {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(p);
  }
}

function gradient(c: C, top: number, bottom: number, ...colors: string[]) {
  const g = c.createLinearGradient(-10, top, 10, bottom);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

function glow(c: C, x: number, y: number, w: number, h: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// The same swept disks as gameplay. Only the paint along their edges gets noise.
const segments = [nodes, detour]
  .flatMap((chain) =>
    chain.slice(1).map((b, i) => {
      const a = chain[i]!;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dr = b.r - a.r;
      const length2 = dx * dx + dy * dy;
      return {
        a,
        b,
        dx,
        dy,
        dr,
        inv: 1 / length2,
        slope: dr / Math.sqrt(length2 - dr * dr),
        left: min(a.x, b.x) - 1580,
        right: max(a.x, b.x) + 1580,
        top: min(a.y, b.y) - 1580,
        bottom: max(a.y, b.y) + 1580,
      };
    }),
  )
  .filter((s) => s.b.stage !== 5 || s.a.stage === 5);

export function surface(x: number, y: number, arena = false) {
  if (arena)
    return Math.hypot(x - 1600, y - 1000) < 300 || Math.abs(y - 1000) < 86
      ? "stone"
      : "grass";
  if (x >= 2670 && x <= 3140 && Math.abs(y - 335 + (x - 2670) * 0.277) < 72)
    return "wood";
  const { edge, biome } = sample(x, y),
    b = Math.round(biome);
  return b === 1
    ? "sand"
    : b === 2 || b === 4
      ? "stone"
      : edge > -54
        ? "water"
        : "grass";
}
const zone = [0, 1, 2, 3, 4, 0, 2, 3, 3];
function sample(x: number, y: number) {
  let edge = Infinity,
    trail2 = Infinity,
    biome = 0;
  for (const seg of segments) {
    if (x < seg.left || x > seg.right || y < seg.top || y > seg.bottom)
      continue;
    const { a, b, dx, dy, dr, inv, slope } = seg;
    const ox = x - a.x,
      oy = y - a.y,
      dot = ox * dx + oy * dy;
    const t = clamp((dot + slope * abs(ox * dy - oy * dx)) * inv);
    const u = ox - t * dx,
      v = oy - t * dy;
    edge = min(edge, Math.sqrt(u * u + v * v) - a.r - t * dr);
    const f = clamp(dot * inv),
      tx = ox - f * dx,
      ty = oy - f * dy;
    const distance2 = tx * tx + ty * ty;
    if (distance2 < trail2) {
      trail2 = distance2;
      biome = mix(zone[a.stage]!, zone[b.stage]!, f);
    }
  }
  return { edge, trail: Math.sqrt(trail2), biome };
}

// Deep water or ravine, shallows, foam, bank, lip, turf, sunlit grass, track.
const land = [
  "206670 42b6b6 b0f4db 784c3d e9bd66 5b974d 98c953 cddd75 ebc378 f5db98",
  "51283a 883443 e77049 813337 f99c59 b6583c db7946 e89b52 f7b762 f6cc80",
  "221c32 41334b 706079 452938 be8457 704541 916050 ab795e bd8960 d2a578",
  "142045 205f84 65efec 2c284e 7ad5cf 275171 387783 508f99 6fa7b6 88bfc6",
  "711d35 f84624 ffc351 311933 bd5340 562f42 81404c 9d5352 ad675a c87e60",
].map((row) =>
  row
    .split(" ")
    .map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))),
);

// Paint soft broad washes at reduced resolution. A one-sample gutter allows
// bilinear filtering across the edges of independently cached tiles.
const size = 384,
  step = 4,
  bleed = 2;
function wash(c: C, x0: number, y0: number) {
  const n = size / step + 2;
  const layer = sheet(n);
  const pixels = layer.createImageData(n, n);
  let k = 0;
  for (let j = -1; j < n - 1; j++)
    for (let i = -1; i < n - 1; i++) {
      const x = x0 + (i + 0.5) * step,
        y = y0 + (j + 0.5) * step;
      const p = sample(x, y);
      const large = noise(x, y, 180),
        mid = noise(x, y, 46),
        small = noise(x, y, 16);
      const d = p.edge + mid * 20 + small * 11;
      const track = p.trail + large * 88 + mid * 44 + small * 20;
      const grass = 6.4 + large * 1.85 + mid * 0.72 + small * 0.26;
      const tone =
        d > 80
          ? 0
          : d > 22
            ? 1 - clamp((d - 22) / 58)
            : d > 16
              ? 1 + (22 - d) / 6
              : d > 9
                ? 2 + (16 - d) / 7
                : d > 3
                  ? 3
                  : d > -2
                    ? 3 + (3 - d) / 5
                    : d > -6
                      ? 4 + (-2 - d) / 4
                      : mix(
                          5,
                          mix(
                            grass,
                            8.57 + mid * 0.55,
                            clamp((87 - track) / 35),
                          ),
                          clamp((-d - 6) / 53),
                        );
      const b = clamp((p.biome - floor(p.biome) - 0.16) * 1.47 + large * 0.18);
      const row = land[floor(p.biome)]!,
        next = land[min(4, floor(p.biome) + 1)]!;
      const t = floor(tone),
        u = tone - t;
      const light = large * 22 + mid * 13 + small * 10 + hash(x, y) * 4;
      for (let ch = 0; ch < 3; ch++) {
        if (x > 9000 && d > 18) {
          const puff = clamp(0.43 + large * 0.64 + mid * 0.22 + small * 0.06);
          pixels.data[k++] = mix(
            [83, 149, 205][ch]!,
            [255, 253, 237][ch]!,
            puff,
          );
          continue;
        }
        pixels.data[k++] =
          mix(
            mix(row[t]![ch]!, row[t + 1]![ch]!, u),
            mix(next[t]![ch]!, next[t + 1]![ch]!, u),
            b,
          ) + light;
      }
      pixels.data[k++] = 255;
    }
  layer.putImageData(pixels, 0, 0);
  c.drawImage(layer.canvas, x0 - step, y0 - step, n * step, n * step);
}

const leaf = [
  ["#154d43", "#21734a", "#4da546", "#95d54e", "#e0f675"],
  ["#53303b", "#804839", "#9c7137", "#ccc452", "#ffe77d"],
  ["#39273c", "#53454a", "#827059", "#c68e54", "#ffcf76"],
  ["#192c58", "#064f64", "#148b94", "#3ae5ce", "#b0ffff"],
  ["#391735", "#701939", "#cb3935", "#fa692e", "#ffca48"],
];

function tuft(
  c: C,
  x: number,
  y: number,
  s: number,
  b: number,
  flower: boolean,
) {
  c.save();
  c.translate(x, y);
  c.scale(x % 3 < 1 ? -s : s, s);
  c.rotate(sin(x + y) * 0.19);
  const [dark, shade, base, lit, tip] = leaf[b]!;
  oval(c, 1, 0, 12, 3, "#25223832");
  path(
    c,
    "M-9 1Q-9 -5 -16 -9Q-8 -10 -4 -6L-6 -17Q0 -14 1 -6Q6 -13 13 -12L7 -3L15 -5L8 1Z",
    shade!,
  );
  path(
    c,
    "M-7 0Q-10 -6 -13 -7Q-4 -7 -2 -2L-4 -14Q1 -11 1 -3Q6 -10 10 -10L5 0Z",
    lit!,
  );
  path(c, "M-7 1L-10 -4L-2 0L-1 -5L1 0L10 -3L7 1Z", base!);
  if (flower) {
    path(c, "M0 -3Q-3 -13 -1 -20", null, dark!, 1.4);
    for (let i = 0; i < 5; i++)
      oval(
        c,
        cos((i * tau) / 5) * 4 - 1,
        sin((i * tau) / 5) * 3 - 20,
        3.1,
        2.7,
        b === 0 ? "#fffcea" : tip!,
      );
    oval(c, -1, -20, 2.6, 2, "#ffae24");
  }
  c.restore();
}

const crowns = new Map<number, HTMLCanvasElement>();
function crown(c: C, x: number, y: number, s: number, b: number) {
  let sprite = crowns.get(b);
  if (!sprite) {
    const layer = sheet(336);
    layer.translate(168, 168);
    layer.scale(3, 3);
    paintCrown(layer, b);
    sprite = layer.canvas;
    crowns.set(b, sprite);
  }
  const r = 56 * s;
  c.drawImage(sprite, x - r, y - r, r * 2, r * 2);
}

function paintCrown(c: C, b: number) {
  const palette = leaf[b]!;
  c.save();
  const shape =
    "M-42 -3Q-52 -19 -34 -26Q-28 -43 -11 -38Q1 -51 19 -36Q35 -38 37 -22Q53 -13 44 1Q54 18 33 24Q29 38 10 34Q-5 47 -20 33Q-37 36 -38 20Q-55 15 -42 -3Z";
  path(c, shape, gradient(c, -38, 34, palette[2]!, palette[0]!), palette[0], 3);
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 7;
    c.save();
    c.translate(i === 7 ? -4 : cos(a) * 26, i === 7 ? -13 : sin(a) * 21 - 5);
    c.scale(0.51, 0.49);
    path(
      c,
      shape,
      gradient(c, -34, 27, palette[i === 7 ? 4 : 3]!, palette[2]!, palette[1]!),
    );
    path(
      c,
      "M-42 -14Q-42 -24 -34 -26Q-28 -43 -11 -38Q1 -51 19 -36Q4 -39 -5 -26Q-16 -30 -21 -19Q-27 -23 -42 -14",
      "#fff69550",
    );
    for (let j = 0; j < 5; j++) {
      oval(
        c,
        hash(i, j) * 52 - 26,
        hash(j, i) * 34 - 23,
        7,
        3.2,
        j % 2 ? "#faff9354" : "#09383b40",
        j % 2 ? 0.6 : -0.5,
      );
    }
    c.restore();
  }
  c.restore();
}

function tree(c: C, s: number, b: number) {
  c.scale(s, s);
  glow(c, 25, 11, 103, 44, "#15293296");
  path(
    c,
    "M-38 3Q-9 -5 -21 -76L16 -70Q7 -4 40 5Q21 6 11 3L1 12L-6 4Z",
    gradient(c, -65, 4, "#302335", "#683832", "#965637"),
    "#3d2a32",
    3,
  );
  path(
    c,
    "M-23 1Q-10 -4 -17 -51L-8 -43Q-4 -11 -23 1M1 6L0 -29L5 -1",
    "#cf8952",
  );
  crown(c, 18, -74, 1.29, b);
  crown(c, -33, -69, 0.98, b);
  crown(c, -12, -110, 1.14, b);
  tuft(c, -27, 5, 1, b, false);
}

function hut(c: C) {
  glow(c, 10, 6, 154, 46, "#293428bf");
  for (let i = -2; i <= 2; i++) {
    c.save();
    c.translate(i * 44, 0);
    path(c, "M-7 8H6V39H-7Z", "#804033", "#402632", 3);
    oval(c, 0, 40, 16, 2, "#ccfffda0");
    c.restore();
  }
  path(c, "M-107 13L-96 -18H90L113 13V24H-107Z", "#773937", "#3f2a31", 4);
  path(c, "M-107 13L-96 -18H90L113 13Z", "#d88d4a", "#3f2a31", 3);
  path(c, "M-101 3H104M-102 10H109", null, "#81422c", 2);
  const timber = "#522e2c";
  path(
    c,
    "M-85 -85H83L77 0Q8 12 -80 0Z",
    gradient(c, -64, 3, "#90422d", "#f2ac59"),
    timber,
    5,
  );
  for (let i = -70; i < 80; i += 19) {
    c.save();
    c.translate(i, 0);
    path(c, "M0 0L-3 -87", null, "#903c2e", 4);
    path(c, "M3 -7L1 -55", null, "#ffe18e", 2);
    c.restore();
  }
  path(c, "M-80 -2L77 -2M-78 -65L-74 1M73 -65L72 -2", null, timber, 11);
  path(c, "M-22 3V-38Q0 -62 22 -38V3Z", "#342634", timber, 6);
  for (const x of [-49, 49]) {
    c.save();
    c.translate(x, -29);
    path(
      c,
      "M-14 -15H14V12H-14Z",
      gradient(c, -16, 10, "#ff9f28", "#fff4ac"),
      timber,
      5,
    );
    path(c, "M0 -13V10M-12 -2H13", null, timber, 3);
    glow(c, 0, 0, 37, 37, "#ffd5567a");
    c.restore();
  }
  path(c, "M44 -90L47 -158H75L72 -78", "#834432", timber, 4);
  path(c, "M40 -152V-165H82V-151Z", "#c47747", timber, 4);
  const roof =
    "M-109 -55Q-75 -92 -33 -149Q-4 -158 30 -150Q68 -91 110 -58Q67 -49 28 -64L0 -85L-35 -61Q-65 -49 -109 -55Z";
  path(
    c,
    roof,
    gradient(c, -144, -56, "#ffba51", "#ea643a", "#aa3930"),
    timber,
    6,
  );
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(0, -i * 23);
    c.scale(1 - i * 0.19, 1);
    path(
      c,
      "M-93 -65Q-70 -60 -43 -69Q-27 -70 0 -95Q32 -60 93 -66",
      null,
      "#92352c",
      5,
    );
    path(
      c,
      "M-90 -68Q-70 -63 -43 -72Q-27 -73 0 -98Q32 -63 90 -69",
      null,
      "#ffb457",
      3,
    );
    c.restore();
  }
  path(c, "M-41 -58L0 -97L42 -59Z", "#ffce6d", timber, 4);
  oval(c, 0, -72, 9, 9, timber);
  oval(c, 0, -72, 5, 5, "#fff6a8");
  tuft(c, -76, 8, 1.6, 0, true);
  tuft(c, 66, 9, 1.4, 0, false);
}

function stone(c: C, r: number, b: number) {
  const [dark, side, lit, light] = [
    ["#374145", "#657369", "#a1ad87", "#eeecb7"],
    ["#612d35", "#a94332", "#df7544", "#ffc772"],
    ["#342737", "#65515a", "#987667", "#eabe8c"],
    ["#1c204a", "#414475", "#5375a1", "#8bdbdc"],
    ["#28182f", "#563044", "#803e49", "#f47b45"],
  ][b]!;
  c.scale(r / 40, r / 40);
  glow(c, 9, 14, 63, 31, "#0c163a8a");
  path(
    c,
    "M-41 11L-37 -17L-21 -36L8 -42L31 -32L42 -9L38 13L21 23L-17 24Z",
    gradient(c, -31, 21, side!, dark!),
    dark,
    3,
  );
  path(
    c,
    "M-37 -17L-21 -36L8 -42L31 -32L25 -14L5 -5L-21 -8Z",
    gradient(c, -40, -6, light!, lit!),
  );
  path(c, "M-37 -17L-21 -8L-14 19L-39 9Z", lit!);
  path(c, "M-34 -18L-21 -34L6 -40L-15 -29L-21 -18Z", light!);
  path(c, "M17 -37L10 -24L18 -19L11 -4L23 -20L16 -25Z", side!);
  path(c, "M-9 2L0 0L9 2L4 5L-7 6Z", side!);
}

function scenery(c: C, x0: number, y0: number) {
  if (x0 > 3000 && x0 < 4500 && y0 > -2190 && y0 < -250) railway(c);
  if (x0 > 5550) {
    // Fragments of the temple's old flagstone paving.
    for (let j = floor((y0 - 64) / 47); j * 47 < y0 + size + 47; j++) {
      for (let i = floor((x0 - 120) / 94); i * 94 < x0 + size + 120; i++) {
        const x = i * 94 + (j % 2) * 47,
          y = j * 47,
          p = sample(x, y);
        if (p.edge > -52 || p.biome < 3.7 || hash(i, j) < 0.38) continue;
        c.save();
        c.translate(x, y);
        c.globalAlpha = 0.08 + 0.18 * hash(j, i);
        path(
          c,
          "M-43 -21L29 -21L44 -12L44 18L34 21L-39 21L-44 14Z",
          "#c57456",
          "#57283b",
          3,
        );
        path(c, "M-42 13L-42 -19L27 -19M30 -19L42 -12", null, "#ffca83", 3);
        if (hash(i - 23, j) < 0.3)
          path(c, "M-18 -21L-6 -11L-14 4L2 20", null, "#522039", 2);
        c.restore();
      }
    }
  }
  // The cell jitter stays stable even when a branch crosses the tile gutter.
  const visible = (x: number, y: number, r: number) =>
    x + r > x0 - bleed &&
    x - r < x0 + size + bleed &&
    y + r > y0 - bleed &&
    y - r < y0 + size + bleed;
  for (let j = floor((y0 - 32) / 22); j * 22 < y0 + size + 50; j++) {
    for (let i = floor((x0 - 55) / 22); i * 22 < x0 + size + 55; i++) {
      const v = hash(i, j),
        u = hash(j + 913, i);
      const x = (i + v) * 22,
        y = (j + u) * 22;
      const { edge, trail, biome } = sample(x, y);
      const b = Math.round(biome);
      if (b === 4 && edge < -13 && v < 0.69) continue;
      if (b === 1 && x > 2670 && x < 3140 && edge < 14) continue;
      if (edge > 14) {
        if (v < 0.28) {
          oval(
            c,
            x,
            y,
            3 + u * 19,
            0.6 + u * 0.9,
            b === 4 ? "#ffeb6575" : "#adfff32d",
          );
          oval(c, x - 5, y + 5, 2 + u * 5, 0.8, "#ffffff36");
        }
      } else if (
        edge > -10 ||
        (trail > 74 && v < 0.22 + noise(x, y, 93) * 0.42)
      ) {
        tuft(
          c,
          x,
          y,
          (edge > -10 ? 0.68 : 0.34) + u * 0.59,
          b,
          hash(j, i) < 0.22,
        );
      } else if (v < 0.53) {
        const h = trail < 75 ? "#74342d2a" : "#182d3824";
        oval(c, x, y, 1 + u * 5, 1 + u * 1.6, h, -0.23);
        oval(c, x - 2, y - 2, 1 + u * 4, 1, "#fff8bd40", -0.23);
        oval(c, x + 6, y + 4, 2, 1, h);
      }
    }
  }
  for (let j = floor((y0 - 123) / 98); j * 98 < y0 + size + 244; j++) {
    for (let i = floor((x0 - 210) / 98); i * 98 < x0 + size + 210; i++) {
      const v = hash(i + 171, j),
        u = hash(j, i);
      const x = (i + v * 0.64) * 98,
        y = (j + u * 0.64) * 98;
      const { edge, biome } = sample(x, y);
      if (x > 9000 && edge > 32) {
        if (v < 0.19) {
          oval(c, x, y, 55, 10, "#ebfbff72");
          oval(c, x - 22, y - 5, 25, 12, "#fff9ef96");
          oval(c, x + 9, y - 9, 23, 15, "#fff9ef96");
        }
        continue;
      }
      if (edge < 30 || (abs(x - 56) < 140 && y > 0 && y < 300)) continue;
      const b = Math.round(biome);
      c.save();
      c.translate(x, y);
      if (b === 0 && edge > 104 && sample(x, y - 125).edge > 36)
        tree(c, 0.81 + v * 0.45, 0);
      else if (
        b > 0 &&
        edge > 93 &&
        v < (b === 4 ? 0.105 : b === 1 ? 0.31 : b === 2 ? 0.15 : 0.38) &&
        sample(x, y - 124).edge > 38
      )
        relic(c, b, u, hash(i - 49, j));
      else if (v < 0.68) {
        if (v < 0.48) c.scale(-1, 1);
        c.scale(0.8 + hash(i, j) * 0.6, 0.8 + hash(j, i + 91) * 0.55);
        stone(c, min(edge * 0.66, 15 + u * 43), b);
      }
      c.restore();
    }
  }
  if (visible(56, 198, 190)) {
    c.save();
    c.translate(56, 198);
    hut(c);
    c.restore();
  }
  if (x0 < 3260 && x0 + size > 2540 && y0 < 540 && y0 + size > -40) bridge(c);
  if (x0 > 8500) {
    for (const chain of [
      detour,
      [nodes[27]!, nodes[28]!],
      [nodes[32]!, nodes[33]!],
      [nodes[37]!, nodes[38]!],
    ]) {
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1]!,
          b = chain[i]!;
        if (!visible(a.x, a.y, 730)) continue;
        c.save();
        c.translate(a.x, a.y);
        c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        c.scale(Math.hypot(b.x - a.x, b.y - a.y) / 484, a.r / 147);
        c.rotate(-Math.atan2(-130, 470));
        c.translate(-2670, -335);
        bridge(c);
        c.restore();
      }
    }
  }
  // Guardians come in pairs at the temple approach.
  for (const [x, y] of [
    [6270, -540],
    [6840, -540],
    [6350, -867],
    [6910, -867],
  ] as const) {
    if (visible(x, y, 190) && sample(x, y).edge > 64) {
      c.save();
      c.translate(x, y);
      glow(c, 0, 0, 94, 38, "#ff932c99");
      idol(c);
      c.restore();
    }
  }
  for (const r of rocks)
    if (visible(r.x, r.y, 92)) {
      c.save();
      c.translate(r.x, r.y);
      stone(c, r.r, Math.round(sample(r.x, r.y).biome));
      c.restore();
    }
}

const cache = new Map<string, HTMLCanvasElement>();
function tile(x: number, y: number) {
  const key = x + "," + y;
  let image = cache.get(key);
  if (!image) {
    const c = sheet(size + bleed * 2);
    c.translate(bleed - x, bleed - y);
    wash(c, x, y);
    scenery(c, x, y);
    image = c.canvas;
    if (cache.size >= 48) cache.delete(cache.keys().next().value!);
  } else cache.delete(key);
  cache.set(key, image);
  return image;
}

export function drawTerrain(
  c: C,
  camera: Point,
  time: number,
  _player: Point,
  batch?: import("./TileBatch").TileBatch,
) {
  const transform = batch ? c.getTransform() : undefined;
  c.save();
  // Overlap tile gutters so fractional camera offsets and high-DPI rendering
  // never interpolate against the transparent pixels beyond a tile.
  for (let y = floor(camera.y / size) * size; y < camera.y + 720; y += size) {
    for (
      let x = floor(camera.x / size) * size;
      x < camera.x + 1280;
      x += size
    ) {
      if (batch && transform)
        batch.add(
          tile(x, y),
          x - bleed + transform.e / transform.a,
          y - bleed + transform.f / transform.d,
        );
      else c.drawImage(tile(x, y), x - bleed, y - bleed);
    }
  }
  batch?.flush();
  warm(camera);
  if (camera.x < 230 && camera.y < 150)
    for (let i = 0; i < 5; i++) {
      const t = (time / 4000 + i / 5) % 1;
      c.globalAlpha = (1 - t) * 0.56;
      oval(
        c,
        116 + 22 * t + sin(t * 8) * 7,
        34 - t * 95,
        8 + 13 * t,
        10 + 10 * t,
        "#fff6d8",
      );
    }
  c.globalAlpha = 1;
  drift(c, camera, time / 1000);
  c.restore();
}

export function drawForeground(
  c: C,
  camera: Point,
  time: number,
  player: Point,
) {
  c.save();
  for (let j = floor((camera.y - 165) / 172); j * 172 < camera.y + 885; j++) {
    for (
      let i = floor((camera.x - 165) / 172);
      i * 172 < camera.x + 1445;
      i++
    ) {
      const u = hash(i + 7, j),
        x = (i + u) * 172,
        y = (j + hash(i, j + 4)) * 172;
      const { edge, biome } = sample(x, y);
      if (
        (x > 9000 && u < 0.87) ||
        edge < 14 ||
        edge > 140 ||
        (biome > 0.5 && (biome < 2.9 || biome > 3.4 || u < 0.52)) ||
        (x < 140 && y < 220)
      )
        continue;
      c.globalAlpha =
        0.22 +
        0.69 * clamp((Math.hypot(x - player.x, y - player.y) - 64) / 104);
      glow(c, x + 14, y + 34, 138, 99, "#153a3d80");
      crown(
        c,
        x + sin(time * 0.0018 + u * 21) * 3,
        y,
        1.8 + u,
        Math.round(biome),
      );
    }
  }
  c.globalAlpha = 1;
  const g = c.createLinearGradient(
    camera.x,
    camera.y,
    camera.x + 500,
    camera.y + 650,
  );
  g.addColorStop(0, "#fff29a39");
  g.addColorStop(0.5, "#fff9a900");
  g.addColorStop(1, "#20254924");
  c.fillStyle = g;
  c.fillRect(camera.x, camera.y, 1280, 720);
  c.restore();
}

function bridge(c: C) {
  c.save();
  c.translate(2670, 335);
  c.rotate(Math.atan2(-130, 470));
  // The deck follows the narrowing canyon. Worn boards, bevels and bindings
  // run perpendicular to the route, leaving its full playable width clear.
  const wood = "#552f32";
  for (let i = 0; i < 17; i++) {
    const n = hash(i, 50),
      x = i * 29,
      h = 147 - i * 1.38;
    c.save();
    c.translate(x, 0);
    c.scale(1, h / 148);
    c.rotate((n - 0.5) * 0.016);
    path(
      c,
      "M0 -146L25 -148L28 -73L25 39L27 145L0 149L-2 54L1 -58Z",
      gradient(
        c,
        -146,
        147,
        "#975037",
        n < 0.5 ? "#df9150" : "#e99e58",
        "#f2ba72",
        "#864431",
      ),
      wood,
      2.2,
    );
    path(c, "M3 -141L4 -12M6 25L4 142", null, "#ffdc8e99", 2);
    path(
      c,
      "M15 -131Q6 -63 17 -50T17 71L19 139M24 -117L21 -82",
      null,
      "#84402f55",
      1.8,
    );
    oval(c, 11, n * 190 - 95, 3, 8, "#6a2c2844");
    for (const side of [-1, 1]) oval(c, 13, side * 131, 3.5, 4, wood);
    c.restore();
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(6 + i * 120, (144 - i * 5.6) * side);
      path(c, "M-8 9L-10 -35H9L8 8Z", "#9d4b2c", wood, 3);
      oval(c, 0, -36, 11, 5, wood);
      oval(c, -1, -37, 8, 3, "#f3ae61");
      if (i < 4) {
        const rope = side > 0 ? "M1 -23Q52 9 120 -29" : "M1 -23Q60 8 120 -17";
        path(c, rope, null, wood, 8);
        path(c, rope, null, "#e7a75d", 4.5);
      }
      path(c, "M-10 -24L9 -28M-10 -19L9 -23", null, "#f8c66e", 3);
      c.restore();
    }
  c.restore();
}

function spire(c: C) {
  const ink = "#572639";
  path(
    c,
    "M-54 -5L-39 -29L-31 -88L-34 -102L-20 -140L16 -144L33 -123L30 -84L44 -34L56 -4L28 13L-24 15Z",
    gradient(c, -141, 13, "#ffad5d", "#ce5133", "#792e39"),
    ink,
    4,
  );
  path(
    c,
    "M16 -144L33 -123L30 -84L44 -34L56 -4L28 13L12 -77L20 -115Z",
    "#973237",
  );
  path(c, "M-33 -103L-19 -140L16 -144L28 -129L2 -118L-22 -120Z", "#ffc072");
  path(
    c,
    "M-31 -86L-6 -85L30 -94L31 -71L-12 -66L-34 -71ZM-42 -22L-28 -32L26 -35L-4 -23Z",
    "#f5914a",
  );
  path(
    c,
    "M-32 -87L-6 -86L14 -90M-36 -55L-8 -51L36 -62M-46 -12L2 -14",
    null,
    ink,
    3,
  );
  path(c, "M-12 -119L-4 -111L-16 -93L-9 -112L-20 -115Z", ink);
}

function gear(c: C) {
  c.save();
  c.scale(1, 0.84);
  const iron = "#362639";
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    path(c, "M-10 -36L-7 -52H7L10 -36Z", "#be7345", iron, 3);
    if (i % 2 === 0) path(c, "M-4 -37V0H4V-37Z", "#b36e46", iron, 3);
  }
  const rim = "M0 -36A36 36 0 1 0 .1 -36";
  path(c, rim, null, iron, 17);
  path(c, rim, null, gradient(c, -40, 36, "#f6b660", "#ac6233", "#733a2b"), 11);
  oval(c, 0, 0, 16, 16, iron);
  oval(c, 0, -2, 13, 13, "#ca7545");
  oval(c, 0, -2, 7, 7, iron);
  c.restore();
}

function lantern(c: C) {
  const ink = "#301f31";
  path(
    c,
    "M-13 2L-8 -106H9L11 3ZM-22 -84L-22 -99L61 -102L59 -88Z",
    gradient(c, -102, 4, "#b9733e", "#64403b"),
    ink,
    4,
  );
  path(c, "M7 -68L26 -86L39 -86L8 -52Z", "#7e4535", ink, 3);
  path(c, "M-7 -104L-9 -19M-21 -97L55 -99", null, "#ec9d4c", 3);
  path(c, "M47 -86V-67", null, ink, 4);
  path(
    c,
    "M32 -62L47 -73L63 -62L59 -39H35Z",
    gradient(c, -66, -36, "#fffeb3", "#ffa835"),
    ink,
    5,
  );
  path(c, "M32 -61H62M39 -60L41 -41M55 -60L54 -41", null, ink, 3);
  glow(c, 47, -52, 85, 87, "#ffae2cb0");
  glow(c, 47, -52, 27, 27, "#fff477da");
}

function crystal(c: C) {
  const outline = "#18234f";
  glow(c, 0, -38, 107, 103, "#3bf9fb80");
  for (const i of [0, -1, 1]) {
    c.save();
    c.translate(i * 9, 0);
    c.rotate(i * 0.63);
    if (i) c.scale(0.68, i < 0 ? 0.62 : 0.46);
    path(
      c,
      "M-12 1L-19 -77L-4 -114L16 -88L17 -8L6 4Z",
      gradient(c, -110, 2, "#abffff", "#44dbff", "#5d67dd", "#9d4cde"),
      outline,
      3,
    );
    path(c, "M-4 -114L-19 -77L-6 -68L16 -88Z", "#bbfcff");
    path(c, "M-4 -114L-6 -68L16 -88Z", "#77ebfa");
    path(c, "M-6 -68L16 -88L16 -8L4 3Z", "#4b38cc75");
    path(c, "M-17 -76L-7 -69L-8 -16Z", "#dfffff");
    path(c, "M-2 -65L9 -81L2 -51Z", "#ffffff99");
    c.restore();
  }
  glow(c, -6, -81, 62, 52, "#62fff986");
  tuft(c, -22, 5, 1.25, 3, false);
  tuft(c, 26, 5, 1, 3, true);
}

function idol(c: C) {
  const ink = "#27152c";
  path(
    c,
    "M-49 8V-12L-40 -19L-35 -60L-44 -98L-35 -128L38 -127L44 -98L34 -53L41 -19L49 -12V8Z",
    gradient(c, -125, 12, "#b25648", "#703747", "#351e33"),
    ink,
    5,
  );
  path(
    c,
    "M-42 -96L-58 -146L-23 -124L0 -161L25 -124L58 -146L42 -96L0 -77Z",
    gradient(c, -145, -77, "#df7545", "#853946", "#54283a"),
    ink,
    5,
  );
  path(c, "M-42 -99L0 -80L42 -99M-43 -16H43M-38 -27H38", null, "#eb6a31", 4);
  path(c, "M-36 -91L-6 -74L-16 -60L-36 -66ZM36 -91L6 -74L16 -60L36 -66Z", ink);
  path(
    c,
    "M-31 -80L-13 -72L-16 -68L-27 -70ZM31 -80L13 -72L16 -68L27 -70Z",
    "#ffda55",
  );
  path(c, "M0 -127L10 -108L0 -94L-10 -108Z", "#ffa32b", ink, 3);
  path(c, "M0 -79L14 -52L0 -46L-14 -52Z", "#bc5841", ink, 3);
  path(c, "M-20 -35L-9 -41L9 -41L20 -35", null, ink, 5);
  glow(c, 0, -72, 60, 32, "#ff522473");
}

function relic(c: C, b: number, u: number, v: number) {
  glow(c, 8, 5, 82, 36, "#150f3275");
  c.scale(0.63 + u * 0.59, 0.65 + u * 0.53);
  if (b === 1) {
    c.scale(0.78 + v * 0.65, 0.64 + v * 0.66);
    spire(c);
  } else if (b === 2) {
    if (v < 0.51) lantern(c);
    else {
      c.rotate(u * 1.4);
      gear(c);
    }
  } else if (b === 3) crystal(c);
  else if (v < 0.62) idol(c);
  else {
    path(
      c,
      "M-45 0V-17H-32V-96L-40 -112L-11 -103L29 -121L37 -94V-20H44V0Z",
      gradient(c, -116, 1, "#a44e44", "#512b40", "#372138"),
      "#261630",
      4,
    );
    path(
      c,
      "M-25 -97L-16 -83L-22 -65L-6 -82L-14 -96L19 -102L-8 -114Z",
      "#e95b2a",
    );
    path(
      c,
      "M-29 -30H33M-32 -21H36M-33 -86L-14 -82L34 -90",
      null,
      "#d35936",
      4,
    );
    path(c, "M-20 -91L-5 -87V-32H-20Z", "#2d172c88");
  }
}

// Build at most one nearby tile at a time, favouring scrolls toward a seam.
let pending = false;
function warm(camera: Point) {
  if (pending || typeof requestIdleCallback !== "function") return;
  for (
    let y = floor((camera.y - 160) / size) * size;
    y < camera.y + 880;
    y += size
  ) {
    for (
      let x = floor((camera.x - 160) / size) * size;
      x < camera.x + 1440;
      x += size
    ) {
      if (cache.has(x + "," + y)) continue;
      pending = true;
      requestIdleCallback(() => {
        pending = false;
        tile(x, y);
      });
      return;
    }
  }
}

function drift(c: C, camera: Point, t: number) {
  // Ripples, drifting pollen, mine dust, bioluminescent spores and cinders.
  for (let j = floor((camera.y - 64) / 96); j * 96 < camera.y + 850; j++) {
    for (let i = floor((camera.x - 64) / 96); i * 96 < camera.x + 1344; i++) {
      const u = hash(i + 123, j),
        v = hash(j + 8, i);
      const x = (i + u) * 96,
        y = (j + v) * 96;
      const { edge, biome } = sample(x, y);
      const b = Math.round(biome);
      const phase = u * tau + t * (0.65 + v * 0.68),
        bright = (sin(phase) + 1) / 2;
      if (edge > 14 && (b === 0 || b === 3 || b === 4)) {
        c.globalAlpha = bright * 0.7;
        oval(
          c,
          x + sin(phase) * 8,
          y,
          3 + bright * 17,
          1.1,
          b === 4 ? "#ffcb37" : "#aefefa",
        );
        oval(
          c,
          x - 9 + sin(phase) * 8,
          y + 4,
          6,
          0.8,
          b === 4 ? "#ff8937" : "#aefefa",
        );
      }
      if (u > 0.58 && b !== 4) continue;
      const life = (v + t * (0.12 + u * 0.11)) % 1;
      const px = x + 17 * cos(phase) + life * 24,
        py = y - life * (b === 4 ? 108 : 44);
      c.globalAlpha = sin(life * Math.PI) * 0.79;
      if (b === 3 || b === 4 || u < 0.08)
        glow(c, px, py, 14, 14, b === 3 ? "#48fffcad" : "#ffad3ca8");
      oval(
        c,
        px,
        py,
        b === 4 ? 1.6 : 2.4,
        b === 4 ? 3 : 1.5,
        b === 3 ? "#b8fff8" : b === 4 ? "#ffb843" : "#fff5af",
        phase * 0.7,
      );
    }
  }
}

function railway(c: C) {
  c.save();
  // A derelict siding curves out of the main trail around the stone.
  const track =
    "M4014 -576 C3960 -783 3735 -934 3902 -1162 S4182 -1384 4157 -1678";
  c.globalAlpha = 0.26;
  path(c, track, null, "#482237", 79);
  path(c, track, null, "#9b644a", 71);
  c.globalAlpha = 0.59;
  c.lineCap = "butt";
  c.setLineDash([14, 26]);
  path(c, track, null, "#472739", 96);
  path(c, track, null, "#965734", 90);
  c.setLineDash([]);
  for (const shift of [-29, 29]) {
    c.save();
    c.translate(shift, 0);
    path(c, track, null, "#281d34", 10);
    path(c, track, null, "#aba09b", 5);
    c.translate(-1, 0);
    path(c, track, null, "#f5cf97", 1.6);
    c.restore();
  }
  c.restore();
}

export { tree, stone, crystal, tuft, lantern };
