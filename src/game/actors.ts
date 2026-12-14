// Original Canvas artwork. World-unit anchors are at the centre of the hit circles.
// Paths and raster frames have separate lifetimes.
type Kind = "player" | "melee" | "ranged" | "practice" | "boss" | "disc";
type Paint = string | CanvasGradient;
const { cos, sin, PI, abs, max } = Math;
const ink = "#212133",
  cream = "#fff9d9",
  gold = "#ffc147",
  cyan = "#4ffff7";
const paths = new Map<string, Path2D>();

// Lazy transparent atlas. Bucket repeated walk cycles, retain precise direction
// for the disc, spin, attack and transient poses. Bound memory on long runs.
const atlas = new Map<string, HTMLCanvasElement>();
export function actor(
  c: CanvasRenderingContext2D,
  kind: Kind,
  x: number,
  y: number,
  angle: number,
  action: string,
  time: number,
  intensity = 0,
) {
  if (
    kind === "disc" ||
    kind === "boss" ||
    action === "throw" ||
    action === "catch" ||
    action === "draw" ||
    action === "death" ||
    action === "spin" ||
    action === "hurt"
  ) {
    draw(c, kind, x, y, angle, action, time, intensity);
    return;
  }

  const period =
    action === "run"
      ? 55 * PI * 2
      : action === "idle" && kind === "player"
        ? 3400
        : 1200;
  const frame = Math.floor((time % period) / (action === "idle" ? 58 : 33));
  const direction = Math.round((angle * 12) / PI);
  const key = kind + "/" + action + "/" + direction + "/" + frame;
  const side = 112;
  let sheet = atlas.get(key);
  if (!sheet) {
    sheet = document.createElement("canvas");
    sheet.width = sheet.height = side * 1.5;
    const ctx = sheet.getContext("2d")!;
    ctx.scale(1.5, 1.5);
    ctx.lineJoin = ctx.lineCap = "round";
    draw(
      ctx,
      kind,
      side / 2,
      side / 2,
      (direction * PI) / 12,
      action,
      frame * (action === "idle" ? 58 : 33),
    );
    if (atlas.size >= 180) atlas.delete(atlas.keys().next().value!);
    atlas.set(key, sheet);
  }
  c.drawImage(sheet, x - side / 2, y - side / 2, side, side);
}
export function draw(
  c: CanvasRenderingContext2D,
  kind: Kind,
  x: number,
  y: number,
  angle: number,
  action: string,
  time: number,
  intensity = 0,
): void {
  const death = action === "death",
    hurt = action === "hurt",
    stun = action === "stun";
  if (death && time >= 400) return;
  const boss = kind === "boss",
    hero = kind === "player";
  const dash = action === "dash",
    run = action === "run" || dash;
  const spin = action === "spin",
    wind = action === "windup",
    strike = action === "attack";
  const face = spin ? time / 32 : angle,
    dx = abs(cos(face)),
    dy = sin(face);
  const step = run ? sin(time / (boss ? 100 : 55)) : 0;
  const bob = run ? 3.7 * abs(step) : 1.3 * sin(time / 190);

  function paint(fill: Paint, width: number, path?: Path2D) {
    c.fillStyle = fill;
    if (path) c.fill(path);
    else c.fill();
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = ink;
      if (path) c.stroke(path);
      else c.stroke();
    }
  }
  function shape(d: string, fill: Paint, width = 0) {
    let p = paths.get(d);
    if (!p) paths.set(d, (p = new Path2D(d)));
    paint(fill, width, p);
  }
  function oval(
    a: number,
    b: number,
    w: number,
    h: number,
    fill: Paint,
    width = 0,
  ) {
    c.beginPath();
    c.ellipse(a, b, w, h, 0, 0, 2 * PI);
    paint(fill, width);
  }
  function shade(top: number, bottom: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) =>
      g.addColorStop(i / (colors.length - 1), color),
    );
    return g;
  }
  function glow(a: number, b: number, r: number, color: string) {
    const g = c.createRadialGradient(a, b, 0, a, b, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    oval(a, b, r, r, g);
  }
  function star(a: number, b: number, radius: number, hue: string) {
    c.save();
    c.translate(a, b);
    c.scale(radius, radius);
    shape("M0 -1 Q.1 -.1 .85 0 Q.1 .1 0 1 Q-.1 .1 -.85 0 Q-.1 -.1 0 -1", hue);
    oval(0, 0, 0.15, 0.15, "#fff");
    c.restore();
  }
  c.save();
  c.translate(x, y);
  c.lineJoin = c.lineCap = "round";
  if (kind !== "disc" && cos(face) < 0) c.scale(-1, 1);
  if (death) c.globalAlpha *= 1 - time / 400;

  if (kind !== "disc") {
    c.save();
    c.translate(0, boss ? 56 : hero ? 30 : 21);
    c.scale(1, 0.28);
    const radius = boss ? 90 : hero ? 31 : 34;
    glow(0, 0, radius, "#17162cc4");
    oval(0, 0, radius * 0.72, radius * 0.64, "#21153039");
    c.restore();
  }
  if (death) {
    const f = time / 400;
    for (let i = 0; i < 14; i++) {
      const a = (i * PI) / 7,
        r = (boss ? 69 : 28) * (0.6 + f);
      star(r * cos(a), r * sin(a) - 38 * sin(f * PI), 6, i % 2 ? gold : cyan);
    }
    c.translate(0, f * (boss ? 55 : 24));
    c.scale(1, 1 - f);
  } else if (hurt) {
    c.translate(3 * sin(time / 9), -3);
    star(-25, -19, 9, gold);
    star(25, -21, 8, cream);
  } else if (stun) {
    for (let i = 0; i < 3; i++) {
      const a = time / 137 + (2 * PI * i) / 3;
      star((boss ? 44 : 19) * cos(a), (boss ? -82 : -35) + sin(a) * 6, 7, gold);
    }
  }

  if (hero) {
    const back = dy < -0.52;
    const drawBack =
      action === "draw"
        ? Math.sin((intensity * PI) / 2)
        : action === "throw"
          ? Math.max(0, 1 - intensity * 5) ** 2
          : 0;
    const toss = action === "throw" ? intensity : 0;
    const sweep = Math.sin(Math.PI * Math.min(1, toss * 1.9));
    const catchFlex = action === "catch" ? sin(PI * intensity) : 0;
    const recoil = hurt ? Math.sin(Math.PI * Math.sqrt(intensity)) : 0;
    const lean =
      -0.28 * drawBack + sweep * 0.39 - 0.21 * catchFlex - 0.42 * recoil;
    const reach =
      action === "throw" || action === "catch" || spin || !!drawBack;
    const leather = shade(-5, 8, "#e4914a", "#934527", "#542834");
    const coat = shade(7, 23, "#066677", "#12ccb9", "#075276");
    const scarf = shade(0, 11, "#ff8e4e", "#ff362e", "#ad1140");
    // Swing boots on opposed arcs and keep the planted sole level.
    for (const s of [1, -1]) {
      c.save();
      c.translate(s * (7 + 6 * step * dx), 24 - 8 * max(0, s * step));
      c.rotate(s * step * 0.55);
      shape("M-5 -10 H5 V1 Q10 2 9 7 Q5 10 -6 8Z", leather, 2.4);
      shape("M-5 -4 H5 V-1 H-5Z", "#e9a04f");
      shape("M-5 5 Q1 7 9 5 L9 7 H-5Z", "#472638");
      oval(5, 3, 2, 0.9, "#ffce7d");
      c.restore();
    }
    c.translate(
      dash ? 5 : lean * 10,
      -bob + (wind ? 5 : 0) + 5 * drawBack - 5 * recoil,
    );
    c.rotate(lean);
    c.rotate(dash ? 0.32 : run ? 0.11 * dx : spin ? 0.17 : 0);
    // The two scarf ends flutter out of phase.
    for (const s of [1, -1]) {
      c.save();
      c.translate(-9, 4);
      c.rotate(
        (s === 1 ? -0.48 : -0.12) +
          (run ? 0.4 : 0.05) +
          0.55 * (sweep + recoil) -
          0.24 * drawBack +
          0.16 * sin(time / 94 + s),
      );
      c.scale((s === 1 ? 0.72 : 1) * (run ? 1.28 : 1), s === 1 ? 0.7 : 1);
      shape(
        "M2 -3 C-10 2 -17 -10 -29 -5 L-24 0 L-29 5 C-18 0 -10 12 2 4Z",
        shade(-5, 7, "#ff8447", "#fb3331", "#9d1534"),
        2.3,
      );
      shape("M-27 -5 C-17 -8 -10 3 0 -2 Q-6 4 -18 -2Z", "#ffad62");
      c.restore();
    }
    function pack() {
      c.save();
      c.translate(back ? -2 * dx : -14, 12);
      shape("M-8 -8 Q0 -12 9 -6 V7 Q7 12 -8 9Z", leather, 2.5);
      shape("M-8 -6 H9 L8 0 L0 3 L-8 0Z", "#db8343", 1.5);
      oval(0, 2, 2, 2.6, gold, 1);
      shape("M-9 -11 H9 Q13 -8 9 -5 H-9 Q-13 -8 -9 -11Z", "#ffdc9a", 1.8);
      shape("M-6 -11 H-3 V-5 H-6ZM4 -11 H7 V-5 H4Z", "#9d5632");
      c.restore();
    }
    if (!back) pack();
    function arm(s: number) {
      const extending = s > 0 && reach;
      const arc =
        action === "throw"
          ? -1.8 + 2.6 * Math.min(1, toss * 3.6)
          : -1.8 * drawBack;
      const reachAngle = Math.asin(dy) + arc;
      const length = 21 - 12 * catchFlex + 4 * sweep;
      const extend =
        action === "throw" || action === "catch"
          ? Math.min(1, (1 - intensity) * 3)
          : action === "draw"
            ? drawBack
            : 1;
      const handX = extending
        ? 15 + extend * (length * cos(reachAngle) - 9)
        : s * (15 - 7 * step);
      const handY = extending
        ? 14 + extend * (length * sin(reachAngle) - 8)
        : 14 - s * 5 * step;
      c.beginPath();
      c.moveTo(9 * s, 6);
      c.lineTo(handX, handY);
      c.strokeStyle = ink;
      c.lineWidth = 12;
      c.stroke();
      c.strokeStyle = coat;
      c.lineWidth = 7.6;
      c.stroke();
      oval(
        handX,
        handY,
        5.3,
        5.2,
        shade(handY - 5, handY + 5, "#ffb56a", "#99442d"),
        2,
      );
      oval(handX - 1.5, handY - 2.1, 2, 1, "#ffe5a5");
      if (s === 1 && action === "catch") star(handX + 5, handY - 3, 9, cream);
    }
    if (back || !reach) arm(1);
    shape("M-9 1 H10 L14 19 Q3 25 -13 20Z", coat, 2.5);
    shape("M-6 9 L-4 9 L-3 15 L-6 15Z", "#57f5d7");
    shape("M-11 15 Q0 17 12 14 L13 18 Q0 21 -11 18Z", "#69332b", 1.4);
    c.save();
    c.translate(4 * dx, 1);
    shape("M-3 13 H4 V18 H-3Z", gold, 1.2);
    shape("M-2 13 H3 V14 H-2Z", cream);
    c.restore();
    arm(-1);
    if (back) pack();

    c.save();
    c.translate(dx * 2.7, dy - 2);
    c.rotate(-0.045 + step * 0.065);
    // Tousled hair sits below the curved brim.
    shape(
      "M-18 -13 Q-23 1 -14 3 L-15 6 Q-3 10 8 4 L14 5 L17 0 L20 1 L17 -15Z",
      shade(-11, 6, "#a75232", "#4c2325"),
      2.5,
    );
    if (!back) {
      c.translate(dx * 4.6, 0);
      oval(-13, -3, 4.5, 4, "#ed985c", 1.8);
      oval(
        0,
        -5,
        14,
        11.5,
        shade(-11, 5, "#da7346", "#ffc67d", "#ffdfa1"),
        1.8,
      );
      shape(
        "M-15 -12 L-14 -2 Q-10 -4 -8 -9 L-8 -6 L0 -11 L-1 -8 L9 -13Z",
        "#713121",
      );
      for (const s of [-1, 1]) {
        const eye = s * 6 + dx * 1.9;
        oval(eye, -3, 2.45, hurt || time % 3400 > 3290 ? 0.8 : 4.1, ink);
        if (!hurt && time % 3400 <= 3290)
          oval(eye - 0.6, -4.8, 0.96, 1.15, "#fff");
        oval(eye * 1.28, 1.5, 2.75, 1.23, "#fb8361");
      }
      shape("M-1 .6 Q1 2.1 4 .4 Q1 5 -1 .6", "#7a3030");
      c.translate(-dx * 4.6, 0);
    }
    // Pale canvas helmet, saddle leather band and a brass compass.
    c.translate(0, -1.7);
    oval(0, -13.5, 26.5, 6, "#a45b32", 2.5);
    oval(0, -15.1, 26, 4.6, shade(-20, -10, cream, "#ffe298", "#ce843c"));
    shape(
      "M-19 -15 Q-18 -34 -2 -34 Q16 -35 19 -15 Q1 -10 -19 -15Z",
      shade(-34, -14, "#fffefa", "#ffefc0", "#d49b51"),
      2.3,
    );
    shape("M-15 -22 Q-13 -32 1 -32 Q-8 -30 -9 -24Z", "#fffff5");
    shape("M-3 -33 Q7 -31 6 -20 L7 -20 Q8 -32 -3 -33", "#dcb577");
    shape(
      "M-18 -22 Q-1 -18 18 -22 L19 -16 Q-1 -11 -19 -16Z",
      shade(-22, -13, "#c87637", "#65312a"),
      1.4,
    );
    shape(
      "M-16 -20 L-11 -19 L-11 -18 L-16 -19ZM-9 -19 L-6 -18.5 L-6 -17.5 L-9 -18Z",
      "#efb065",
    );
    shape("M-24 -15 Q-1 -11 24 -15 Q9 -8 -20 -12Z", "#fff6cb");
    if (!back) {
      const pin = dx * 10;
      oval(pin, -18, 5.7, 5.7, shade(-24, -13, "#fff6a8", "#db7724"), 1.7);
      oval(pin, -18, 3.6, 3.6, "#076675");
      star(pin, -18, 4.1, "#edffff");
    }
    c.restore();
    shape("M-14 0 Q-4 5 13 2 Q17 5 12 8 Q-1 11 -14 8 Q-18 5 -14 0Z", scarf, 2);
    shape("M-12 3 Q0 8 13 4 Q3 10 -12 3", "#ff9960");
    oval(-11, 6, 4.6, 4, scarf, 1.6);
    oval(-12, 4.6, 1.7, 0.8, "#ffa558");
    if (!back && reach) arm(1);
  } else if (kind === "disc") {
    // One swept profile repeated about the jewel. The point (24,-32) is at radius 40.
    const boosted = action === "burst" || action === "drawBurst";
    const flying = action === "burst" || action === "spin";
    glow(0, 0, 44, boosted ? "#ffae39af" : "#36f8ff97");
    const turn = angle + time * (flying ? 0.032 : 0.014);
    c.rotate(turn);
    if (flying) {
      // Tapered wakes follow each tip. Leave clear gaps between the four blades.
      c.save();
      for (let i = 0; i < 4; i++) {
        c.rotate(PI / 2);
        shape(
          "M24 -32 A40 40 0 0 0 -24 -32 Q0 -40 24 -32Z",
          boosted ? "#ffc531a8" : "#9cefff9c",
        );
        shape(
          "M24 -32 A40 40 0 0 0 -13 -38 Q6 -39 24 -32Z",
          boosted ? "#fff6ad" : "#f1ffff",
        );
        shape(
          "M19 -27 Q7 -35 -13 -29 Q3 -30 19 -27Z",
          boosted ? "#ffdb6aba" : "#aeecffaf",
        );
      }
      c.restore();
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      const shine = Math.pow(max(0, cos(turn + (i * PI) / 2)), 6);
      shape(
        "M-5 -6 C-16 -25 1 -45 24 -32 Q8 -34 5 -18 L4 -7Z",
        shade(-37, -7, "#ffffff", "#a6d9ee", "#547b9f", "#213b63", "#9fc0df"),
        2,
      );
      shape("M-5 -7 C-16 -25 1 -44 24 -32 C5 -37 -7 -24 -5 -7Z", "#f5ffff");
      shape(
        "M-4 -10 Q-5 -32 20 -32 Q5 -29 1 -12Z",
        shade(-31, -10, "#cceaff", "#698cb1", "#203254"),
      );
      shape(
        "M-2 -9 Q2 -27 14 -30 Q6 -26 4 -10Z",
        boosted ? "#ffed89" : "#d1f6ff",
      );
      shape(
        "M-8 -11 L-3 -16 L5 -12 L4 -6 L-4 -5Z",
        shade(-16, -6, cream, gold, "#9e4d24"),
        1.4,
      );
      shape("M-5 -11 L-3 -14 L2 -12 L-2 -11Z", cream);
      if (shine > 0.06) {
        c.save();
        c.globalAlpha *= shine;
        star(6, -34, 8, cream);
        c.restore();
      }
    }
    oval(0, 0, 10, 10, shade(-10, 10, cream, gold, "#ac5728"), 2);
    oval(0, 0, 6.8, 6.8, shade(-7, 7, "#fff", cyan, "#008fa6", "#193b66"), 1.8);
    star(-1, -2, 5, "#fff");
  } else if (kind === "practice") {
    const wood = shade(-2, 23, "#602d28", "#d88740", "#9b512e");
    shape("M-5 -3 H5 V21 H-5Z", wood, 2.5);
    shape("M-16 24 L-14 19 L-5 17 H5 L14 19 L16 24Z", wood, 2.5);
    shape("M-12 20 L0 18 L13 20 L0 21Z", "#ffc777");
    c.translate(hurt ? 3 : 0, -5);
    c.rotate(hurt ? 0.13 : 0);
    oval(0, 0, 23, 23, shade(-23, 23, "#ffc172", "#bf6229", "#773728"), 2.6);
    for (const r of [19, 14, 9, 5]) {
      oval(
        0,
        0,
        r,
        r,
        r === 19 || r === 9
          ? shade(-r, r, "#fffcef", "#ffd798")
          : shade(-r, r, "#ff6044", "#ac2031"),
        r === 19 ? 1.7 : 0,
      );
    }
    oval(-1, -1, 1.8, 1.7, cream);
    for (const s of [-1, 1]) {
      oval(s * 21, 0, 1.6, 1.6, "#ffdf82", 0.8);
      oval(0, s * 21, 1.6, 1.6, "#ffdf82", 0.8);
    }
  } else if (kind === "ranged") {
    // A hovering amethyst sentinel. The vanes unfurl as its core charges.
    const hover = sin(time / 205),
      spread = wind ? 6 : strike ? -2 : hover;
    c.translate(0, 3 * hover - 3);
    const shell = shade(-20, 18, "#fac6ff", "#a05ac3", "#502f83", "#302a50");
    const brass = shade(-8, 16, "#ffeaa5", "#ffbb4a", "#a6522a");
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      c.translate(spread, -0.9 * hover);
      c.rotate(-0.032 * spread);
      shape("M11 -10 Q22 -12 29 -21 Q30 8 17 15 L11 7Z", shell, 2.4);
      shape("M13 -9 L27 -17 L24 -7 L16 -2Z", "#cf8ded");
      shape("M18 -11 L28 -19 L23 -12Z", "#fff6fa");
      shape("M16 2 L27 -6 L25 1 L18 8Z", brass, 1.25);
      shape("M19 10 L24 4 L18 16Z", "#a477e0");
      c.restore();
    }
    shape(
      "M0 -26 Q21 -12 17 5 L12 13 L0 25 L-12 13 L-17 5 Q-21 -12 0 -26Z",
      shell,
      2.6,
    );
    shape("M-16 -4 L-10 -14 L0 -24 L-5 -11Z", "#f7cdff");
    shape("M0 -24 L4 -12 L15 -6 L10 -15Z", "#9a53bf");
    shape("M-14 8 L0 16 L14 8 L0 21Z", brass, 1.5);
    shape("M0 -23 L6 -14 L0 -6 L-6 -14Z", brass, 1.4);
    shape("M0 -19 L3 -14 L0 -10 L-3 -14Z", "#aa3859");
    oval(0, 1, 14, 12.5, "#3e244a", 2);
    oval(0, 1, 11.5, 10.5, "#231b39", 1.2);
    c.translate(dx * 3.2 + (strike ? dx * 4 : 0), dy * (strike ? 7 : 3));
    glow(0, 1, wind ? 33 : 16, wind ? "#ffea71" : "#ff5325c0");
    const core = wind ? 10 : 7.5 + 0.48 * sin(time / 94);
    oval(0, 1, core, core, shade(-6, 8, "#ff4e23", "#ffdb61", "#ff6225"), 1);
    oval(0, 1, wind ? 8 : 4, 6, wind ? "#fff" : "#a72c31");
    oval(0, 1, 1.7, 4.8, cream);
    oval(-3.6, -2, 2.2, 1.8, "#fffee5");
    if (strike) star(14 * dx, 14 * dy, 16, cream);
  } else {
    // Shale plates share a light-facing bevel, a chipped rim and a cool underside.
    const k = boss ? 2.55 : 1;
    c.scale(k, k);
    function plate(a: number, b: number, w: number, h: number, tilt = 0) {
      c.save();
      c.translate(a, b);
      c.rotate(tilt);
      c.scale(w / 10, h / 10);
      shape(
        "M-10 -1 L-6 -9 L3 -10 L10 -5 L9 5 L3 9 L-6 8 L-10 4Z",
        shade(-10, 8, "#a8b4bd", "#5b6680", "#383853"),
        (boss ? 14 : 23) / w,
      );
      shape("M-10 -1 L-6 -9 L3 -10 L10 -5 L3 -6 L-4 -5Z", "#ccd1ce");
      shape("M-10 -1 L-4 -5 L-2 2 L-6 6 L-10 4Z", "#818ca1");
      shape("M10 -5 L9 5 L3 9 L-6 8 L3 4Z", "#332f4b");
      shape("M-6 -9 L2 -10 L-4 -8 L-8 -4Z", "#fff4d2");
      shape("M0 -6 L2 -3 L0 -2 L1 2 L-1 -2 L1 -3Z", "#383951");
      c.restore();
    }
    function gem(a: number, b: number, w: number, h: number, tilt: number) {
      c.save();
      c.translate(a, b);
      c.rotate(tilt);
      c.scale(w / 5, h / 14);
      shape(
        "M-5 -2 L-4 -10 L0 -14 L5 -10 L5 -2 L0 1Z",
        shade(
          -14,
          0,
          boss ? "#ffdf94" : "#fff094",
          boss ? "#fa361b" : "#ff6825",
          boss ? "#78112b" : "#9e2030",
        ),
        boss ? 1.3 : 2,
      );
      shape("M-4 -10 L0 -14 L5 -10 L0 -8Z", boss ? "#fff3ca" : "#ffda6b");
      shape("M0 -8 L5 -10 L5 -2 L0 1Z", boss ? "#b00b2b" : "#c13a23");
      shape("M-4 -10 L0 -8 L-3 -3Z", boss ? "#ff873a" : "#ffac43");
      shape("M0 -14 L0 -8 L-3 -10Z", "#fff");
      c.restore();
    }
    const reach = strike || dash ? 6 : wind ? -4 : 0;
    const lift = wind ? 3 : stun ? 2 : -bob / k;
    for (const s of [-1, 1]) {
      plate(s * 13 - 4 * dx, 13 - max(0, step * s * 5), 9, 9, s * 0.25);
    }
    c.translate(0, lift);
    oval(0, 0, 21, 18, "#343144", 2);
    function ridge() {
      c.save();
      c.translate(
        -8 * dx,
        dy <= -0.6 ? -10 + 0.44 * sin(time / 144) : -7 - 3 * dy,
      );
      if (boss) {
        glow(0, -9, 21 + intensity * 9, "#ff4615b0");
        gem(-6, -1, 4, 17, -0.76);
        gem(8, -2, 3, 13, 0.98);
        gem(6, -3, 4, 18, 0.5);
        gem(0, -1, 6, 23, -0.18);
        gem(3, 1, 4, 14, 0.25);
        gem(-6, 1, 3, 10, -0.4);
        glow(-2, -12, 9 + intensity * 10, "#ff982f9c");
        star(-4, -15, 2.8 + 5 * intensity, "#fff4bd");
      } else {
        gem(-5, -2, 5, 15, -0.42);
        gem(5, -1, 5, 15, 0.28);
      }
      c.restore();
    }
    if (dy > -0.6) ridge();
    plate(-3, -7, 15, 10, -0.23);
    plate(6, -6, 12, 10, 0.25);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      const offset = boss ? 22 : 17;
      plate(offset - 3, -4 - s * step, 10, 10, 0.45);
      const armRaise = wind ? 11 + sin(time / 45) : strike ? -3 : 0;
      c.translate(
        offset + 1 + reach * 0.5 + (wind ? 5 : 0),
        12 - max(0, -s * step * 7) - armRaise,
      );
      c.rotate(wind ? -0.75 : 0.12 * step);
      plate(0, 0, 9.7, 10, -0.3);
      if (boss) {
        shape("M-7 -5 L0 -1 L6 -6 L1 2 L-2 3Z", "#ff6224");
        gem(4, -5, 3, 9, 0.65);
      }
      for (const i of [-1, 1]) {
        c.save();
        c.translate(i * 3.5, 5);
        shape(
          "M-3 0 L2 -2 Q4 1 3 6 L-3 7Z",
          shade(-2, 7, cream, boss ? "#c88741" : "#778198"),
          boss ? 1 : 1.8,
        );
        c.restore();
      }
      c.restore();
    }
    c.save();
    c.translate(dx * (8 + reach), 2 + dy * (6 + reach));
    c.rotate(wind ? -0.14 : strike ? 0.12 : step * 0.055);
    if (strike) c.scale(1.08, 1.08);
    if (boss)
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        shape(
          "M10 -9 Q19 -11 22 -22 Q25 -6 12 0Z",
          shade(-19, -1, cream, "#f7c16d", "#944431"),
          1.4,
        );
        shape("M11 -8 Q19 -10 22 -21 Q20 -10 12 -5Z", cream);
        shape("M14 -10 Q18 -7 19 -4 L17 -3 Q16 -7 12 -9Z", "#b56937");
        c.restore();
      }
    oval(0, 1, 15, 13, "#202033", boss ? 1.3 : 2);
    plate(0, 8 + (strike ? 3 : 0), 11, 6);
    plate(0, -7, 16, 9);
    shape("M-14 -5 L0 0 L14 -5 L11 5 L0 7 L-11 5Z", "#20192e");
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      if (stun) oval(6, 1, 3.6, 0.7, gold);
      else {
        glow(6, 1, wind ? 13 : 7, "#ff5718be");
        shape("M1 1 L11 -3 Q10 5 3 4Z", wind ? cream : "#ff7127");
        shape("M3 1 L9 -1 Q8 4 4 3Z", "#ffed7c");
        oval(5.5, 1.5, 1.4, 1.5, "#fff");
      }
      shape(
        "M7 6 L12 4 L10 12 L7 10Z",
        shade(4, 12, cream, "#df9e55"),
        boss ? 0.9 : 1.5,
      );
      c.restore();
    }
    if (boss) {
      shape("M-11 -7 L-4 -5 L0 -11 L4 -5 L11 -7 L4 -3 L0 0 L-4 -3Z", "#fac579");
      shape("M-4 -6 L0 -12 L4 -6 L0 0Z", "#ff4021", 1);
      shape("M-3 -6 L0 -11 V-2Z", cream);
      glow(0, -6, 7, "#ff701877");
    }
    c.restore();
    if (dy <= -0.6) ridge();
  }
  c.restore();
}
