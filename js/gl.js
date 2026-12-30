// Small shared helpers: numbers, noise and WebGL2.
import { clamp, mix, smooth, hex, rng } from './math.js';
import { recoverGl } from './screen.js';
export { clamp, mix, smooth, hex, rng };
export const canvas = globalThis.document?.getElementById('gl') || null;
export const gl =
  canvas?.getContext('webgl2', {
    antialias: false,
    depth: false,
    stencil: false,
    alpha: false,
    powerPreference: 'high-performance',
  }) || null;
if (canvas && !gl) {
  console.error('WebGL2 context unavailable; scheduling restart');
  recoverGl();
}
export const viewSize = () => [
  typeof gl?.drawingBufferWidth === 'number' && gl.drawingBufferWidth > 0
    ? gl.drawingBufferWidth
    : typeof canvas?.width === 'number' && canvas.width > 0
      ? canvas.width
      : 1920,
  typeof gl?.drawingBufferHeight === 'number' && gl.drawingBufferHeight > 0
    ? gl.drawingBufferHeight
    : typeof canvas?.height === 'number' && canvas.height > 0
      ? canvas.height
      : 1080,
];
export const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2D;\n';
export const QUAD = HEAD + 'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
const HASH = 'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n';
/* the noise is ready-made in a texture of 289×289 cells, and each cell has its four corners with it: one lookup instead of four times h().
   It repeats every 289, so the noise is also precise when the screen has been running for weeks. h4 is for those who want to mix the corners themselves */
export const NOISE =
  HASH +
  `uniform sampler2D uN;
vec4 h4(vec2 i){return texture(uN,(i+.5)/289.);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;vec4 k=h4(i);f=f*f*(3.-2.*f);k.xy=mix(k.xz,k.yw,f.x);return mix(k.x,k.y,f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}\n`;
export const DITHER = '(h(gl_FragCoord.xy+fract(uT)*61.)-.5)/120.';
const SET = () => ({
  [gl.FLOAT]: '1fv',
  [gl.FLOAT_VEC2]: '2fv',
  [gl.FLOAT_VEC3]: '3fv',
  [gl.FLOAT_VEC4]: '4fv',
  [gl.SAMPLER_2D]: '1i',
  [gl.SAMPLER_3D]: '1i',
  [gl.SAMPLER_2D_ARRAY]: '1i',
  [gl.INT]: '1iv',
});
const compile = (v, f) => {
  const p = gl.createProgram();
  for (const [t, s] of [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f],
  ]) {
    const o = gl.createShader(t);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    gl.attachShader(p, o);
    gl.deleteShader(o); /* it lives as long as the program does */
  }
  gl.linkProgram(p);
  return p;
};
/* asks for the result, and that waits until the graphics driver is finished */
const usable = (p) => {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    for (const o of gl.getAttachedShaders(p) || []) console.error(gl.getShaderInfoLog(o));
    console.error(gl.getProgramInfoLog(p));
  }
  const u = {},
    S = SET();
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const a = gl.getActiveUniform(p, i),
      l = gl.getUniformLocation(p, a.name),
      k = S[a.type];
    u[a.name.replace('[0]', '')] = (x) =>
      gl['uniform' + k](l, (k === '1fv' || k === '1iv') && x.length === undefined ? [x] : x);
  }
  gl.useProgram(p);
  u.uN?.(4);
  const names = Object.keys(u),
    use = (o) => {
      gl.useProgram(p);
      for (const k of names) if (o[k] !== undefined) u[k](o[k]);
    };
  use.drop = () => gl.deleteProgram(p);
  return use;
};
const idle = () => {};
idle.drop = () => {};
export const prog = (v, f) => (gl ? usable(compile(v, f)) : idle);
/** A program that is compiled in the background while the picture goes on. ready(): is it finished? take(): then it can be used, as from prog().
    A browser that cannot say when it is finished is waited for, as before */
export function progSoon(v, f) {
  if (!gl) return { ready: () => true, take: () => idle, drop: idle };
  const p = compile(v, f),
    x = gl.getExtension('KHR_parallel_shader_compile');
  return {
    ready: () => !x || !!gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR),
    take: () => usable(p),
    drop: () => gl.deleteProgram(p),
  };
}
export const quad = () => gl?.drawArrays(gl.TRIANGLES, 0, 3);
export function dataTex(unit, w, h) {
  if (!gl) return () => {};
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  let allocW = 0,
    allocH = 0;
  return (a, nw = w, nh = h) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (allocW !== nw || allocH !== nh) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, nw, nh, 0, gl.RED, gl.FLOAT, a);
      allocW = nw;
      allocH = nh;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nw, nh, gl.RED, gl.FLOAT, a);
    }
  };
}
/* opts: boolean (light=true -> RGBA8 + NEAREST, light=false -> RGBA16F + LINEAR) or { float = true, filter = gl.LINEAR } */
export function target(unit, w, h, opts = false) {
  if (!gl) return { f: null, t: null, w, h, unit };
  const light = typeof opts === 'boolean' ? opts : false,
    wantFloat = typeof opts === 'boolean' ? !opts : opts.float !== false,
    filter = typeof opts === 'boolean' ? (light ? gl.NEAREST : gl.LINEAR) : (opts.filter ?? gl.LINEAR),
    canHalf =
      wantFloat && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')),
    f = gl.createFramebuffer();
  const attach = (fmt) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    for (const [a, b] of [
      [gl.TEXTURE_MIN_FILTER, filter],
      [gl.TEXTURE_MAG_FILTER, filter],
      [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return t;
  };
  let t = attach(canHalf ? gl.RGBA16F : gl.RGBA8);
  let status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (typeof status === 'number' && status !== gl.FRAMEBUFFER_COMPLETE && canHalf) {
    gl.deleteTexture(t);
    t = attach(gl.RGBA8);
    status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  }
  if (typeof status === 'number' && status !== gl.FRAMEBUFFER_COMPLETE)
    console.error('Incomplete framebuffer on unit', unit, status);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { f, t, w, h, unit };
}
let NOISE_TEXTURE;
if (gl) {
  const t = target(4, 289, 289, true);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
  gl.viewport(0, 0, 289, 289);
  prog(
    QUAD,
    HEAD +
      HASH +
      'out vec4 o;void main(){vec2 i=floor(gl_FragCoord.xy),j=mod(i+1.,289.);o=vec4(h(i),h(vec2(j.x,i.y)),h(vec2(i.x,j.y)),h(j));}',
  )({});
  quad();
  const px = new Uint8Array(289 * 289 * 4);
  gl.readPixels(0, 0, 289, 289, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  NOISE_TEXTURE = px;
} else {
  NOISE_TEXTURE = new Uint8Array(289 * 289 * 4);
}
/* exactly the same noise as vn() in the shaders, so things on the screen can stand on the land */
export const vn = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    m = (n) => ((n % 289) + 289) % 289,
    k = (m(j) * 289 + m(i)) * 4,
    s = (u) => u * u * (3 - 2 * u),
    a = s(x - i),
    b = s(y - j),
    S = NOISE_TEXTURE;
  return ((S[k] + (S[k + 1] - S[k]) * a) * (1 - b) + (S[k + 2] + (S[k + 3] - S[k + 2]) * a) * b) / 255;
};
export const buf = (a, loc, size, div = 0, stride = 0, off = 0, b) => {
  if (!gl) return null;
  if (!b) {
    b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
  } else gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
  gl.vertexAttribDivisor(loc, div);
  return b;
};
