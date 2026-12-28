// The landscape behind the settings: sky, the height of the portfolio since the first buy, and one layer per stock downwards. The edges glide into place when the numbers change.
// A small WebGL canvas of its own, so it can sit both on its own page and on top of the board.
const W = 512,
  MAX = 24,
  hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const COLOUR = {
  uTop: '#0a2d5c',
  uMid: '#3a7aac',
  uHor: '#eadfce',
  uEmber: '#ffd2a0',
  uBehind: '#406e8e',
  uHaze: '#a9c3cd',
  uNear: '#0a2745',
  uGround: '#071d35',
};
const VS = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
const FS = `#version 300 es
precision highp float;precision highp sampler2D;out vec4 o;uniform sampler2D uE;uniform vec2 uR;uniform float uD,uT,uH,uB,uDrag;uniform int uN;uniform vec3 uTop,uMid,uHor,uEmber,uBehind,uHaze,uNear,uGround;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float ed(float u,int i){float f=clamp(u,0.,1.)*float(${W - 1});int a=int(f);return mix(texelFetch(uE,ivec2(a,i),0).r,texelFetch(uE,ivec2(min(a+1,${W - 1}),i),0).r,fract(f));}
void main(){vec2 p=vec2(gl_FragCoord.x,uR.y*uD-gl_FragCoord.y)/uD;float u=p.x/uR.x,b=max(uR.x,700.),t=p.y/uH;
 float light=exp(-pow((u-.30)*1.25,2.));/* the rim light sits low, where the land is lowest */
 vec3 c=mix(uTop,uMid,smoothstep(.10,.86,t));c=mix(c,mix(uHor,uEmber,.35),smoothstep(-1.25,.5,(p.y-uH)/uB)*(.30+.70*light));c+=uEmber*uDrag*.16*smoothstep(.2,1.,t);
 /* distant ranges in the haze */
 for(int k=0;k<2;k++){float K=float(k),x=p.x/b;float y=uH-uB*(.80-.32*K)-uB*.62*(vn(vec2(x*3.1+K*7.3,K*3.+.5))-.35)-uB*.12*(vn(vec2(x*11.+K*3.,9.+K))-.5);
  vec3 L=mix(mix(uMid,uHor,.42-.14*K),mix(uHor,uEmber,.3),smoothstep(0.,uB*.7,p.y-y)*(.35+.5*light));c=mix(c,L,smoothstep(-.8,.8,p.y-y)*(.70+.15*K));}
 /* the layers */
 float n=float(max(uN-1,1));
 for(int i=0;i<uN;i++){float top=ed(u,i),down=i<uN-1?ed(u,i+1):top+150.;if(p.y<top-1.||(i<uN-1&&p.y>down+22.))continue;
  float f=float(i)/n,fi=float(i),d=clamp((p.y-top)/max(down-top,14.),0.,1.),e=p.y-top;
  vec3 tone=mix(uBehind,uNear,pow(f,.72));tone=mix(tone,uNear,.10+.16*smoothstep(.0,.9,u)*(1.-f));
  float fogLayer=vn(vec2(p.x/b*2.6-uT*.012+fi*4.7,fi*2.3+uT*.006))*.7+vn(vec2(p.x/b*7.-uT*.020+fi*9.1,p.y/140.))*.3;fogLayer=smoothstep(.24,.82,fogLayer);
  vec3 L=mix(tone,mix(tone,uHaze,.33-.17*f),smoothstep(.15,1.,d)*(.10+.72*fogLayer));
  if(i==0){float over=smoothstep(uH*1.02,uH*.62,p.y);L=mix(L,mix(uHaze,uEmber,.25),smoothstep(0.,120.,e)*light*.34*(1.-smoothstep(uH*.80,uH*1.02,p.y))*(.35+.65*fogLayer));}/* the haze at the foot of the mountain, above the text */
  L+=uEmber*(exp(-e*.55)*(.05+.30*light)+exp(-e*.05)*.045*light)*(1.-.62*f);
  if(i==uN-1)L=mix(L,uGround,smoothstep(8.,86.,e));
  c=mix(c,L,smoothstep(-.7,.7,e));}
 c+=(h(gl_FragCoord.xy+fract(uT*7.)*61.)-.5)/110.;o=vec4(c,1);}`;
const noise = (fro) => {
  const v = Array.from({ length: 256 }, (_, i) => {
    const x = Math.sin((i + 1) * 127.1 + fro * 311.7) * 43758.5453;
    return x - Math.floor(x) - 0.5;
  });
  return (x) => {
    const i = Math.floor(x),
      f = x - i,
      s = f * f * (3 - 2 * f);
    return v[i & 255] + (v[(i + 1) & 255] - v[i & 255]) * s;
  };
};

export function landscape(cv, calm) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
  let B = 0,
    H = 0,
    D = 1,
    now = [],
    goal = [],
    hor = 1,
    zone = 1,
    U = {},
    T = 0,
    last = 0,
    drop = 0,
    dropGoal = 0,
    raf = 0,
    visible = true,
    start = 0,
    startAt = [];
  if (gl) {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, FS],
    ]) {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x));
      gl.attachShader(p, x);
    }
    gl.linkProgram(p);
    gl.useProgram(p);
    for (const n of ['uE', 'uR', 'uD', 'uT', 'uH', 'uB', 'uN', 'uDrag', ...Object.keys(COLOUR)])
      U[n] = gl.getUniformLocation(p, n);
    for (const n in COLOUR) gl.uniform3fv(U[n], hex(COLOUR[n]));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  const data = new Float32Array(W * MAX);
  function draw() {
    if (!gl || !B || !now.length) return;
    now.forEach((a, i) => data.set(a, i * W));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, W, MAX, 0, gl.RED, gl.FLOAT, data);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(U.uR, B, H);
    gl.uniform1f(U.uD, D);
    gl.uniform1f(U.uT, T);
    gl.uniform1f(U.uH, hor);
    gl.uniform1f(U.uB, zone);
    gl.uniform1f(U.uDrag, drop);
    gl.uniform1i(U.uN, now.length);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function step(t) {
    raf = requestAnimationFrame(step);
    if (!visible || document.hidden) {
      last = t;
      return;
    }
    const dt = Math.min(0.1, (t - last) / 1000);
    let rest = 0;
    for (const s of now) rest += s.speed || 0;
    if (dt < (rest > 0.2 ? 0.012 : 0.045)) return;
    last = t;
    T += dt;
    start += dt;
    drop += (dropGoal - drop) * Math.min(1, dt * 7);
    now.forEach((a, i) => {
      const m = goal[i],
        q = start < startAt[i] ? 0 : 1 - Math.exp(-dt * 3.1);
      let f = 0;
      if (q)
        for (let x = 0; x < W; x++) {
          const d = m[x] - a[x];
          a[x] += d * q;
          f += Math.abs(d);
        }
      else f = W;
      a.speed = f / W;
    });
    draw();
    L.moved?.();
  }
  const L = {
    moved: null,
    /** tops: the upper edge of each layer in pixels from the top · h: where the foot of the mountain is · history: 0-1 week by week, how high the land has been · lift: the height of the mountain in pixels · haze: the height of the light haze above the foot */
    set({ b, height, h, tops, history, lift, haze, buildOp }) {
      zone = haze;
      D = Math.min(devicePixelRatio || 1, b > 900 ? 1.5 : 2);
      const scaled = B && B !== b;
      B = b;
      H = height;
      hor = h;
      if (cv.width !== Math.round(b * D) || cv.height !== Math.round(height * D)) {
        cv.width = Math.round(b * D);
        cv.height = Math.round(height * D);
      }
      const smooth = (history || []).map((_, i, a) => {
          let s = 0,
            g = 0;
          const bl = Math.max(1, 760 / b),
            n = Math.min(Math.round(9 * bl), a.length - 1 - i);
          for (let k = -n; k <= n; k++) {
            const w = Math.exp((-k * k) / (34 * bl * bl));
            s += w * a[Math.max(0, i + k)];
            g += w;
          }
          return s / g;
        }),
        wide = Math.max(b, 560);
      goal = tops.slice(0, MAX).map((y, i) => {
        const s1 = noise(i * 3 + 1),
          s2 = noise(i * 5 + 2),
          s3 = noise(i * 7 + 3),
          a = new Float32Array(W);
        for (let x = 0; x < W; x++) {
          const u = x / (W - 1),
            px = u * wide,
            bl = s1(px / 310 + i) * 22 + s2(px / 92) * 6 + s3(px / 19) * 1.4;
          if (i) a[x] = y + bl * (i < tops.length - 1 ? 0.5 : 0.45);
          else {
            let v = 0;
            if (smooth.length) {
              const w = Math.min(1, u / 0.8) * (smooth.length - 1),
                j = Math.floor(w);
              v = smooth[j] + ((smooth[j + 1] ?? smooth[j]) - smooth[j]) * (w - j);
            }
            a[x] =
              y -
              v * lift +
              (s1(px / 330) * 18 + s2(px / 88) * 8 + s3(px / 17) * 1.8) * (smooth.length ? 0.45 + 0.35 * (1 - v) : 0.8);
          }
        }
        return a;
      });
      const bottom = H + 80,
        before = now;
      now = goal.map((m, i) => {
        if (calm) return m.slice();
        const g = before[i];
        if (!g || buildOp) return new Float32Array(W).fill(bottom).map((y, x) => y + (m[x] - m[0]) * 0.3);
        return scaled ? m.slice() : g;
      });
      startAt = goal.map((_, i) => (buildOp ? i * 0.13 : 0));
      start = 0;
      draw();
      if (!raf && !calm) raf = requestAnimationFrame(step);
      L.moved?.();
    },
    /** the edge of the land at u (0-1), right now */
    edge(u) {
      const a = now[0];
      return a ? a[Math.round(u * (W - 1))] : 0;
    },
    drop(v) {
      dropGoal = v ? 1 : 0;
      if (calm) {
        drop = dropGoal;
        draw();
      }
    },
    visible(v) {
      visible = v;
    },
    draw,
    done() {
      now = goal.map((m) => m.slice());
      startAt = startAt.map(() => 0);
      draw();
      L.moved?.();
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  return L;
}
