const vert = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export type SetUniform = (name: string, value: number) => void;

/**
 * Runs a full-screen fragment shader on a canvas. `u_res` and `u_time` are
 * always provided; `onFrame` sets any extra float uniforms each frame.
 * Returns a cleanup function, or null when WebGL is unavailable.
 */
export function runShader(
  canvas: HTMLCanvasElement,
  frag: string,
  onFrame?: (set: SetUniform, now: number) => void,
): (() => void) | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(0, 0, 0, 0);

  const locs = new Map<string, WebGLUniformLocation | null>();
  const set: SetUniform = (name, value) => {
    if (!locs.has(name)) locs.set(name, gl.getUniformLocation(prog, name));
    const l = locs.get(name);
    if (l) gl.uniform1f(l, value);
  };
  const uRes = gl.getUniformLocation(prog, "u_res");

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seed = 20 + Math.random() * 60;
  const start = performance.now();
  let frame = 0;
  let visible = true;
  const draw = (now: number) => {
    if (!visible) return;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    set("u_time", seed + (now - start) / 1000);
    onFrame?.(set, now);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!reduce) frame = requestAnimationFrame(draw);
  };
  const io = new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was && !reduce) frame = requestAnimationFrame(draw);
  });
  io.observe(canvas);
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    ro.disconnect();
    io.disconnect();
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.deleteBuffer(buf);
  };
}
