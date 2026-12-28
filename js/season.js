// The course of the year. The date gives four weights that add up to 1: winter, spring, summer, autumn. They blend into each other over several weeks.
import { smooth } from './gl.js';
export const SEASON = ['winter', 'spring', 'summer', 'autumn'];
/* the middle of each season as a day of the year, and how far along the way to the next one the change happens: 1 December is almost full winter, and spring is green from mid-April */
const MIDDLE = [20, 121, 201, 288, 385],
  SHIFT = [
    [0.35, 0.85],
    [0.2, 0.75],
    [0.35, 0.8],
    [0.2, 0.55],
  ];
export const dayOfYear = (d) => (Date.parse(d) - Date.UTC(+d.slice(0, 4), 0, 1)) / 864e5 + 1;
/* set by js/settings.js: south of the equator the year is turned half a round, and Christmas can be left out */
let south = false,
  christmas = true;
export const setSeasons = (o) => {
  south = !!o.south;
  christmas = o.christmas !== false;
};
export function weights(date) {
  let d = dayOfYear(date);
  if (south) d = ((d + 182) % 365) + 1;
  if (d < MIDDLE[0]) d += 365;
  const i = Math.min(
      3,
      MIDDLE.findLastIndex((m) => d >= m),
    ),
    f = smooth(...SHIFT[i], (d - MIDDLE[i]) / (MIDDLE[i + 1] - MIDDLE[i])),
    w = [0, 0, 0, 0];
  w[i] = 1 - f;
  w[(i + 1) % 4] += f;
  return w;
}
/* december: Santa hat and Christmas tree · christmas: snowman and light snow · snow: precipitation is snow instead of rain */
export const festive = (date) => {
  const m = date.slice(5);
  return {
    december: christmas && m.startsWith('12'),
    christmas: christmas && m >= '12-24' && m <= '12-26',
    snow: weights(date)[0] > 0.6,
  };
};
/* the seasons of the demo */
export const SAMPLE_DATES = { spring: '05-06', summer: '07-20', autumn: '10-18', winter: '01-22' };
/* ---- the colours ---- what the season pulls towards: [colour, how much] for winter, spring, summer and autumn. Winter is the pure, cool starting point.
   It is deliberately subdued: the lush, green meadow and the flowers belong to the good days */
export const PULL = {
    far: [null, ['#7fa884', 0.34], ['#6d9862', 0.4], ['#b5794c', 0.4]],
    land: [null, ['#143a2c', 0.4], ['#17331c', 0.5], ['#301c12', 0.52]],
    hor: [null, ['#e6ecd8', 0.22], ['#f6e6bc', 0.32], ['#f2c488', 0.4]],
    mist: [null, ['#d6e4cc', 0.25], ['#e2dcb0', 0.3], ['#dfb488', 0.36]],
    glow: [null, ['#ffe8c4', 0.15], ['#ffe2a4', 0.25], ['#ffc27c', 0.35]],
  },
  STRENGTH = { night: 0.42, morning: 0.72, day: 1, evening: 0.62 };
/* the layers of the weekend get the same hues, but never lighter, because there is text on them */
const WEEK = {
  rear: [null, ['#5f927f', 0.34], ['#5c8a66', 0.42], ['#94705a', 0.42]],
  deep: [null, ['#2a5a4e', 0.38], ['#2c5a40', 0.46], ['#5e3f30', 0.46]],
  near: [null, ['#0b2b26', 0.45], ['#0f281b', 0.55], ['#26160f', 0.55]],
};
let gT = null,
  gK = '';
export function weekTint(T, w, t, blend) {
  const k = t + w.map((x) => x.toFixed(2));
  if (k !== gK) {
    gK = k;
    gT = { ...T };
    for (const n in WEEK)
      WEEK[n].forEach((x, i) => {
        if (x && w[i] > 0.002 && T[n]) gT[n] = blend(gT[n], x[0], x[1] * w[i] * STRENGTH[t]);
      });
  }
  return gT;
}
export function tint(m, w, t, blend) {
  const r = { ...m, sky: [...m.sky] };
  for (const k in PULL) {
    let c = k === 'hor' ? r.sky[2] : r[k];
    if (c === undefined) continue;
    PULL[k].forEach((x, i) => {
      if (x && w[i] > 0.002) c = blend(c, x[0], x[1] * w[i] * STRENGTH[t]);
    });
    if (k === 'hor') r.sky[2] = c;
    else r[k] = c;
  }
  return r;
}
/* the grass on the hill and the leaves in the air. L': same light, new hue. uSeason: winter, spring, summer, autumn · uSeasonStrength: how strongly at this time of day */
export const COAST = `uniform vec4 uSeason;uniform float uSeasonStrength;
vec3 seasonLand(vec3 L,vec2 uv,float dp,float e){float s=(1.-uSeason.x)*uSeasonStrength*uVegetation;
 /* winter: the snow lies in drifts, thickest up at the crest, and melts when the day gets really good */
 float w=uSeason.x*uVegetation*(1.-smoothstep(.35,.80,uUp));if(w>.004){float f=vn(vec2(uv.x*4.3+1.,dp*15.+uv.x*3.))*.62+vn(vec2(uv.x*15.,dp*52.+4.))*.26+vn(vec2(uv.x*70.,dp*210.))*.12,d=smoothstep(.40,.66,f+.20-dp*1.5);
  vec3 sn=mix(mix(uFar,uHor,.42),mix(uHor,vec3(1.),.30),exp(-e*e*9.)*.55+.12*f);L=mix(L,sn*(.80+.40*smoothstep(.40,.85,f)),d*w*mix(.60,.10,smoothstep(.0,.20,dp)));}
 if(s<.004)return L;const vec3 LV=vec3(.3,.59,.11);float l=dot(L,LV),
 a=vn(vec2(uv.x*6.+3.,dp*17.+uv.x*2.)),b=vn(vec2(uv.x*19.+7.,dp*46.)),light=smoothstep(.12,.62,l);
 vec3 fo=mix(vec3(.36,.50,.22),vec3(.62,.70,.34),a*.7+light*.4),so=mix(vec3(.33,.40,.14),vec3(.80,.66,.30),smoothstep(.22,.66,a*.50+b*.30+light*.35)),
 ef=mix(mix(vec3(.46,.25,.10),vec3(.80,.47,.16),smoothstep(.3,.7,a)),vec3(.50,.20,.17),smoothstep(.50,.80,b)*.55);
 vec3 g=(fo*uSeason.y+so*uSeason.z+ef*uSeason.w)/max(1.-uSeason.x,.001);g=mix(g,g*(uGlowC*1.5),.45);
 return mix(L,g*(l/max(dot(g,LV),.02)),s*(1.-.30*uDown)*mix(.72-.14*uSeason.y-.08*uSeason.w,.42,smoothstep(.02,.22,dp)));}
/* autumn: single leaves drift with the wind, most when it is windy */
vec3 seasonAir(vec3 c,vec2 uv){float s=uSeason.w*uSeasonStrength*uVegetation;if(s<.05||uv.y<.24)return c;float m=(1.-smoothstep(.50,.44,uv.x)*smoothstep(.585,.66,uv.y))*(1.-smoothstep(.70,.74,uv.x)*smoothstep(.70,.75,uv.y))*smoothstep(.24,.36,uv.y)*smoothstep(.80,.60,uv.y);if(m<=.01)return c;
 for(int i=0;i<2;i++){float f=float(i),n=mix(13.,8.,f);vec2 p=vec2(uv.x*1.778-uT*(.030+.10*uWind)*(1.+.5*f)-.03*sin(uT*.9+uv.y*9.),uv.y+uT*(.016+.010*f)+.012*sin(uT*1.1+uv.x*7.+f))*n;vec2 g=floor(p),q=fract(p)-.5;g=mod(g,289.);float a=h(g+f*31.+2.);if(a>.045+.10*uWind)continue;
  float b=h(g+f*5.+11.),d=h(g+f*17.+41.),v=uT*(1.1+b)+d*6.3;q-=(vec2(b,d)-.5)*.6;q=mat2(cos(v),sin(v),-sin(v),cos(v))*q;q.y/=.25+.75*abs(sin(uT*(1.3+d)+b*9.));float R=.030+.016*b,l=length(q*vec2(1.,1.9+.9*q.x/R));
  c=mix(c,mix(vec3(.62,.24,.08),vec3(.90,.60,.20),d)*mix(uGlowC,vec3(1.),.4)*mix(.55,1.,uSeasonStrength),smoothstep(R*1.2,R*.6,l)*m*s*.9);}
 return c;}\n`;
