// A separate WebGL2 ground layer. Keep all time-dependent painter operations
// (including foreground occlusion) on the original transparent 2D surface.
export class TileBatch {
  private program: WebGLProgram;
  private vertices: number[] = [];
  private slots = new Map<HTMLCanvasElement, number>();
  private next = 0;
  private active = new Set<HTMLCanvasElement>();
  uploads = 0;
  constructor(
    readonly gl: WebGL2RenderingContext,
    edge: number,
    private height = edge,
    private capacity = 32,
  ) {
    const compile = (stage: number, code: string) => {
      const shader = gl.createShader(stage)!;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader) ?? "shader");
      return shader;
    };
    const p = (this.program = gl.createProgram()!);
    gl.attachShader(
      p,
      compile(
        gl.VERTEX_SHADER,
        `#version 300 es
 layout(location=0) in vec2 pos;
 layout(location=1) in vec3 tex;
 out vec3 uv;
 void main(){gl_Position=vec4(pos.x/640.-1.,1.-pos.y/360.,0.,1.);uv=tex;}`,
      ),
    );
    gl.attachShader(
      p,
      compile(
        gl.FRAGMENT_SHADER,
        `#version 300 es
 precision highp float;
 precision highp sampler2DArray;
 uniform sampler2DArray atlas;
 in vec3 uv;out vec4 color;
 void main(){color=texture(atlas,uv);}`,
      ),
    );
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error("tile link");
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
    const target = gl.TEXTURE_2D_ARRAY;
    gl.bindTexture(target, gl.createTexture());
    gl.texStorage3D(target, 1, gl.RGBA8, edge, height, capacity);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    if (gl.getError() !== gl.NO_ERROR) throw Error("tile allocation");
  }
  add(image: HTMLCanvasElement, x: number, y: number) {
    const g = this.gl,
      w = image.width;
    let z = this.slots.get(image);
    if (z === undefined) {
      if (this.slots.size >= this.capacity) {
        const old = [...this.slots.keys()].find((k) => !this.active.has(k))!;
        z = this.slots.get(old)!;
        this.slots.delete(old);
      } else z = this.next++;
      g.texSubImage3D(
        g.TEXTURE_2D_ARRAY,
        0,
        0,
        0,
        z,
        w,
        image.height,
        1,
        g.RGBA,
        g.UNSIGNED_BYTE,
        image,
      );
      this.uploads++;
      this.slots.set(image, z);
    }
    this.active.add(image);
    for (const k of [0, 1, 2, 1, 3, 2]) {
      const u = k % 2,
        v = k >> 1;
      this.vertices.push(x + w * u, y + image.height * v, u, v, z);
    }
  }
  destroy() {
    const g = this.gl;
    this.slots.clear();
    for (const s of g.getAttachedShaders(this.program) ?? []) g.deleteShader(s);
    g.useProgram(null);
    g.deleteProgram(this.program);
    g.deleteBuffer(g.getParameter(g.ARRAY_BUFFER_BINDING));
    g.deleteTexture(g.getParameter(g.TEXTURE_BINDING_2D_ARRAY));
  }
  flush() {
    const g = this.gl;
    g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight);
    g.useProgram(this.program);
    g.bufferData(
      g.ARRAY_BUFFER,
      new Float32Array(this.vertices),
      g.STREAM_DRAW,
    );
    g.drawArrays(g.TRIANGLES, 0, this.vertices.length / 5);
    this.vertices = [];
    this.active.clear();
  }
}
export function createLayer(canvas: HTMLCanvasElement, arena = false) {
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  layer.style.position = "absolute";
  layer.style.inset = "0";
  layer.style.pointerEvents = "none";
  const gl = layer.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return;
  try {
    const batch = arena
      ? new TileBatch(gl, 3200, 2000, 1)
      : new TileBatch(gl, 388);
    canvas.before(layer);
    canvas.style.position = "relative";
    return batch;
  } catch {
    layer.remove();
    return;
  }
}
