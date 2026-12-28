// Tesla. Report day: a calm, bright future. Terafab lies in its forest with the wide wing roof, the long glowing front edge and the two halls behind, and Cybercabs glide silently
// along an elevated track that stands straight and level in the air. In front there is only a close-mown meadow in soft terraces, one per stock, and its edge is the price. Everything man-made stands
// on its own level ground behind the land, so that nothing bends with the curve. The man is himself, and Optimus keeps him company or tends a young tree, never both.
// Guest: the Cybercab and Optimus come to visit in the ordinary landscape.
import { V } from '../man.js';
import { W, H, draw as plate, FAB, CAR } from './tesla-plate.js';
import { step } from './figure.js';
import { gardener } from './tesla-gardener.js';
import { optimus } from './optimus.js';
import { robotaxi, lights } from './robotaxi.js';
import { visits } from './tesla-visits.js';
const { clamp, mix, smooth, css, bl } = V;
/* ---- colours: eucalyptus, pearl and champagne. A sky as in an old master, and only the Cybercab is gold ---- */
const S = (top, mid, hor, glow, g, land, far, mist) => ({ sky: [top, mid, hor], glow, g, land, far, mist });
const COLOURS = {
  day: [
    [-6.5, S('#0b0f0e', '#1c2220', '#383e3a', '#849088', 0.08, '#050706', '#181d1b', '#363c38')],
    [-4, S('#14191b', '#333a3c', '#666c6b', '#a4aba8', 0.14, '#090c0c', '#292f30', '#5d6362')],
    [-1.5, S('#2a3237', '#636d70', '#a9adab', '#cfcfc6', 0.2, '#101415', '#4a5354', '#9da19e')],
    [-0.4, S('#354a4f', '#7b9091', '#c9c9be', '#e3dbc6', 0.3, '#151e1c', '#5d706c', '#bbbcb0')],
    [0.4, S('#2f6c73', '#8ec8c3', '#fbecc8', '#ffe4ae', 0.86, '#1a2f22', '#6fa08a', '#ecdfbc')],
    [1.2, S('#32737a', '#9ad3ca', '#fff0c8', '#ffe4a8', 1.06, '#1c3326', '#78a892', '#f3e6c2')],
    [3.2, S('#34777c', '#aad7c6', '#ffefc4', '#ffe8ac', 1.5, '#20372a', '#8cac90', '#f5e8c2')],
    [5, S('#3d7d7f', '#b6d8c4', '#ffe9b8', '#fff4d2', 2.5, '#233a24', '#a6b694', '#fbecc8')],
  ],
  morning: [
    [-6.5, S('#0c0d0e', '#1e2020', '#3c3a38', '#84827f', 0.08, '#050606', '#191a1a', '#3a3836')],
    [-4, S('#131617', '#313536', '#615d5a', '#a39d97', 0.14, '#0a0b0b', '#2a2b2c', '#5e5955')],
    [-1.5, S('#212729', '#5c6262', '#a09a94', '#c4bab0', 0.22, '#0f1212', '#4a4f4f', '#96918c')],
    [-0.4, S('#2b3336', '#737876', '#b8afa6', '#d4c8bc', 0.34, '#131817', '#5a605f', '#aaa29b')],
    [0.4, S('#33585f', '#b8a298', '#ffdcb8', '#ffd69c', 0.98, '#172620', '#74877a', '#f0cba8')],
    [1.2, S('#385f67', '#c9ad9c', '#ffe1b9', '#ffd99e', 1.18, '#192a22', '#7f9080', '#f6d2ac')],
    [3.2, S('#40666c', '#dab89e', '#ffe2b4', '#ffe2ac', 1.55, '#1e2e28', '#969a86', '#f8d8ae')],
    [5, S('#486a6e', '#e4bd9a', '#ffe0aa', '#fff3cc', 2.4, '#243322', '#b0a286', '#fbdcac')],
  ],
  evening: [
    [-6.5, S('#060707', '#141514', '#2c2925', '#6f7070', 0.08, '#040404', '#121312', '#2a2723')],
    [-4, S('#0b0d0d', '#222423', '#46403a', '#87807a', 0.16, '#060707', '#1e201f', '#423c37')],
    [-1.5, S('#121718', '#363a38', '#6c5f52', '#a88c72', 0.28, '#090c0c', '#2e3231', '#635850')],
    [-0.4, S('#172222', '#4a514b', '#997c5c', '#cf9f6e', 0.46, '#0b1110', '#3f4641', '#8a7258')],
    [0.4, S('#12292c', '#566c5c', '#dc9a48', '#ffb452', 1.2, '#0b1712', '#4c5e4c', '#c48c46')],
    [1.2, S('#152e30', '#66765c', '#eaa84f', '#ffbc5c', 1.45, '#0d1a14', '#58684f', '#d69b4d')],
    [3.2, S('#1a322f', '#807a50', '#f3b258', '#ffcc70', 1.9, '#111e17', '#696f51', '#e4a756')],
    [5, S('#20362f', '#a88742', '#ffc062', '#ffe4aa', 2.6, '#182414', '#807a52', '#f7ba5c')],
  ],
  night: [
    [-6.5, S('#030404', '#0a0d0d', '#171c1b', '#4a5653', 0.06, '#020303', '#090c0b', '#171c1a')],
    [-4, S('#040606', '#101415', '#22282a', '#626d6c', 0.11, '#030404', '#0f1213', '#222729')],
    [-1.5, S('#06090b', '#161b1d', '#2c3234', '#7c8886', 0.16, '#040606', '#151b1b', '#2d3435')],
    [-0.4, S('#080d10', '#1a2527', '#3c4442', '#a1a69a', 0.24, '#050909', '#1c2625', '#3e4644')],
    [0.4, S('#051a1e', '#154040', '#5e7254', '#ffdc9a', 0.72, '#07130f', '#253f36', '#66745a')],
    [1.2, S('#061c21', '#184744', '#687c58', '#ffdf9e', 0.88, '#081510', '#2a453b', '#6e7e5e')],
    [3.2, S('#071d21', '#1b4b46', '#708a68', '#ffe8b2', 1.08, '#0a1713', '#324e44', '#788c69')],
    [5, S('#081d20', '#1e4e48', '#78a282', '#f8f5d0', 1.35, '#0b1a14', '#375c50', '#88a682')],
  ],
};
/* ---- the robotaxi ---- */
const time = (T, o, f) => (((T + f) % o) + o) % o;
let dir = 1,
  now = null,
  cleared = 0,
  visit = visits(0, 960);
/* 0 to 1: how far the gardener has drawn back, because the man is busy with the cab or with Optimus */
const clearing = (T, busy) => {
  const dt = now === null ? -1 : T - now;
  now = T;
  return (cleared = dt < 0 || dt > 1 ? busy : clamp(cleared + clamp(busy - cleared, -dt / 3, dt / 1.6)));
};
const STAND = {
  basis: 'stand',
  elbowL: [-10.9, 52.6],
  handL: [-8.8, 42.6],
  elbowR: [10.9, 52.6],
  handR: [8.8, 42.6],
  footL: [-5.2, 1.6],
  footR: [5.8, 1.6],
};
const shadow = ({ c, K }) => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  c.save();
  c.translate(0, 0.4);
  c.scale(21, 3);
  g.addColorStop(0, css(bl(K.land, [0, 0, 0], 0.4), 0.5));
  g.addColorStop(1, css(K.land, 0));
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
};
function run(k, id, x, alpha, door, sk = 0.94) {
  const h1 = -67 * sk,
    h2 = 72 * sk,
    b = k.groundY(x + h1),
    f = k.groundY(x + h2),
    v = clamp(Math.atan2(b - f, h2 - h1), -0.42, 0.42),
    y = (b * h2 - f * h1) / (h2 - h1),
    vk = Math.round(v * 70) / 70,
    n = k.t === 'night' ? 1 : k.t === 'evening' ? 0.75 : k.d < -1.2 ? 0.8 : 0.15;
  k.thing(id, {
    w: 236,
    h: 172,
    ox: 118,
    oy: 144,
    x,
    y: y + 1.5,
    scale: sk,
    alpha,
    behind: true,
    edge: 0.42,
    key: vk + '|' + Math.round(door * 24) + '|' + k.t,
    draw: (o) => V.at(0, 0, vk, () => robotaxi(o, { door, light: n, inside: n * 0.8 })),
  });
  if (n > 0.3 && door < 0.03)
    k.thing(id + 'light', {
      w: 300,
      h: 120,
      ox: 6,
      oy: 60,
      x: x + 94 * sk * Math.cos(vk) - 29.6 * sk * Math.sin(vk),
      y: y - 29.6 * sk * Math.cos(vk) - 94 * sk * Math.sin(vk),
      alpha: alpha * n,
      behind: true,
      edge: 0,
      key: 'l' + vk,
      draw: (o) => V.at(0, 0, vk, () => lights(o)),
    });
}
export default {
  id: 'tesla',
  ticker: 'TSLA',
  name: 'Tesla',
  plate: { w: W, h: H, draw: plate },
  vegetation: 0.92,
  trees: 0 /* meadow without spruces, so that Terafab has a clear view */,
  colours: (t, d) => step(COLOURS[t], d),
  adapt(u, { a, t, E, dt }) {
    if (a > 0.004) u.guestX = [u.uSun[0] > 0.8 ? 0.8 : 0.865, -1];
    /* a general visitor stands to the right of the plain, clear of Terafab. There is only room for one: a second is left out of the picture */ u.teslaN =
      E('teslaN', t === 'night' ? 1 : t === 'evening' ? 0.6 : 0, dt)[0];
  },
  /* k: see main.js. Who is out when is set out in tesla-visits.js */
  draw(k) {
    dir = k.x > 1200 ? -1 : 1;
    const pose = Math.max(k.a, k.g),
      sd = k.x > 1500 ? -1 : 1;
    /* further along another Optimus is tending a young tree */
    const taxi = k.act?.taxi,
      yoga = k.act?.yoga,
      free = 1 - clearing(k.T, taxi || yoga ? 1 : 0);
    visit = visits(k.T, k.x, k.g > k.a);
    if (k.a > 0.004 && visit.gardener * free > 0.004)
      gardener(
        k,
        k.x > 820 ? k.x - 470 : k.x + 470,
        k.x > 820 ? 1 : -1,
        k.a * visit.gardener * free * smooth(2, 26, Math.abs(k.x - 820)),
      ); /* he changes side in the middle of the day and fades across */
    if (taxi) {
      if (k.act.car) run(k, 'taxi', k.act.car.x, k.a, k.act.car.door);
    }
    if (!taxi && visit.cab !== null) run(k, 'taxi', visit.cab, pose, 0);
    /* when the car is level with him, Optimus gets in, and on the next run he is dropped off again. If the day is bad, he does not wave */
    const x = k.x + sd * (k.night && k.d < 3.2 ? 74 : k.special === 'christmas' ? 104 : 56),
      her = yoga ? 1 : visit.companion;
    if (her < 0.004) return;
    const u = time(k.T, 24, 6),
      v = yoga || k.night || k.d < -1.2 || k.pct < -1 ? 0 : smooth(0, 0.9, u) * (1 - smooth(6.2, 7.1, u)),
      h = Math.sin(k.T * 6) * 2.7;
    k.thing('optimus', {
      w: 140,
      h: 136,
      ox: 70,
      oy: 124,
      x: x + (yoga ? sd * 26 : 0),
      alpha: pose * her,
      edge: 0.6,
      key: v > 0.002 || yoga ? undefined : 'calm' + sd,
      draw: (o) => {
        const q = V.pose('stand'),
          r = structuredClone({ ...q, ...STAND });
        for (const [p, w] of yoga || [])
          if (w > 0) for (const n in p) if (Array.isArray(p[n])) r[n] = p[n].map((y, i) => mix(r[n]?.[i] ?? y, y, w));
        if (v > 0) {
          const i = sd < 0 ? 'L' : 'R',
            z = sd < 0 ? -1 : 1;
          r['elbow' + i] = [mix(r['elbow' + i][0], z * 14.6, v), mix(r['elbow' + i][1], 65.5, v)];
          r['hand' + i] = [mix(r['hand' + i][0], z * 17.5 + h * v, v), mix(r['hand' + i][1], 78, v)];
        }
        shadow(o);
        optimus({ ...o, q: r }, -sd, false);
      },
    });
  },
  sequences: [
    /* the robotaxi picks him up. He takes a short ride and comes back from the other side, while Optimus stays standing */
    {
      id: 'taxiRide',
      name: 'En trip with robottaxien',
      time: 46,
      can: (s) => s.d > -1.2 && s.d < 4 && visit.quiet,
      step(t, A, s) {
        A.k = 5;
        A.taxi = true;
        const arrival = (x0) => (u) => mix(x0, s.x + 6, 1 - (1 - clamp(u)) ** 2.2),
          home = t > 27,
          u = home ? t - 27 : t,
          arrive = arrival(-150),
          coming = u < 8,
          x = coming
            ? arrive(u / 8)
            : u < (home ? 13.5 : 14)
              ? s.x + 6
              : s.x + 6 + (2200 - s.x) * clamp((u - (home ? 13.5 : 14)) / 8) ** 1.9,
          door = home
            ? smooth(8.2, 9.4, u) * (1 - smooth(11.6, 12.8, u))
            : smooth(8.4, 9.6, u) * (1 - smooth(12.4, 13.6, u));
        if (x < 2120) A.car = { x, door };
        if (!home) {
          const i = smooth(10.6, 12, u);
          A.sight = 1 - i;
          A.y = -3 * i;
          A.pose =
            u < 8
              ? s.x > 900 || u > 3
                ? { ...STAND, elbowR: [14.4, 65], handR: [17 + Math.sin(t * 6) * 2.4 * (1 - smooth(6.6, 7.6, u)), 77] }
                : STAND
              : STAND;
        } else {
          const i = smooth(9.6, 10.9, u);
          A.sight = i;
          A.pose = u > 14 ? { ...STAND, elbowR: [14.4, 65], handR: [17 + Math.sin(t * 6) * 2.4, 77] } : STAND;
        }
      },
    },
    /* Optimus shows him tree pose and warrior pose. The robot stands completely still, and the man wobbles slightly */
    {
      id: 'robotYoga',
      name: 'Yoga with Optimus',
      time: 26,
      can: (s) => s.d > -1.2 && s.d < 4 && !s.night && visit.quiet && visit.companion === 1,
      step(t, A) {
        A.k = 2.6;
        const pose = (v, t) =>
          t < 1.5 || t > 24
            ? STAND
            : t < 12
              ? {
                  basis: 'stand',
                  hip: [1.2, 41.5],
                  neck: [1.2 + v * 0.5, 67],
                  head: [1.4 + v * 0.6, 76.4],
                  shoulderL: [-6.2, 64.2],
                  shoulderR: [8.6, 64.2],
                  elbowL: [-9.4, 76],
                  elbowR: [11.8, 76],
                  handL: [0.2 + v, 88.5],
                  handR: [2.4 + v, 88.5],
                  kneeR: [1.8, 21.5],
                  footR: [1.2, 1.6],
                  kneeL: [-14, 29],
                  footL: [-1.6, 22],
                }
              : t < 13.5
                ? STAND
                : {
                    basis: 'stand',
                    hip: [-2, 31],
                    neck: [-2, 56.5],
                    head: [-1.4, 65.8],
                    shoulderL: [-9.4, 53.6],
                    shoulderR: [5.4, 53.6],
                    elbowL: [-20, 54],
                    elbowR: [16, 54],
                    handL: [-30, 54.4 + v],
                    handR: [26, 54.4 + v],
                    kneeR: [15, 22],
                    footR: [16, 1.6],
                    kneeL: [-14, 17],
                    footL: [-25, 1.6],
                  };
        A.yoga = [
          [pose(0, 5), smooth(1.5, 3.1, t) * (1 - smooth(11.9, 13.2, t))],
          [pose(0, 16), smooth(13.5, 15.1, t) * (1 - smooth(23.9, 25.3, t))],
        ];
        A.pose = pose(Math.sin(t * 1.3) * 0.5 + Math.sin(t * 3.1) * 0.7 * (t > 3 && t < 11 ? 1 : 0.3), t);
      },
    },
  ],
  glsl: {
    front: `uniform float teslaN;/* how dark it is */vec4 teslaG=vec4(0.);/* G: the colour and coverage of the plain at this point, as scene() last saw it. Used for the reflection in the water */const float teslaY=.083;/* the height of the elevated track above the horizon. If the land is higher, it goes behind the hill and comes out on the other side */
vec4 teslaQ(vec2 p,float l){return textureLod(uPlate,vec2(p.x,${H}.-p.y)/vec2(${W}.,${H}.),l);}/* p: the plate's own points, y from the top */
/* Terafab in its forest. The plain lies in front of all the ranges and goes all the way down to the horizon. The result is colour and coverage. The plate: r tone, g haze, b light, a coverage */
vec4 teslaFront(vec4 F,vec2 uv,float a,float g){teslaG=vec4(0.);if(a<.004)return F;vec2 p=vec2((uv.x*1920.-(${FAB.x}.))*${FAB.m},${FAB.h}.-(uv.y-uH)*1080.*${FAB.m});if(p.y<1.||p.x<1.||p.x>${W - 1}.)return F;p.y=min(p.y,${FAB.h - 1}.);
 vec4 t=teslaQ(p,.3);if(t.a<.004)return F;
 float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.2),gl=1.-exp(-n*uGlow*1.5);vec3 air=mix(uHor,uGlowC,gl*.62),k=t.rgb/t.a;/* the side of the wing that faces the glow catches most of it */float s1=clamp((uv.x-.345)*4.,-1.,1.)*sign(uSun.x-.345),v=clamp(k.r*(1.+.14*s1*smoothstep(.3,.5,k.r)),0.,1.),kl=smoothstep(.55,.95,k.r);
 vec3 mo=mix(uFar,uLand,.66),ly=mix(mix(uHor,vec3(1.),.26*(1.-.9*teslaN)),uGlowC,.20+.45*n),s=mix(mo,ly*mix(1.,.62,teslaN),v);
 s=mix(s,mix(uFar,air,mix(.45,1.,smoothstep(.22,.42,k.r))),clamp(k.g*(1.+.35*uDown)+.10*gl*n,0.,1.));
 s+=mix(vec3(1.,.66,.30),vec3(1.,.90,.70),kl)*k.b*mix(mix(.46,.16,kl),1.,teslaN)*(1.-.30*uDown)*(1.-.55*s);
 if(teslaN>.02&&p.x>300.&&p.x<1680.&&p.y<340.)s+=vec3(1.,.66,.34)*teslaQ(p,4.).b*.50*teslaN*(1.-.5*uDown)*(1.-s);/* the light from bands and edge lies in the haze */
 teslaG=vec4(s,t.a*a);return teslaG;}
/* the elevated track: a thin, level deck on slender columns, and Cybercabs well spaced out. y: the height above the horizon, foot: where the columns end */
vec3 teslaTrack(vec3 c,vec2 uv,float y,float foot,float a){float hh=(y-teslaY)*1080.;/* pixels above the top edge of the deck */if(hh>24.||a<.004)return c;float x=uv.x*1920.;if(hh<-9.&&(y<foot-.002||abs(fract(x/306.+.31)-.5)*306.>23.))return c;/* the air between the columns costs nothing */float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*2.2),nr=exp(-X*X*90.);vec3 air=mix(uHor,uGlowC,(1.-exp(-n*uGlow*1.5))*.62),o=c;
 vec3 ly=mix(mix(uHor,vec3(1.),.45*(1.-.85*teslaN)),uGlowC,.25+.5*n),mo=mix(uLand,uFar,.35);float q=.22+.26*n+.25*uDown;
 /* the columns: narrow at the bottom, and they flare out under the deck */
 if(hh<-3.){float s=(fract(x/306.+.31)-.5)*306.,down=-hh-7.,b=2.7+21.*exp(-max(down,0.)*.12),k=smoothstep(.6,-.6,abs(s)-b);if(k>0.&&y>foot-.002){float v=clamp(.5+.5*s/b*sign(uSun.x-uv.x),0.,1.);vec3 p=mix(mo,ly,.10+.55*v*v);p=mix(p,air,clamp(q+.55*smoothstep(.050,.0,y-foot),0.,1.));o=mix(o,p,k);}}
 /* the deck: light edge at the top, a smooth side and shadow underneath */
 {float k=smoothstep(.5,-.5,hh)*smoothstep(-8.5,-7.5,hh);if(k>0.){float v=mix(.12,.50,smoothstep(-7.5,-1.5,hh));v=mix(v,1.,smoothstep(-1.7,-.9,hh));vec3 p=mix(mix(mo,ly,v),air,q);p+=vec3(1.,.80,.52)*smoothstep(1.3,.3,abs(hh+6.))*(.03+.62*teslaN)*(1.-.4*uDown);o=mix(o,p,k);}}
 /* the cars: one or two at a time, never with the same spacing */
 if(hh>-2.){const float S=1000.,L=52.;float u=x-uT*26.,i=floor(u/S),f=u-i*S;if(h(vec2(i,3.))>.28){float m=50.+(S-100.)*h(vec2(i,37.)),d=f-m;if(abs(d)<L*.75){const float M=${(200 * CAR.m).toFixed(1)}/L;vec2 p=vec2(${CAR.x + CAR.ox}.+d*M,${CAR.y + CAR.oy}.-(hh+1.)*M);
   if(p.y>${CAR.y + 5}.&&p.y<${CAR.y + CAR.h - 1}.&&p.x>${CAR.x + 1}.&&p.x<${CAR.x + CAR.w - 1}.){vec4 t=teslaQ(p,1.7);if(t.a>.004){vec3 k=t.rgb/t.a;float am=clamp(dot(uHor,vec3(.3,.59,.11))*1.12,.16,1.);k*=mix(vec3(am),uHor*1.1,.35);k=mix(k,air,q*.55);o=mix(o,k,t.a);}}
   if(teslaN>.02){float r=d-L*.48,z=hh-6.5;o+=vec3(1.,.93,.78)*(exp(-(r*r+z*z)*.16)+.38*exp(-max(r,0.)*.06)*smoothstep(-2.,4.,r)*exp(-pow(z/(2.+max(r,0.)*.09),2.)))*teslaN;r=d+L*.49;z=hh-9.;o+=vec3(1.,.16,.08)*exp(-(r*r*.5+z*z*.7))*.9*teslaN;}}}}
 return mix(c,o,a*(1.-.80*nr));}/* close to him the track dissolves into the glow */
`,
    water: `vec3 teslaWater(vec3 c,vec2 uv,float a,float g){if(a<.004)return c;float d=uH-uv.y,w=(vn(vec2(uv.x*70.,d*300.+uT*.5))-.5)*min(d*.10,.004);c=mix(c,teslaG.rgb*(.90-.30*d),teslaG.a*.84*smoothstep(.30,.02,d));/* the plain is reflected by the shore */return teslaTrack(c,vec2(uv.x+w,uv.y),d*.93+w*2.,0.,a*.42*smoothstep(.0,.03,d));}/* the track is reflected in the still water */
`,
    land: `/* the meadow: close-mown and soft, in wide terraces. Each terrace is a soil layer, that is, a stock: a touch of light on the shoulder and a soft shadow below it */
vec3 teslaLand(vec3 L,vec2 uv,float dp,float a,float g){if(a<.004||dp>.34)return L;float hj=max(uv.y+dp-(uH-.236),.02),s=1.-dp/hj,X=(uv.x-uSun.x)*1.778,n=exp(-X*X*1.6);vec4 k=P(uv.x,4),m=k.w<.985?P(uv.x,5):vec4(2.);float ov=0.,un=0.;
 for(int i=0;i<7;i++){float b=i<4?k[i]:m[i-4];if(b>.985)break;/* the edges come up from below */float w=smoothstep(.985,.93,b)*smoothstep(.0,.04,b);if(w<=0.)continue;float d=(s-b)*hj*1080.;ov=max(ov,w*smoothstep(-2.,4.,d)*exp(-max(d,0.)*.075));un=max(un,w*smoothstep(4.,-6.,d)*exp(min(d,0.)*.028));}
 float away=smoothstep(.34,.20,dp);float l=dot(L,vec3(.3,.59,.11));const vec3 GR=vec3(.86,1.04,.62);vec3 o=mix(L,GR*l*1.04,(.50-.18*teslaN)*(1.-uMeadow)*smoothstep(.0,.05,dp));/* fresh green all year; the snow settles on top afterwards */o*=1.-.27*un*away;o+=mix(uHor,uGlowC,.35+.5*n)*ov*(.045+.15*n)*away*(1.-.55*uDown)*(1.-o);return mix(L,o,a);}
`,
    air: `vec3 teslaAir(vec3 c,vec2 uv,float yc,float a,float g){if(a<.004)return c;float y=uv.y-uH,k=smoothstep(-.0005,.001,uv.y-max(yc,uH));if(k<=0.||y>teslaY+.023)return c;return mix(c,teslaTrack(c,uv,y,max(yc-uH,0.),a),k);}
`,
  },
};
