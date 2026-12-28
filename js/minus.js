// Down days: from grey weather to rain and thunder.
// stops: where the colours are heading at a given result in percent. Between the stops everything glides evenly. Keys that are missing are inherited from the previous stop.
import { PALETTES, TIMES } from './palettes.js';
import { tOf } from './data.js';
const clamp = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return x - Math.floor(x);
};
// the storm's own colours per time: the darkness of the cloud, the side of the cloud towards the light, the stripe on the horizon, the lightning
const WEATHER = {
  night: ['#04070f', '#38526e', '#86a6bf', '#b9cdf5'],
  morning: ['#121829', '#8b7d90', '#fad0b2', '#d8dcff'],
  day: ['#0d1520', '#8595a6', '#eae9e0', '#dfe8ff'],
  evening: ['#080b16', '#86545a', '#ff965c', '#d9cdf6'],
};
/* ---- lightning: one every 18.5 seconds, offset by up to 3.2 s to either side, that is 12-25 s apart. Everything follows from T ---- */
const lightningTime = (k) => 18.5 * k + 9 + (hash(k) - 0.5) * 6.4,
  BRANCH = (k) => hash(k + 0.5) < 0.34;
/* if the storm rolls in while the screen is running, it must be felt at once: a fork after 3.5 s, a flash in the cloud 5 s later, and then the calm rhythm from there */
let ready = false,
  start = -1,
  nr = 0;
const plan = (j) => (j < 2 ? [3.5, 8.5][j] : 8.5 + 18.5 * (j - 1) + (hash(nr * 131 + j) - 0.5) * 6.4);
const lightning = (T) => {
  const v = start >= 0,
    t = v ? T - start : T,
    m = Math.max(0, Math.round(v ? (t - 8.5) / 18.5 + 1 : (t - 10) / 18.5));
  for (const j of [m + 1, m, m - 1]) {
    if (j < 0) continue;
    const x = t - (v ? plan(j) : lightningTime(j)),
      k = v ? nr * 131 + j : j;
    if (x >= 0 && x < 4) return { k, x, g: v && j < 2 ? j === 0 : BRANCH(k) };
  }
  return null;
};
/* the fork: a soft onset, a weaker return stroke and about a second of afterglow. The glow in the cloud: one onset that dies out slowly */
const lightOf = (x) =>
    0.6 * clamp(0, 0.1, x) * Math.exp(-x * 5) + 0.85 * clamp(0.2, 0.38, x) * Math.exp(-Math.max(0, x - 0.34) * 2.5),
  shine = (x) => clamp(0, 0.13, x) * Math.exp(-Math.max(0, x - 0.13) * 2.4);
const SEG = 56,
  FLASH_SPOTS = new Float32Array(12);
let branchK = '',
  branch = new Float32Array(SEG * 4);
/* the fork: a trunk of 32 pieces and three side branches of eight, broken by midpoint displacement */
function build(k, x) {
  const id = k + '/' + x;
  if (id === branchK) return;
  branchK = id;
  let s = k * 17 + 3;
  const r = () => hash(s++ * 0.731) - 0.5;
  const bend = (a, b, n, u) => {
    let p = [a, b];
    for (; p.length <= n; u *= 0.86) {
      const q = [p[0]];
      for (let i = 1; i < p.length; i++) {
        const A = p[i - 1],
          B = p[i],
          dx = B[0] - A[0],
          dy = B[1] - A[1],
          d = r() * u;
        q.push([(A[0] + B[0]) / 2 - dy * d, (A[1] + B[1]) / 2 + dx * d], B);
      }
      p = q;
    }
    return p;
  };
  const X = x * 1.778,
    S = bend([X - 0.02, 0.71], [X + 0.02 + r() * 0.06, 0.46], 32, 0.42);
  let o = 0;
  const put = (p) => {
    for (let i = 1; i < p.length; i++) {
      branch.set([...p[i - 1], ...p[i]], o);
      o += 4;
    }
  };
  put(S);
  let side = r() > 0 ? 1 : -1;
  for (const i of [10, 15, 20]) {
    const a = S[i],
      L = 0.045 + 0.05 * (r() + 0.5);
    put(bend(a, [a[0] + side * L * (0.75 + r() * 0.5), a[1] - L * 0.8], 8, 0.42));
    side = -side;
  }
}
export const minus = {
  stops: {
    night: [
      [
        0.7,
        {
          sky: ['#070d18', '#10212f', '#2c4757'],
          glow: '#a9c0cc',
          g: 0.32,
          spark: 0.55,
          star: 0.35,
          land: '#050a13',
          far: '#183040',
        },
      ],
      [
        2,
        {
          sky: ['#060a12', '#0f1a26', '#28404f'],
          glow: '#8fb0b8',
          g: 0.2,
          spark: 0.34,
          star: 0,
          lit: '#22394c',
          dark: '#070f1a',
          far: '#152836',
        },
      ],
      [3.5, { sky: ['#03060c', '#0b131d', '#223746'], g: 0.1, spark: 0.18, star: 0, land: '#03070e', far: '#0e1c28' }],
      [5, { sky: ['#02040a', '#0a121c', '#21384a'], g: 0.05, spark: 0.1, land: '#02050b', far: '#0a1722' }],
      [6.5, { sky: ['#010307', '#070d14', '#172a38'], spark: 0.06, land: '#010409', far: '#070f18' }],
    ],
    morning: [
      [
        0.7,
        {
          sky: ['#24395a', '#736d7d', '#dccabb'],
          glow: '#eed2b8',
          g: 0.38,
          spark: 0.52,
          star: 0,
          lit: '#c4aba9',
          dark: '#5a5a70',
          land: '#15223a',
          far: '#636b86',
        },
      ],
      [
        2,
        {
          sky: ['#1b283c', '#4f5666', '#a99d9e'],
          glow: '#e6d0bd',
          g: 0.24,
          spark: 0.34,
          lit: '#9a8f98',
          dark: '#3b4458',
          land: '#111b2e',
          far: '#525a70',
        },
      ],
      [3.5, { sky: ['#111a29', '#3a4252', '#968a8f'], g: 0.12, spark: 0.18, land: '#0c1424', far: '#363f54' }],
      [5, { sky: ['#0b111c', '#262c3a', '#6c636e'], g: 0.06, spark: 0.1, land: '#090f1b', far: '#1f2636' }],
      [6.5, { sky: ['#070b14', '#191e2a', '#4a434f'], spark: 0.06, land: '#060a14', far: '#141a27' }],
    ],
    day: [
      [
        0.7,
        {
          sky: ['#22405a', '#5e7688', '#d3d8d5'],
          glow: '#ecebdc',
          g: 0.24,
          spark: 0.5,
          lit: '#c9d3d8',
          dark: '#7f929f',
          land: '#0e2539',
          far: '#53728a',
        },
      ],
      [
        2,
        {
          sky: ['#182a3b', '#475a69', '#a0adb6'],
          glow: '#e6e6da',
          g: 0.16,
          spark: 0.32,
          lit: '#8f9ca8',
          dark: '#3f5061',
          land: '#0b1b2b',
          far: '#465a6b',
        },
      ],
      [3.5, { sky: ['#101c28', '#33414f', '#8d99a4'], g: 0.09, spark: 0.18, land: '#09141f', far: '#2f3f4e' }],
      [5, { sky: ['#0a121b', '#212b37', '#56687c'], g: 0.05, spark: 0.1, land: '#070f18', far: '#182636' }],
      [6.5, { sky: ['#060b12', '#151d27', '#3b4c5e'], spark: 0.06, land: '#040a12', far: '#0e1824' }],
    ],
    evening: [
      [
        0.7,
        {
          sky: ['#0c1a2e', '#36455c', '#857074'],
          glow: '#cf8a74',
          g: 0.46,
          spark: 0.58,
          lit: '#947378',
          dark: '#1e2c48',
          star: 0.06,
          land: '#091223',
          far: '#334560',
        },
      ],
      [
        2,
        {
          sky: ['#0a1220', '#283346', '#7b5c5e'],
          glow: '#de8058',
          g: 0.42,
          spark: 0.42,
          lit: '#5e5260',
          dark: '#18233a',
          star: 0,
          land: '#080f1c',
          far: '#2a364a',
        },
      ],
      [3.5, { sky: ['#060b14', '#1a2030', '#544450'], g: 0.2, spark: 0.22, star: 0, land: '#060b15', far: '#1c2536' }],
      [5, { sky: ['#04070d', '#121724', '#33303f'], g: 0.1, spark: 0.12, land: '#050912', far: '#101622' }],
      [6.5, { sky: ['#020409', '#0b0f19', '#231f2d'], spark: 0.07, land: '#03060d', far: '#0a0e18' }],
    ],
  },
  chop: 2.1, // the restlessness of the water at full strength, 1 = as on a calm day
  uniforms(T, dt, level, ctx) {
    const [d, l, s, f] = WEATHER[ctx.st.time],
      E = ctx.E,
      F = [0.6, 0.68, 0, 0];
    let B = 0;
    FLASH_SPOTS.fill(0);
    if (dt < 0.5) {
      /* only when it is running. A still image always follows T */ if (level < 0.7) ready = true;
      else if (level > 0.85 && ready && !lightning(T)) {
        ready = false;
        start = T;
        nr++;
      }
    }
    const y = level > 0.55 ? lightning(T) : null;
    if (y) {
      const st = Math.max(0.42 * clamp(0.55, 0.64, level), clamp(0.7, 0.9, level)),
        /* from -2.8% heat lightning is seen far off, from -3.5% it is thunder */ k = y.k,
        g = y.g && level > 0.76,
        sun = Math.min(0.955, tOf(TIMES[ctx.st.time][1])),
        night = ctx.st.time === 'night' ? 1.25 : 1;
      F[0] = g ? 0.42 + 0.42 * hash(k + 0.2) : 0.4 + 0.38 * hash(k + 0.9);
      if (g) {
        /* never in the middle of the bright part, so it can be seen, and never behind the numbers */ if (
          Math.abs(F[0] - sun) < 0.24
        )
          F[0] = sun < 0.5 ? sun + 0.26 + 0.1 * hash(k + 0.4) : Math.max(0.35, sun - 0.24 - 0.06 * hash(k + 0.4));
        build(k, F[0]);
        B =
          st *
          1.2 *
          lightOf(y.x) *
          Math.exp(-3 * Math.max(0, y.x - 0.38)); /* the fork goes out before the afterglow of the cloud */
      }
      /* the glow runs through the cloud in three slanting strokes, one after the other */
      const correct = F[0] > 0.6 ? -1 : 1,
        ti = [0, 0.17 + 0.1 * hash(k + 0.3), 0.42 + 0.16 * hash(k + 0.6)];
      for (let i = 0; i < 3; i++) {
        const u = st * night * [0.8, 1, 0.7][i] * (g && !i ? lightOf(y.x) * 1.2 : shine(y.x - ti[i]));
        FLASH_SPOTS.set(
          [
            F[0] + correct * [0, 0.13, 0.27][i] * (0.8 + 0.5 * hash(k + i * 0.17 + 0.1)),
            [0.62, 0.64, 0.685][i] + 0.03 * hash(k + i * 0.21),
            (hash(k + i * 0.37 + 0.05) - 0.5) * 0.5,
            u,
          ],
          i * 4,
        );
        F[2] = Math.max(F[2], u);
      }
    }
    return {
      uStormDark: E('mD', d, dt),
      uStormLight: E('mL', l, dt),
      uStormStripe: E('mS', s, dt),
      uFlashColour: E('mF', f, dt),
      uRainTime: T % 2910,
      uFlash: F,
      uFlashSpots: FLASH_SPOTS,
      uBoltLight: B,
      uBolt: branch,
    };
  },
  sky: `uniform vec3 uStormDark,uStormLight,uStormStripe,uFlashColour;uniform vec4 uFlash,uFlashSpots[3];
float mV(vec2 p){return vn(p);}
vec3 minusSky(vec3 c,vec2 uv,float y,inout float on){float k=uDown,e=uv.y-uH;if(e<-.03)return c;/* below the horizon the sky is never seen */
float u=max(0.,(k-.08)/.92),st=u*(1.6-.6*u);/* how much storm */
float sx=uv.x-uSun.x,na=exp(-sx*sx*11.);
/* the stripe: the only light that is left lies low and gathers around right now */
float br=mix(.5,.10,k)+mix(.5,.90,k)*exp(-sx*sx*3.4);
c=mix(c,mix(uHor,uStormStripe,br*mix(1.,.25+.75*smoothstep(.0,.17,e),k)),min(1.,st*1.45)*smoothstep(mix(.33,.50,st),.15,e));
vec3 md=mix(mix(uTop,uMid,.5),uStormDark,st),ml=mix(mix(uMid,uLit,.4),uStormLight,st),haze=mix(mix(uHor,uMid,.55),mix(uStormLight,uStormDark,.42),st);float m=0.,lx=exp(-sx*sx*3.2);
/* the cloud banks, from back to front. Each bank is darkest at its lower edge and rises into haze before the next begins: the ranges upside down */
for(int i=0;i<6;i++){float f=float(i)/5.;vec4 b=bk(uv.x,i);float h=uv.y-b.x,a=smoothstep(-b.z,b.z,h)*b.w;if(a<=.001)continue;
 float gap=mix(.050,.17,f),inside=smoothstep(-b.z*3.,b.z*3.,uv.y-b.y),light=br*lx*mix(1.,.10,sqrt(f));
 vec3 edge=mix(haze,md*mix(1.,.62,f*st),mix(.50,1.,sqrt(f))),air=mix(haze,md,mix(.0,.50,f));
 vec3 q=mix(edge,air,smoothstep(-.02,gap,h)*mix(.85,.95,st));
 q=mix(mix(q,edge,.60*mix(.4,1.,st)),q,inside);/* the front fold is in shadow, the next row of bulges behind it is lighter */
 q=mix(q,uStormStripe,light*(exp(-max(h,0.)*80.)*.50+exp(-max(h,0.)*16.)*.22)*mix(.5,1.,st));/* the light of the horizon catches the lowest undersides */
 if(uFlash.z>.002){float l=0.;for(int k=0;k<3;k++){vec2 p=vec2((uv.x-uFlashSpots[k].x)*1.778,uv.y-uFlashSpots[k].y);p.y-=p.x*uFlashSpots[k].z;l+=uFlashSpots[k].w*exp(-p.x*p.x*5.-p.y*p.y*60.);}
  q+=uFlashColour*(1.-exp(-l*1.3))*mix(.70,.10,f)*(.35+.65*smoothstep(0.,gap,h));}/* the lightning is behind the near banks, so they become silhouettes */
 c=mix(c,q,a);m=max(m,a);}
if(uFlash.z>.002){float dx=(uv.x-uFlash.x)*1.778;c+=uFlashColour*uFlash.z*.16*exp(-dx*dx*7.)*(1.-c)*(1.-m);}
/* veils of rain below the clouds, densest away from the light */
float rx=uv.x+e*.20+(mV(vec2(uv.x*3.1+4.,e*5.-uT*.02))-.5)*.10,rv=mV(vec2(rx*5.2-uT*.012,9.+uT*.004)),rg=smoothstep(.25,.95,rv+.10*(1.-exp(-sx*sx*12.)))*smoothstep(.2,.72,k)*(1.-.6*exp(-sx*sx*8.));
rg*=1.-.9*m;rg*=.60+.34*mV(vec2(rx*13.,e*2.4+uT*.05))+.24*mV(vec2(rx*31.+3.,e*5.+uT*.07));
c=mix(c,min(c*.80,mix(md*1.5,mix(uHor,uStormStripe,br*.35),.30)),rg*.50*smoothstep(-.02,.10,e));/* always darker than the air behind, so they do not look like sunbeams */
/* behind text the sky must never get lighter than white lettering can carry: everything above 0.47 is softly pressed down. In a storm the middle without text is free, so the lightning can shine */
float zo=smoothstep(mix(.555,.63,st),mix(.70,.68,st),uv.y)*smoothstep(.0,.1,k)
 *(1.-.85*st*smoothstep(.49,.60,uv.x)*smoothstep(.80,.70,uv.x)*smoothstep(.82,.76,uv.y)),lu=dot(c,vec3(.2126,.7152,.0722))/.47,f=mix(1.,inversesqrt(sqrt(1.+lu*lu*lu*lu)),zo);
c=mix(c*f,uMid*lu*f*.47/dot(uMid,vec3(.2126,.7152,.0722)),min(1.,(1.-f)*1.8)*(1.-st));
on=mix(max(on,m),mix(rg,m,smoothstep(.17,.21,e)),smoothstep(.1,.35,k));
on=max(on,smoothstep(.06,.20,k)*smoothstep(.17,.21,e));/* above the ranges: the cloud cover puts out the stars */
return c;}\n`,
  coast: `uniform vec3 uStormStripe,uStormLight,uFlashColour;uniform vec4 uFlash,uBolt[${SEG}];uniform float uRainTime,uBoltLight;float mA=0.,mK=0.;vec3 mC=vec3(0.);/* the alpha of the cloud, the coverage of the ranges and the colour of the sky, saved from minusRidge */
vec3 minusRidge(vec3 c,vec2 uv,float d,float f){if(f<.5){vec4 s=texture(uSky,uv);mC=s.rgb;mA=s.a;mK=0.;}else mK=max(mK,smoothstep(-.0008,.0008,d));
c=mix(c,uFar,(.22+.10*f)*smoothstep(.3,1.,uDown)*smoothstep(.12,.0,d));
c=mix(c,mC,mA*smoothstep(.2,.6,uDown)*max(.80-.20*f,0.));/* the veil of rain lies in front of the rearmost ranges */
return c;}
vec3 minusLand(vec3 c,vec2 uv,float dp){return c;}
/* like vn, but repeats after 289 cells, so it also holds up when the screen has been running for weeks */
float mV(vec2 p){vec2 i=floor(p),f=fract(p),j=mod(i+1.,289.);i=mod(i,289.);f=f*f*(3.-2.*f);return mix(mix(h(i),h(vec2(j.x,i.y)),f.x),mix(h(vec2(i.x,j.y)),h(j),f.x),f.y);}
/* a layer of rain: n columns, m pieces in height, v speed in whole thirtieths, so the pattern adds up when uRainTime starts over after 2910 s */
float mR(vec2 p,float n,float m,float v,float s){float X=p.x*n,i=floor(X),r=h(vec2(i+s*31.,s)),Y=p.y*m*(.9+.2*r)+uRainTime*floor(v*(.92+.16*r)*30.+.5)/30.+r*37.,q=h(vec2(i+s*13.,mod(floor(Y),97.)));if(q<.5)return 0.;
 float f=fract(Y),w=n/1080.;return smoothstep(w*1.1,w*.1,abs(fract(X)-.2-.6*fract(q*57.3)))*smoothstep(.04,.45,f)*smoothstep(.80,.60,f)*(q-.35);}
vec3 minusAir(vec3 c,vec2 uv,float yc){float H=uH;
if(uBoltLight>.002){float X=(uv.x-uFlash.x)*1.778;
 if(uv.y>H&&uv.y<.72&&abs(X)<.26){vec2 p=vec2(uv.x*1.778,uv.y);float b=0.,g=9.;for(int i=0;i<${SEG};i++){vec4 s=uBolt[i];vec2 a=p-s.xy,e=s.zw-s.xy;float d=length(a-e*clamp(dot(a,e)/dot(e,e),0.,1.)),w=i<32?1.-.012*float(i):.42-.045*float((i-32)&7);b=max(b,w*smoothstep(.0007*w+.0006,.0001,d));g=min(g,d/w);}
  /* the top 60 pixels disappear up into the cloud, behind the ranges it is gone */
  float behind=smoothstep(.20,.62,dot(c,vec3(.2126,.7152,.0722)));/* on a light background it stands as a clean, thin line without a halo */
  c+=(mix(uFlashColour,vec3(1.),.6)*b*1.25+uFlashColour*(exp(-g*160.)*.22+exp(-g*30.)*.10)*(1.-.92*behind))*min(uBoltLight,1.)*(1.-mK)*(1.-.45*mA*smoothstep(.55,.60,uv.y))*smoothstep(.695,.635,uv.y);}
 /* reflection in the water: a wide, broken column just below */
 if(uv.y<H&&uv.y>yc){float d=H-uv.y,z=1./(d+.045),w=mV(vec2(uv.x*z*3.4+uT*.13,z*10.+uT*.42))*.6+mV(vec2(uv.x*z*9.-uT*.2,z*21.+uT*.6))*.4,q=X+(w-.5)*.09;
  c+=uFlashColour*uBoltLight*smoothstep(.42,.86,w)*exp(-q*q*(90.+z*24.))*smoothstep(.0,.03,d)*smoothstep(.30,.08,d)*.55;}}
if(uDown>.27&&uSpecial.w<.99){float a=smoothstep(.34,1.,uDown);a=max(a,smoothstep(.28,.37,uDown)*.55)*(1.-uSpecial.w);/* drizzle from -1.5% */vec2 p=vec2(uv.x*1.778+uv.y*.13,uv.y);
 float r=mR(p,34.,5.,4.2,1.)*.9+mR(p,62.,9.,5.4,2.)*.75+mR(p,110.,16.,6.6,3.)*.6;
 r*=.55+.45*smoothstep(.95,.6,uv.y);c+=((uStormStripe*.6+uStormLight*.4)*.15+(uStormStripe*.75-c*.55)*.30*smoothstep(.85,.45,uDown))*r*a*(.35+1.1*mV(vec2(p.x*1.7+uT*.13,uv.y*1.3+uT*.21)));}
return c;}\n`,
};
/* already at -0.3% most of the way to grey weather has been covered, so a small down day never looks like a small up day */
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  mod = (a, b, f) =>
    Array.isArray(a)
      ? a.map((x, i) => mod(x, b[i], f))
      : typeof a === 'number'
        ? a + (b - a) * f
        : '#' +
          hx(a)
            .map((x, i) =>
              Math.round(x + (hx(b)[i] - x) * f)
                .toString(16)
                .padStart(2, '0'),
            )
            .join('');
for (const t in minus.stops) {
  const o = minus.stops[t][0][1],
    n = {};
  for (const k in o) n[k] = mod(PALETTES[t][k], o[k], 0.78);
  minus.stops[t].unshift([0.3, n]);
}
