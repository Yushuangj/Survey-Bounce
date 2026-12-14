import { createLayer, type TileBatch } from "./TileBatch";
type C = CanvasRenderingContext2D;
type Sheet = HTMLCanvasElement;
type Slot = { x: number; y: number; size: number; key?: string };

// Fixed shelves bound VRAM and keep UVs stable while dynamic frames turn over.
class SpriteBatch {
  private slots = new Map<string, Slot>();
  private pools = new Map<number, Slot[]>();
  private used = new Set<Slot>();
  private vertices: number[] = [];
  private scratch = new Map<number, C>();
  private pending?: {
    ctx: C;
    x: number;
    y: number;
    size: number;
    width: number;
  };
  private send() {
    const p = this.pending;
    if (!p) return;
    const g = this.gl;
    g.texSubImage2D(
      g.TEXTURE_2D,
      0,
      p.x,
      p.y,
      p.width,
      p.size,
      g.RGBA,
      g.UNSIGNED_BYTE,
      p.ctx.canvas,
    );
    this.uploads++;
    this.pending = undefined;
  }
  private program: WebGLProgram;
  private buffer: WebGLBuffer;
  private texture: WebGLTexture;
  uploads = 0;
  draws = 0;
  constructor(readonly gl: WebGL2RenderingContext) {
    const g = gl;
    if (g.getParameter(g.MAX_TEXTURE_SIZE) < 4096) throw Error("atlas size");
    this.program = g.createProgram()!;
    for (const [type, src] of [
      [
        g.VERTEX_SHADER,
        `in vec4 xyuv; out vec2 uv;
      void main(){gl_Position=vec4(xyuv.x/640.-1.,1.-xyuv.y/360.,0.,1.);uv=xyuv.zw/4096.;}`,
      ],
      [
        g.FRAGMENT_SHADER,
        `precision highp float; uniform sampler2D atlas; in vec2 uv; out vec4 color;
      void main(){color=texture(atlas,uv);}`,
      ],
    ] as const) {
      const s = g.createShader(type)!;
      g.shaderSource(s, "#version 300 es\n" + src);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS))
        throw Error(g.getShaderInfoLog(s) ?? "sprite shader");
      g.attachShader(this.program, s);
      g.deleteShader(s);
    }
    g.bindAttribLocation(this.program, 0, "xyuv");
    g.linkProgram(this.program);
    if (!g.getProgramParameter(this.program, g.LINK_STATUS))
      throw Error("sprite link");
    g.useProgram(this.program);
    this.buffer = g.createBuffer()!;
    g.bindBuffer(g.ARRAY_BUFFER, this.buffer);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 4, g.FLOAT, false, 16, 0);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    this.texture = g.createTexture()!;
    const target = g.TEXTURE_2D;
    g.bindTexture(target, this.texture);
    g.texStorage2D(target, 1, g.RGBA8, 4096, 4096);
    g.texParameteri(target, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(target, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    if (g.getError()) throw Error("atlas allocation");
    let y = 0;
    for (const [size, rows] of [
      [176, 14],
      [384, 2],
      [768, 1],
    ] as const) {
      const slots: Slot[] = [];
      for (let j = 0; j < rows; j++, y += size)
        for (let x = 0; x + size <= 4096; x += size) slots.push({ x, y, size });
      this.pools.set(size, slots);
    }
  }
  // Rasterize only a missing local pose, never the screen. Same painter as Canvas.
  stamp(
    x: number,
    y: number,
    side: number,
    key: string,
    paint: (c: C) => void,
    sx = 1,
    sy = 1,
  ) {
    if (
      x + (side * Math.abs(sx)) / 2 < 0 ||
      y + (side * sy) / 2 < 0 ||
      x - (side * Math.abs(sx)) / 2 > 1280 ||
      y - (side * sy) / 2 > 720
    )
      return;
    const size = side <= 112 ? 176 : side <= 248 ? 384 : 768;
    let slot = key ? this.slots.get(key) : undefined;
    if (!slot) {
      const pool = this.pools.get(size)!;
      // Only flush if the slot about to be overwritten has pending geometry.
      if (this.used.has(pool[0]!)) this.flush();
      slot = pool.shift()!;
      pool.push(slot);
      if (slot.key) this.slots.delete(slot.key);
      slot.key = key;
      if (key) this.slots.set(key, slot);
      let ctx = this.scratch.get(size);
      if (!ctx) {
        const canvas = document.createElement("canvas");
        canvas.width = size === 176 ? 4048 : size;
        canvas.height = size;
        ctx = canvas.getContext("2d")!;
        this.scratch.set(size, ctx);
      }
      if (
        this.pending &&
        (size !== 176 ||
          this.pending.y !== slot.y ||
          this.pending.x + this.pending.width !== slot.x)
      )
        this.send();
      const pending = (this.pending ??= {
        ctx,
        x: slot.x,
        y: slot.y,
        size,
        width: 0,
      });
      const offset = pending.width;
      pending.width += size;
      ctx.clearRect(offset, 0, size, size);
      ctx.save();
      ctx.translate(offset + size / 2, size / 2);
      ctx.scale(1.5, 1.5);
      ctx.lineJoin = ctx.lineCap = "round";
      paint(ctx);
      ctx.restore();
    }
    this.used.add(slot);
    for (const i of [0, 1, 2, 1, 3, 2]) {
      const u = ((i % 2) - 0.5) * side,
        v = ((i >> 1) - 0.5) * side;
      this.vertices.push(
        x + u * sx,
        y + v * sy,
        slot.x + size / 2 + u * 1.5,
        slot.y + size / 2 + v * 1.5,
      );
    }
  }
  flush() {
    this.send();
    if (!this.vertices.length) return;
    const g = this.gl;
    g.bufferData(
      g.ARRAY_BUFFER,
      new Float32Array(this.vertices),
      g.STREAM_DRAW,
    );
    g.drawArrays(g.TRIANGLES, 0, this.vertices.length / 4);
    this.draws++;
    this.vertices.length = 0;
    this.used.clear();
  }
  destroy() {
    const g = this.gl;
    g.useProgram(null);
    g.deleteTexture(this.texture);
    g.deleteBuffer(this.buffer);
    g.deleteProgram(this.program);
    this.scratch.clear();
    this.slots.clear();
  }
}

export function enabled() {
  const selection = new URLSearchParams(location.search).get("render");
  return (selection ?? document.documentElement.dataset.renderer) === "gl";
}

export function switchBackend() {
  const url = new URL(location.href);
  url.searchParams.set("render", enabled() ? "canvas" : "gl");
  location.assign(url.href);
}

// The input surface remains the top plane. Canvas paths between the two GL
// passes preserve occlusion without copying the viewport back through JS.
export class WorldRenderer {
  private layers: Sheet[] = [];
  private mid?: C;
  ground?: TileBatch;
  sprites?: SpriteBatch;
  private mx = 0;
  private my = 0;
  constructor(
    readonly target: Sheet,
    useGL = enabled(),
    arena = false,
  ) {
    target.dataset.backend = "canvas";
    if (!useGL) return;
    try {
      this.ground = createLayer(target, arena);
      if (!this.ground) throw Error("ground context");
      this.layers.push(this.ground.gl.canvas as Sheet);
      const insert = () => {
        const el = document.createElement("canvas");
        el.style.cssText =
          "position:absolute;inset:0;pointer-events:none;width:100%;height:100%";
        target.before(el);
        this.layers.push(el);
        return el;
      };
      this.mid = insert().getContext("2d")!;
      const gl = insert().getContext("webgl2", {
        antialias: false,
        alpha: true,
      });
      if (!gl || !this.mid) throw Error("sprite context");
      this.sprites = new SpriteBatch(gl);
      for (const el of this.layers) {
        el.style.visibility = "hidden";
        el.addEventListener("webglcontextlost", this.lost);
      }
      target.dataset.backend = "webgl2";
    } catch (e) {
      console.warn("Canvas fallback", e);
      this.destroy();
    }
  }
  private lost = () => this.destroy();
  begin(c: C) {
    if (this.sprites?.gl.isContextLost() || this.ground?.gl.isContextLost())
      this.destroy();
    if (!this.mid || !this.sprites) return c;
    const { width, height } = this.target;
    if (this.layers[0]?.style.visibility === "hidden")
      for (const el of this.layers) el.style.visibility = "visible";
    for (const el of this.layers)
      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
      }
    const g = this.sprites.gl;
    g.viewport(0, 0, width, height);
    g.clear(g.COLOR_BUFFER_BIT);
    this.mid.setTransform(c.getTransform());
    this.mid.clearRect(0, 0, 1280, 720);
    c.clearRect(0, 0, 1280, 720);
    return this.mid;
  }
  camera(c: C) {
    if (!this.mid) return;
    const m = c.getTransform();
    this.mx = m.e / m.a;
    this.my = m.f / m.d;
  }
  stamp(
    x: number,
    y: number,
    side: number,
    key: string,
    paint: (c: C) => void,
    sx = 1,
    sy = 1,
  ) {
    this.sprites!.stamp(x + this.mx, y + this.my, side, key, paint, sx, sy);
  }
  overlay(c: C) {
    if (!this.mid) return c;
    this.sprites!.flush();
    const top = this.target.getContext("2d")!;
    top.save();
    top.setTransform(c.getTransform());
    top.lineJoin = top.lineCap = "round";
    c.restore();
    return top;
  }
  destroy() {
    for (const el of this.layers) {
      el.removeEventListener("webglcontextlost", this.lost);
      el.remove();
    }
    this.layers = [];
    this.sprites?.destroy();
    this.ground?.destroy();
    this.sprites = undefined;
    this.ground = undefined;
    this.mid = undefined;
    this.target.dataset.backend = "canvas";
  }
}
