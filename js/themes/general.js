// The general earnings day: for every stock without a world of its own. The ordinary landscape stays, but the valley between the far and the near ridges
// is filled by still water (or fields), and on its far shore stands one thing that tells what the company does. See general/sectors.js for the kinds of company.
// As a visitor (+5 %, or the day after earnings) the same thing stands smaller and further out, without the water. After a bad report it keeps its lamps out and stands still.
// Two slots, because at most two companies are ever seen at once. Both use the same shader code and a texture with two layers.
import { gl, hex, clamp, mix, smooth } from '../gl.js';
import { SECTORS, FALLBACK } from './general/sectors.js';
import { WIND } from './general/pictures.js';
import { pixels } from './general/paint.js';
import { PW, PH, BASE } from './general/plate.js';
export const UNIT = 14;
const LV = [0.2126, 0.7152, 0.0722],
  lum = (c) => c.reduce((s, x, i) => s + x * LV[i], 0);
/* pulls a colour towards a hue without making it lighter or darker, so white text stays as readable as on any other day */
export const tinted = (c, hue, f) => {
  const a = typeof c === 'string' ? hex(c) : c,
    h = hex(hue),
    k = lum(a) / Math.max(0.02, lum(h)),
    t = h.map((x) => x * k),
    m = Math.max(...t, 1);
  return a.map((x, i) => mix(x, t[i] / m, f));
};
/* ---- the texture ---- */
let tex = null;
const want = ['', ''],
  have = ['', ''],
  STILL = typeof location === 'undefined' || /[?&]shot\b/.test(location.search);
function upload(layer, name, d) {
  if (!gl) return;
  gl.activeTexture(gl.TEXTURE0 + UNIT);
  if (!tex) {
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.RGBA8, PW, PH, 2);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  }
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, PW, PH, 1, gl.RGBA, gl.UNSIGNED_BYTE, d);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  have[layer] = name;
}
/* is the picture there? If not it is drawn in a worker, and the board runs on. The caller keeps it invisible until then */
function ready(layer, name) {
  if (have[layer] === name) return true;
  if (want[layer] === name) return false;
  want[layer] = name;
  const now = () => {
    if (want[layer] === name) upload(layer, name, pixels(name));
  };
  if (STILL) {
    now();
    return true;
  }
  try {
    const w = new Worker(new URL('./general/paint.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => {
      w.terminate();
      if (want[layer] === name) upload(layer, name, e.data);
    };
    w.onerror = () => {
      w.terminate();
      now();
    };
    w.postMessage(name);
  } catch {
    now();
  }
  return have[layer] === name;
}
/* ---- where it stands: away from the man, so the two never cover each other. It only moves while it is faded out ---- */
const place = (nx, guest, other) => {
  const L = nx < 0.3 ? [0.6, 0.86] : nx < 0.56 ? [0.76, 0.2] : nx < 0.8 ? [0.385, 0.9] : [0.52, 0.2];
  return guest
    ? (nx < 0.3 ? [0.62, 0.86] : nx < 0.56 ? [0.76, 0.13] : nx < 0.8 ? [0.4, 0.865] : [0.6, 0.36])[other]
    : L[0];
};
export const LAKE = 0.082; /* height of the far shore over the horizon, in picture heights */
const slot = (n) => {
  let x0 = null,
    v = 1,
    ph = n * 1.7,
    speed = 0;
  const V = new Float32Array(4);
  return {
    id: 'general' + n,
    general: true,
    ticker: null,
    sector: FALLBACK,
    name: '',
    trees: 1,
    /* on a calm general day he now and then lets a kite fly, about a third of the time. Otherwise he does what he always does */
    choose: (d, t, T) =>
      t !== 'night' && d > -1.1 && d < 2.2 && T % 420 > 40 && T % 420 < 175 ? ['kite', { hat: 1, kite: 1 }] : null,
    /* whose slot it is now. main.js calls this through assign() below */
    take(t, sector) {
      this.ticker = t;
      this.sector = SECTORS[sector] ? sector : FALLBACK;
    },
    tone(m) {
      const s = SECTORS[this.sector],
        [h, f] = s.tint;
      return {
        ...m,
        sky: [tinted(m.sky[0], h, f * 0.5), tinted(m.sky[1], h, f), tinted(m.sky[2], h, f * 0.9)],
        land: tinted(m.land, h, 0.15),
        far: tinted(m.far, h, f),
        mist: tinted(m.mist, h, f),
        glow: tinted(m.glow, h, f * 0.5),
        g: m.g * 1.12 + 0.06,
      };
    },
    adapt(u, { a, g, T, dt, d, t, E, pct = 0 }) {
      const s = SECTORS[this.sector],
        guest = g > a,
        nx = u.uSun[0],
        home = guest ? u.guestX?.[n] : undefined,
        side = home ?? place(nx, guest, guest ? n : 0),
        m = Math.max(a, g),
        there = ready(n, s.picture);
      if (!there) {
        x0 = side;
        v = 0;
      } else if (x0 === null || (m < 0.02 && v > 0)) {
        x0 = side;
        v = 1;
      } else if (side !== x0) {
        v = Math.max(0, v - dt / 1.6);
        if (v <= 0) x0 = side;
      } else v = Math.min(1, v + dt / 2.4);
      const bad = guest && pct < 0 ? 1 : 0,
        dark = E('genN', t === 'night' ? 1 : t === 'evening' ? 0.72 : t === 'morning' ? 0.3 : 0, dt)[0],
        lamps = mix(s.day, s.night ?? 1, dark) * (1 - 0.85 * bad) * (1 - 0.4 * u.uDown);
      speed += ((bad ? 0 : 0.1 + 0.22 * clamp(u.uDown * 1.4 + 0.25 * u.uUp + 0.1)) - speed) * (1 - Math.exp(-dt * 0.5));
      ph += speed * dt * 2.2;
      const lift = 0.018 * smooth(0.4, 1, u.uUp),
        size = (guest ? 0.45 : 0.655) * (s.size || 1),
        yb = guest ? 0.092 + lift : LAKE + lift;
      u.uGenA ??= [0, 0, 1, 1, 0, 0, 1, 1];
      u.uGenB ??= [0, 0, 0, 0, 0, 0, 0, 0];
      u.uGenC ??= [0, 0, 0, 0, 0, 0, 0, 0];
      u.uGenD ??= [0, 0, 0, 0, 0, 0, 0, 0];
      (u.uGenFar ??= [0, 0])[n] = guest && s.far ? mix(...s.far, E('genF', t === 'night' ? 1 : 0, dt)[0]) : 0;
      u.uGenA.splice(n * 4, 4, x0, yb, size / 1080, x0 > 0.5 ? -1 : 1);
      u.uGenB.splice(
        n * 4,
        4,
        mix(s.mist, 1, guest ? (s.far ? mix(0.1, 0.02, dark) : 0.1) + 0.22 * bad : 0) + 0.3 * u.uDown,
        lamps * (guest && s.far ? 1 + 0.7 * dark : 1),
        s.wind ? 1 : s.field ? -1 : 0,
        ph,
      );
      u.uGenC.splice(n * 4, 4, ...tinted(s.ground[0], '#7f8fa6', s.field ? 0.55 * dark : 0), s.ground[1]);
      u.uGenD.splice(n * 4, 4, ...hex(s.lamp), bloom(v));
      if (a > 0.004) {
        const q = u.uLake || [0, 0, 0];
        u.uLake = [Math.max(q[0], mix(0.02, yb, a)), Math.max(q[1], 0.034 * a), Math.max(q[2], s.ripple)];
      }
    },
  };
};
const bloom = (x) => x * x * (3 - 2 * x);
export const SLOTS = [slot(0), slot(1)];
/** Gives the two slots to the general stocks that are to be seen now: those already there stay, and a slot is only given away when it has faded out.
    want: tickers in order of importance · sector(t) · empty(n): is slot n out of sight */
export function assign(want, sector, empty) {
  for (let n = 0; n < 2; n++) {
    const s = SLOTS[n];
    if (s.ticker !== null && !want.includes(s.ticker) && empty(n)) s.ticker = null;
  }
  for (const t of want) {
    if (SLOTS.some((s) => s.ticker === t)) {
      const s = SLOTS.find((s) => s.ticker === t),
        n = SLOTS.indexOf(s);
      if (empty(n)) s.take(t, sector(t));
      continue;
    }
    const n = SLOTS.findIndex((s, n) => s.ticker === null && empty(n));
    if (n >= 0) SLOTS[n].take(t, sector(t));
  }
}
/* ---- the shader: one function in the coast shader, between the far and the near ridges ---- */
export const GLSL = {
  behindCall: true,
  behind: `
uniform highp sampler2DArray uGenT;uniform vec4 uGenA[2],uGenB[2],uGenC[2],uGenD[2];uniform float uGenFar[2];/* A: x, height over the horizon, size, mirrored · B: haze, lamps, turbines, their angle · C: colour of the ground · D: colour of the lamps, how much is there · uGenFar: how dark it stands as a visitor */
const vec3 WIND_[${WIND.length}]=vec3[${WIND.length}](${WIND.map((w) => `vec3(${w.map((x) => x.toFixed(2)).join()})`).join()});
/* one blade: slim, widest a little way out, pointed at the tip */
float genLeaves(vec2 p,float l){float t=p.y/l;if(t<0.||t>1.)return 0.;float w=l*(.022+.030*smoothstep(0.,.16,t)*(1.-t))*(1.-.55*t);return smoothstep(w+.8,w-.5,abs(p.x-l*.008*(1.-t)));}
vec3 generalBehind(vec3 c,vec2 uv,int i,float a,float g){vec4 A=uGenA[i],B=uGenB[i];float y=uv.y-uH-A.y;bool down=y<0.;if(down&&a<.004&&y<-.02)return c;
 float X=(uv.x-uSun.x)*1.778,gl=1.-exp(-exp(-X*X*2.2)*uGlow*1.5);vec3 haze=mix(uHor,uGlowC,gl*.62);float w=0.;
 if(down&&a>.004){float d=-y,z=1./(d+.022);
  if(B.z<-.5){/* ripe fields: strips in perspective, combed by the wind, no reflection */float ax=(uv.x-.5)*1.778*z,st=floor(z*1.05+vn(vec2(ax*.05,3.))*.8),f=h(vec2(st,floor(ax*.16+st*.37)));
   vec3 k=mix(uGenC[i].rgb,uGenC[i].rgb*vec3(.80,.92,.62),step(.62,f))*(.80+.32*f);k*=dot(haze,vec3(.36))*(.72+.36*vn(vec2(ax*1.3-uT*.06,z*3.)));k=mix(k,haze,.18+.50*exp(-d*42.)+.18*gl);k=mix(k,mix(uFar,uLand,.4),smoothstep(.02,.11,d)*.45);c=mix(c,k,uGenC[i].a*a*smoothstep(0.,.004,d));}
  else{w=gLake;
   vec3 k=uGenC[i].rgb*(dot(haze,vec3(.33))*.75+.10);c=mix(c,k,uGenC[i].a*a*smoothstep(0.,.02,d));c=mix(c,mix(uFar,uLand,.35),smoothstep(.0,.10,d)*.35*a);/* deeper towards us */
   float s2=.5+w;c+=haze*(s2-.5)*.075*a*smoothstep(0.,.02,d)*(.4+uLake.z);/* long, faint streaks of wind */
   c+=uGlowC*exp(-X*X*9.)*uGlow*.16*a*smoothstep(.35,.8,s2);}}
 vec2 p=vec2((uv.x-A.x)*1.778*A.w,down?-y*1.06:y)/A.z;if(down)p.x+=w*24.*uLake.z*min(-y*40.,1.);
 if(abs(p.x)<${PW / 2 - 2}.&&p.y<${PH - BASE - 2}.&&!(down&&(a<.004||B.z<-.5))){float vertical=down?.8+min(-y*38.,1.6):max(0.,log2(1./(A.z*1080.)));vec4 t=textureLod(uGenT,vec3((p.x+${PW / 2}.)/${PW}.,(p.y+${BASE}.)/${PH}.,float(i)),vertical);if(t.a>.004||B.z>.5){vec3 k=t.rgb/max(t.a,.004);
  float sd=smoothstep(-.16,.16,(uSun.x-uv.x))*1.;if(A.w<0.)sd=1.-sd;float v=mix(k.r,k.g,sd);
  if(B.z>.5){if(p.y>${Math.floor(Math.min(...WIND.map((w) => w[1])) * 0.46)}.)for(int j=0;j<${WIND.length};j++){vec3 W=WIND_[j];vec2 q=p-vec2(W.x,W.y+W.y*.006);float l=W.y*.52;if(dot(q,q)>l*l)continue;float f=0.,an=B.w*(1.+.13*float(j)*.3)*sqrt(230./W.y)+float(j)*1.9;for(int n=0;n<3;n++){float r=an+float(n)*2.0944;f=max(f,genLeaves(vec2(q.x*cos(r)-q.y*sin(r),q.x*sin(r)+q.y*cos(r)),l));}
    f*=W.z;v=mix(v,mix(.80,.12,uGenFar[i]),f);t.a=max(t.a,f);}}
  float n=exp(-X*X*2.6);float far=uGenFar[i];v*=1.-.62*far;vec3 sk=mix(uFar,uLand,.42+.22*far),ly=mix(uHor,mix(uGlowC,vec3(1.),.18),.35+.5*n);vec3 s=mix(sk,ly,clamp(v,0.,1.)*.92);
  s=mix(s,haze,clamp(B.x+(.10+.5*B.x)*exp(-max(p.y,0.)*.045),0.,.94));s+=uGenD[i].rgb*k.b*B.y*(1.-.35*B.x);
  c=mix(c,s,min(t.a,1.)*max(a,g)*uGenD[i].a*(down?.62*exp(y*9.):1.));}}
 /* mist along the shore ties it all together */float m=exp(-abs(y+.002)*(down?70.:95.));if(m>.012){m*=(.35+.5*vn(vec2(uv.x*3.1-uT*.010,3.+uT*.004)));c=mix(c,haze,(m-.004)*mix(.55*g*exp(-pow((uv.x-A.x)*6.,2.)),.62,a)*max(a,g));}
 /* gentle morning mist along the near shoreline at uH softens the lake edge into the foreground */
 if(a>.004&&B.z>-.5){float sh=exp(-abs(uv.y-uH)*48.)*(.45+.55*vn(vec2(uv.x*2.6+uT*.008,7.3-uT*.003)));c=mix(c,haze,sh*.36*a);}
 return c;}
`,
};
/* the kinds of company, for the demo buttons */
export const KINDS = Object.keys(SECTORS);
