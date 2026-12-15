const presets = [
  {
    light: 0.35,
    particles: 0.35,
    bloom: false,
    echo: false,
    air: false,
    wind: false,
  },
  {
    light: 0.7,
    particles: 0.65,
    bloom: true,
    echo: true,
    air: false,
    wind: true,
  },
  { light: 1, particles: 1, bloom: true, echo: true, air: true, wind: true },
  {
    light: 1.15,
    particles: 1.35,
    bloom: true,
    echo: true,
    air: true,
    wind: true,
  },
];
const key = "survey.gale.1";
export const reduced =
  typeof matchMedia !== "undefined" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
export const style = {
  ...presets[2]!,
  level: 2,
  voice: 4,
  flash: !reduced,
  shake: !reduced,
};
try {
  const stored = JSON.parse(localStorage.getItem(key) || "null");
  if (stored)
    for (const k of Object.keys(style) as (keyof typeof style)[]) {
      const v = stored[k];
      if (
        typeof style[k] === "boolean"
          ? typeof v === "boolean"
          : Number.isFinite(v) &&
            v >= 0 &&
            v <=
              (
                { light: 1.15, particles: 1.35, voice: 10, level: 4 } as Record<
                  string,
                  number
                >
              )[k]!
      )
        Object.assign(style, { [k]: v });
    }
} catch {}
if (reduced)
  Object.assign(style, {
    air: false,
    flash: false,
    shake: false,
    echo: false,
    wind: false,
  });
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(style));
  } catch {}
}
export function options(arena = false) {
  const flags: Record<string, string> = {
    bloom: "泛光",
    air: "扭曲",
    wind: "环境",
    echo: "残影",
    ...(arena ? { flash: "闪光", shake: "震动" } : {}),
  };
  return (
    '<aside class="gale"><label>画质<select data-opt="level">' +
    ["低", "中", "高", "极高", "自定义"]
      .map(
        (s, i) =>
          '<option value="' +
          i +
          '" ' +
          (style.level === i ? "selected" : "") +
          ">" +
          s +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    ["voice", "particles", "light"]
      .map(
        (k, i) =>
          "<label>" +
          ["人声", "粒子", "光照"][i] +
          '<input data-opt="' +
          k +
          '" type="range" min="0" max="' +
          [10, 1.35, 1.15][i] +
          '" step="' +
          (i ? ".05" : "1") +
          '" value="' +
          style[k as keyof typeof style] +
          '"></label>',
      )
      .join("") +
    Object.entries(flags)
      .map(
        ([k, s]) =>
          '<label><input type="checkbox" data-opt="' +
          k +
          '" ' +
          (style[k as keyof typeof style] ? "checked" : "") +
          ">" +
          s +
          "</label>",
      )
      .join("") +
    "</aside>"
  );
}
if (typeof document !== "undefined")
  document.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement,
      k = el.dataset?.opt;
    if (!k || !Object.hasOwn(style, k)) return;
    const val = el.type === "checkbox" ? el.checked : Number(el.value);
    Object.assign(style, { [k]: val });
    const root = el.closest(".gale")!;
    if (k === "level") {
      Object.assign(style, presets[Number(val)]);
      if (reduced)
        Object.assign(style, { air: false, echo: false, wind: false });
      root.outerHTML = options(!!root.closest(".arena"));
    } else if (k !== "voice") {
      style.level = 4;
      root.querySelector("select")!.value = "4";
    }
    save();
  });
