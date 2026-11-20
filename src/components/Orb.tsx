import { useEffect, useRef } from "react";
import { runShader } from "./shaderCanvas";

const frag = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_energy;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s;
}
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
  float t = u_time * 0.11;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(a), sin(a));

  // imperfect, breathing silhouette
  float wob = noise(vec3(dir * 1.25, t * 1.5)) - 0.5;
  float wob2 = noise(vec3(dir * 3.0 + 4.0, t * 2.2)) - 0.5;
  float R = 0.31 + 0.04 * wob + 0.014 * wob2 + 0.012 * sin(u_time * 0.55) + 0.02 * u_energy;
  float d = r / R;

  float body = smoothstep(1.22, 0.62, d);
  float glow = exp(-max(d - 0.7, 0.0) * 2.6) * (1.0 - body) * smoothstep(0.5, 0.32, r);

  float dc = min(d, 1.0);
  float z = sqrt(max(0.0, 1.0 - dc * dc));
  vec3 n = normalize(vec3(uv / R, z + 0.001));

  // slow swirl, stronger toward the core
  float ang = t * 0.7 + 0.8 * (1.0 - dc);
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 q = rot * (uv / R) * (1.0 + 0.2 * z);

  // low-frequency domain warp: soft, blurred colour fields
  vec3 w = vec3(q * 0.85, t * 0.8);
  float f1 = fbm(w);
  float f2 = fbm(w * 1.15 + vec3(f1 * 1.4, f1 * 1.1, t * 0.6) + 5.2);

  vec3 blue = vec3(0.14, 0.34, 1.0);
  vec3 red = vec3(1.0, 0.18, 0.09);
  vec3 orange = vec3(1.0, 0.5, 0.16);
  vec3 white = vec3(0.96, 0.95, 0.93);
  vec3 gray = vec3(0.5, 0.52, 0.58);

  // dark glass with a faint smoky haze
  vec3 col = mix(vec3(0.035, 0.04, 0.07), gray * 0.32, smoothstep(0.3, 0.75, f1));

  // siri-style ribbons: translucent sine-lens shapes, each turning in its own
  // tilted plane, blended additively so overlaps bloom toward white
  vec2 p = (uv / R) * (1.0 + 0.35 * (1.0 - z)) + (vec2(f1, f2) - 0.5) * 0.18;
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    float th = t * (0.55 + fk * 0.13) * (mod(fk, 2.0) * 2.0 - 1.0) + fk * 1.2566;
    mat2 rk = mat2(cos(th), -sin(th), sin(th), cos(th));
    vec2 pk = rk * p;
    // fake 3d tilt: the ribbon plane rocks, foreshortening its height
    pk.y /= 0.7 + 0.3 * abs(sin(t * (0.9 + fk * 0.21) + fk * 2.1));
    float env = pow(max(1.0 - pk.x * pk.x * 0.92, 0.0), 0.75);
    float amp = (0.72 + 0.28 * sin(t * (1.7 + fk * 0.37) + fk * 3.3)) * (0.9 + 0.3 * u_energy);
    float h = amp * env * sin(pk.x * (1.5 + fk * 0.22) + t * (2.4 + fk * 0.5) + fk);
    float hw = max(abs(h) * 0.5, 0.06);
    float sd = abs(pk.y - h * 0.5) - hw;
    float fill = smoothstep(0.26, -0.06, sd);
    float inner = clamp(abs(pk.y) / max(abs(h), 0.02), 0.0, 1.0);
    float edge = exp(-abs(sd) * 14.0) * smoothstep(0.02, 0.12, hw);
    vec3 ck = k == 0 ? mix(red, orange, 0.45) * 0.6 : k == 1 ? mix(blue, gray, 0.35) * 0.5 : k == 2 ? orange : k == 3 ? mix(white, blue, 0.12) : mix(gray, white, 0.55);
    acc += ck * (fill * (0.18 + 0.42 * inner) + edge * 0.22);
  }
  // central bloom where ribbons meet
  acc += mix(white, orange, 0.2) * exp(-dot(p, p) * 5.0) * 0.18;
  col += acc;
  col = 1.0 - exp(-col * 1.35);

  // soft sphere shading
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float diff = 0.7 + 0.3 * max(dot(n, L), 0.0);
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 8.0);
  float rim = pow(1.0 - z, 2.0);
  col *= diff;
  vec3 rimCol = mix(mix(gray, blue, 0.3), mix(orange, white, 0.3), 0.5 + 0.5 * sin(a + t * 2.0));
  col += white * spec * 0.2 + rimCol * rim * 0.24;
  col *= 0.92 + 0.2 * u_energy;

  // dust: drifting, twinkling motes inside and around the orb
  float dust = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float sc = 34.0 + fi * 20.0;
    vec2 g = rot * uv * sc + vec2(t * (2.5 + fi * 1.5), -t * (1.6 + fi)) + fi * 13.1;
    vec2 id = floor(g);
    vec2 gv = fract(g) - 0.5;
    float h = hash2(id + fi * 7.0);
    vec2 off = vec2(hash2(id + 3.1), hash2(id + 7.7)) - 0.5;
    float s = length(gv - off * 0.7);
    float tw = 0.5 + 0.5 * sin(u_time * (0.8 + h * 1.6) + h * 40.0);
    dust += step(0.84, h) * smoothstep(0.13, 0.0, s) * tw * (1.0 - fi * 0.25);
  }
  float dustMask = smoothstep(1.7, 0.4, d);
  dust *= dustMask;

  vec3 glowCol = mix(mix(gray, blue, 0.25), mix(orange, red, 0.3), 0.5 + 0.5 * sin(a + t * 3.0)) * 0.7;
  float alpha = body * 0.95 + glow * 0.4 + dust * 0.7;
  vec3 outc = col * body + glowCol * glow * 0.4 + mix(white, orange, 0.25) * dust * 0.7;
  alpha = clamp(alpha, 0.0, 1.0);
  gl_FragColor = vec4(min(outc, vec3(alpha)), alpha);
}
`;

export function Orb({ className, energy = 0 }: { className?: string; energy?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const energyRef = useRef(energy);
  useEffect(() => {
    energyRef.current = energy;
  }, [energy]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let eased = energyRef.current;
    const stop = runShader(canvas, frag, (set) => {
      eased += (energyRef.current - eased) * 0.05;
      set("u_energy", eased);
    });
    if (!stop) canvas.classList.add("is-fallback");
    return stop ?? undefined;
  }, []);

  return <canvas ref={canvasRef} className={className ? `orb ${className}` : "orb"} aria-hidden="true" />;
}
