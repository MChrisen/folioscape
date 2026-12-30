// Clouds with volume. The light is behind them and seeps out at the edges, just as in reality.
// They are expensive to calculate, but change slowly. So they are drawn in strips, one per frame, on a plate of their own,
// and the finished plate fades over into the next. That way they cost almost nothing while the screen is running.
import { gl, HEAD, QUAD, NOISE, prog, quad, target, clamp, mix, smooth } from './gl.js';
const W = 960,
  H = 300,
  Y0 = 0.5,
  STRIPS = 48,
  FADE_STEPS = 60,
  NK = 13,
  ST = 64;
/* volumetric noise that repeats: round lumps in four sizes, calculated once at startup */
const PUFF_NOISE =
  HEAD +
  `out vec4 o;uniform float uZ;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float worley(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;float m=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),q=g+h3(mod(i+g,n))-f;m=min(m,dot(q,q));}return 1.-sqrt(m);}
float value(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float r=0.;for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 g=vec3(x,y,z);vec3 w=mix(1.-f,f,g);r+=w.x*w.y*w.z*h3(mod(i+g,n)+7.).x;}return r;}
void main(){vec3 p=vec3(gl_FragCoord.xy/${ST}.,uZ);float a=worley(p,3.),b=worley(p,6.),c=worley(p,12.),d=worley(p,24.);
o=vec4(a*.60+b*.27+c*.13,b*.52+c*.32+d*.16,value(p,4.)*.6+value(p,8.)*.4,c*.6+d*.4);}`;
const SKY =
  HEAD +
  NOISE +
  `precision highp sampler3D;out vec4 o;uniform sampler3D uV;uniform vec4 uClouds[${NK}];uniform float uRaise[${NK}];uniform vec3 uSunColour,uSkyColour,uBaseColour,uShadeColour;uniform vec2 uSunAt;uniform float uPresence,uCloudTime,uDensity,uCloudBase,uPuffScale;uniform int uCloudCount,uSteps;
/* the small fair-weather clouds: round lumps side by side on a flat base, largest in the middle. sm: we are in a small cloud */
float envelope(vec3 p,out float high,out float sm){float e=0.;high=0.;sm=0.;for(int i=0;i<${NK};i++){if(i>=uCloudCount)break;vec4 k=uClouds[i];if(k.z<.004)continue;float t=(p.y-uCloudBase-uRaise[i])/k.z;if(t<-.05||t>1.3||abs(p.x-k.x)>k.y*1.35)continue;
 if(i>5){{vec3 b=(p-vec3(k.x,uCloudBase+uRaise[i]+k.z*.20,k.w))/vec3(k.y*1.02,k.z*.40,k.y*.5);float q=(1.-dot(b,b))*.80*smoothstep(-.05,.12,t);if(q>e){e=q;high=t;sm=1.;}}
  for(int j=0;j<6;j++){float a=(float(j)-2.5)*.27+.13*sin(k.w*91.+float(j)*2.7),r=k.z*(.68-.44*abs(a))*(.86+.24*sin(k.w*57.+float(j)*4.1));vec3 b=p-vec3(k.x+a*k.y,uCloudBase+uRaise[i]+k.z*.10+r*.72,k.w+.35*r*sin(float(j)*2.4+k.w*33.));
  float q=(1.-dot(b,b)/(r*r))*smoothstep(-.05,.12,t);if(q>e){e=q;high=clamp(b.y/r*.5+.5,0.,1.)*min(1.,t+.35);sm=1.;}}continue;}
 float u=clamp(t,0.,1.),w=k.y*(1.-.52*u*u)*(.86+.14*cos(u*9.+k.x*7.)),dx=(p.x-k.x-(u*u)*k.y*.22*sin(k.x*13.))/w,dz=(p.z-k.w)/(w*.8+.02);
 float q=(1.-dx*dx-dz*dz)*smoothstep(-.05,.10,t)*(1.-smoothstep(.62,1.12,t));if(q>e){e=q;high=t;sm=0.;}}return e;}
/* density: the envelope gives the mass, the lumps gnaw at it. Large bays first, then knobs, then fringes */
float density(vec3 p,bool fin,out float high){float sm,e=envelope(p,high,sm);if(e<=.01)return 0.;vec3 q=vec3(p.x,p.y-uCloudTime*.0009,p.z+uCloudTime*.0012)*(1.+.9*sm);
 vec4 n=texture(uV,q*uPuffScale);float d=sm>.5?e*1.75+(n.r-.60)*1.7-.30:e*1.30+(n.r-.60)*2.1*(1.-.55*smoothstep(.55,1.,high))-.22-.16*smoothstep(.70,1.05,high);/* the top is round and loses no tufts */if(d<=0.)return 0.;
 vec4 m=texture(uV,q*uPuffScale*2.63+vec3(uCloudTime*.0007,.21,.37));d-=(1.-m.r)*.52*(1.-clamp(d*.85,0.,.8));if(fin&&d>0.&&d<.6){vec4 k=texture(uV,q*uPuffScale*6.1+vec3(.1,uCloudTime*.001,.7));d-=(1.-k.g)*.26*(1.-d*1.6);}
 return clamp(d*3.4,0.,1.);}
void main(){vec2 uv=vec2(gl_FragCoord.x/${W}.,${Y0}+gl_FragCoord.y/${H}.*${1 - Y0});vec3 p=vec3(uv.x*1.778,uv.y,0.);float hh,z0=-.30,z1=.30;
 /* is there anything here at all? */float mk=0.;for(int i=0;i<${NK};i++){vec4 k=uClouds[i];if(k.z>.004&&abs(p.x-k.x)<k.y*1.35&&p.y<uCloudBase+uRaise[i]+k.z*1.2)mk=1.;}if(mk<.5||p.y<uCloudBase-.03){o=vec4(0.);return;}
 const int N=44;float dz=(z1-z0)/float(N),T=1.;vec3 L=vec3(0.);vec3 sunAt=vec3(uSunAt.x*1.778,uSunAt.y+.10,.62);float r=h(gl_FragCoord.xy+fract(uCloudTime)*31.);
 vec2 sd=p.xy-vec2(uSunAt.x*1.778,uSunAt.y);float near=exp(-dot(sd,sd)*mix(5.,3.4,smoothstep(30.,46.,uDensity))),phase=.42+1.35*near;
 for(int i=0;i<N;i++){if(i>=uSteps)break;p.z=z0+(float(i)+r)*dz;float d=density(p,true,hh);if(d<.012)continue;
  vec3 l=normalize(sunAt-p);float s=0.,st=.013;vec3 q=p;float ig;for(int j=0;j<5;j++){q+=l*st;s+=density(q,j<2,ig)*st;st*=1.65;}
  float tau=s*uDensity,sun=exp(-tau)*.72+exp(-tau*.22)*.28,force=1.-exp(-d*3.2);
  vec3 amb=mix(uBaseColour,uSkyColour,smoothstep(.0,.75,hh))*(.62+.38*d);vec3 e=uSunColour*sun*phase*(.35+.65*force)+mix(uShadeColour,amb,mix(.72,.66,smoothstep(30.,46.,uDensity)));
  float a=1.-exp(-d*dz*uDensity*1.15);L+=e*a*T;T*=1.-a;if(T<.015)break;}
 float A=1.-T,foot=smoothstep(uCloudBase-.006,uCloudBase+.052,uv.y);o=vec4(L,A)*foot*uPresence;/* the foot disappears in the haze of the horizon */}`;
const BAKE_PER_FRAME = 4;
let P,
  vol,
  pl = [],
  step = 0,
  frontPlate = 0,
  Ts = 0,
  ready = false,
  bakeFb = null,
  bakeProg = null,
  bakeZ = 0;
export function init() {
  vol = gl.createTexture();
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_3D, vol);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, ST, ST, ST);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
    gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  bakeFb = gl.createFramebuffer();
  bakeProg = prog(QUAD, PUFF_NOISE);
  bakeZ = 0;
  ready = false;
  P = null;
  pl = [target(7, W, H, { float: false }), target(8, W, H, { float: false })];
  gl.clearColor(0, 0, 0, 0);
  for (const t of pl) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
    gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function bakeVolume(slices) {
  if (bakeZ >= ST || !bakeFb) return;
  gl.bindFramebuffer(gl.FRAMEBUFFER, bakeFb);
  gl.viewport(0, 0, ST, ST);
  const end = Math.min(ST, bakeZ + slices);
  for (let z = bakeZ; z < end; z++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, vol, 0, z);
    bakeProg({ uZ: (z + 0.5) / ST });
    quad();
  }
  bakeZ = end;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (bakeZ >= ST) {
    gl.deleteFramebuffer(bakeFb);
    bakeFb = null;
    bakeProg = null;
    P ??= prog(QUAD, SKY); /* now, while the board is starting, and not when the first cloud drifts in */
  } else gl.flush();
}
const part = (t, u, a, b) => {
  if (!P) P = prog(QUAD, SKY);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
  gl.viewport(0, 0, W, H);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(a, 0, b - a, H);
  P({ uV: 6, uCloudCount: NK, uSteps: 44, ...u, uCloudTime: Ts });
  quad();
  gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
};
/* call once per frame. Returns what the sky needs to show the clouds */
/* a plate is finished according to the model it was started with. Otherwise the strips would fit badly together when the day changes meanwhile */
let lock = null;
const lightOf = [null, null]; /* the light each plate was drawn in */
/* does the plate hold clouds? What is on the screen decides, not what the sky wants next, otherwise the clouds blink when they give way */
const filled = [false, false];
export function update(u, T, atOnce, n = 1, sync = false) {
  const on = u.uClouds.some((x, i) => i % 4 === 2 && x > 0.004),
    now = lightIn(u);
  if (bakeZ < ST) {
    bakeVolume(sync ? ST : BAKE_PER_FRAME);
    if (bakeZ < ST) {
      return {
        uPlateA: 7 + frontPlate,
        uPlateB: 8 - frontPlate,
        uPlateMix: 0,
        uCloudsOn: 0,
        ...relight('A', now, now),
        ...relight('B', now, now),
      };
    }
  }
  if (sync || (atOnce && ready)) {
    Ts = T;
    part(pl[frontPlate], u, 0, W);
    lightOf[0] = lightOf[1] = now;
    filled[frontPlate] = on;
    filled[1 - frontPlate] = false;
    ready = true;
    step = 0;
  } else {
    if (!ready) {
      /* after spreading the 3D volume bake over the first frames, build the first plate strip-by-strip and fade in cleanly */
      lightOf[0] = lightOf[1] = now;
      filled[0] = filled[1] = false;
      ready = true;
      step = 0;
    }
    if (step < STRIPS) {
      if (!step) {
        Ts = T;
        lock = u;
        lightOf[1 - frontPlate] = now;
        filled[1 - frontPlate] = on;
      }
      const b = pl[1 - frontPlate];
      if (on || step || filled[frontPlate]) {
        const to = Math.min(STRIPS, step + n);
        part(b, lock, Math.floor((W * step) / STRIPS), Math.floor((W * to) / STRIPS));
        step = to;
      }
    } else if ((step += n) > STRIPS + FADE_STEPS) {
      frontPlate = 1 - frontPlate;
      step = 0;
    }
  }
  const m = step > STRIPS ? smooth(0, 1, (step - STRIPS) / FADE_STEPS) : 0;
  return {
    uPlateA: 7 + frontPlate,
    uPlateB: 8 - frontPlate,
    uPlateMix: m,
    uCloudsOn: filled[frontPlate] || (m > 0 && filled[1 - frontPlate]) ? 1 : 0,
    ...relight('A', lightOf[frontPlate], now),
    ...relight('B', lightOf[1 - frontPlate], now),
  };
}
/* A plate takes seconds to draw, but the light changes with the sky. So the finished plate is recoloured:
   light = direct sun, shade = the sky's own light in the cloud. Unchanged light leaves the plate untouched */
const lightIn = (u) => ({
  sun: u.uSunColour,
  shade: u.uShadeColour.map((x, i) => x * 0.28 + (u.uBaseColour[i] + u.uSkyColour[i]) * 0.33),
});
function relight(plate, from, to) {
  const sun = to.sun.map((x, i) => x - from.sun[i]),
    shade = to.shade.map((x, i) => x - from.shade[i]),
    moved = [...sun, ...shade].some((x) => Math.abs(x) > 0.002);
  return {
    ['uSun' + plate]: from.sun,
    ['uShade' + plate]: from.shade,
    ['uDSun' + plate]: moved ? sun : [0, 0, 0],
    ['uDShade' + plate]: moved ? shade : [0, 0, 0],
  };
}
export const READ = `uniform sampler2D uPlateA,uPlateB;uniform float uPlateMix,uCloudsOn;uniform vec3 uSunA,uShadeA,uDSunA,uDShadeA,uSunB,uShadeB,uDSunB,uDShadeB;
vec4 relit(vec4 k,vec3 sun,vec3 shade,vec3 dSun,vec3 dShade){float lit=max(dot(k.rgb-shade*k.a,vec3(1.)),0.)/max(dot(sun,vec3(1.)),.01);return vec4(max(k.rgb+dShade*k.a+dSun*lit,0.),k.a);}
vec4 cloudAt(vec2 uv){if(uCloudsOn<.5||uv.y<${Y0 + 0.01})return vec4(0.);vec2 q=vec2(uv.x,(uv.y-${Y0})/${1 - Y0});vec4 a=relit(texture(uPlateA,q),uSunA,uShadeA,uDSunA,uDShadeA);return uPlateMix>0.?mix(a,relit(texture(uPlateB,q),uSunB,uShadeB,uDSunB,uDShadeB),uPlateMix):a;}
`;
/* ---- which clouds the day has. Good weather gives light clouds in two or three groups low on the horizon. Towards +5 % a tower rises behind the light ----
   each group has one large cloud and a couple of small ones. The places are drawn from the date, so the sky is new every day, but the same all day */
const date = new Date(new URLSearchParams(location.search).get('date') || Date.now()),
  SEED = date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate(),
  vertical = (i, n) => {
    const x = Math.sin(i * 91.7 + n * 37.3 + SEED * 0.731) * 4375.5;
    return x - Math.floor(x);
  };
/* the tower and the lower tops around it that together become a massif: x from the light, width, height, depth */
const TOWER = [
  [-0.004, 0.185, 0.405, 0.03],
  [-0.128, 0.16, 0.125, -0.06],
  [0.15, 0.2, 0.15, 0.08],
  [0.285, 0.22, 0.12, -0.02],
  [-0.062, 0.175, 0.255, -0.06],
  [0.052, 0.185, 0.285, -0.03],
];
/* x, width, height and lift above the horizon. Only clouds to the right of the numbers may sit high */
const SMALL = [
  [0.8, 0.215, 1.02, 0],
  [0.892, 0.16, 0.62, 0],
  [0.712, 0.14, 0.5, 0.002],
  [0.395, 0.18, 0.74, 0],
  [0.322, 0.125, 0.48, 0],
  [0.462, 0.11, 0.4, 0.002],
  [0.085, 0.13, 0.5, 0],
];
/* the sky is different every day and in every session. When the session changes, the clouds sink behind the land and come up in a new place */
let sNow = null,
  sF = 1,
  sT = 0;
const SESSIONS = ['night', 'morning', 'day', 'evening'];
/* The text under the clock needs clear sky. Late in the day the tower therefore stays to the left of the light.
   With three rows it stands further left, and its right shoulders are lower.
   It is decided while no tower stands. Otherwise it drifts there over some minutes, too slowly to be seen */
const TOWER_X = 0.675,
  TOWER_X3 = 0.622,
  stand = { aside: 0, low: 0 },
  toward = (from, to, step) => from + clamp(to - from, -step, step);
function makeRoom(rows, sun, dt, free) {
  const low = rows > 2 ? 1 : 0,
    aside = Math.max(0, sun - (low ? TOWER_X3 : TOWER_X));
  stand.aside = free ? aside : toward(stand.aside, aside, dt * 0.0012);
  stand.low = free ? low : toward(stand.low, low, dt / 150);
}
export function clusters(d, t, sun, T, rows = 0, snap = false) {
  const K = [],
    B = [],
    dt = clamp(T - sT, 0, 0.1);
  sT = T;
  if (sNow === null || snap) {
    sNow = t;
    sF = 1;
  }
  if (t !== sNow) {
    sF = Math.max(0, sF - dt / 1.8);
    if (sF <= 0) sNow = t;
  } else sF = Math.min(1, sF + dt / 3.5);
  const lo = (i, n) => vertical(i + SESSIONS.indexOf(sNow) * 11.3, n),
    bigDay = t === 'day' ? smooth(2.6, 4.9, d) : 0,
    fadeIn = smooth(0.15, 1.3, d) * (t === 'night' ? 0.6 : 1) * (1 - smooth(3.6, 4.8, d) * (t === 'day' ? 0 : 1)),
    lowering = fadeIn > 0.004 ? 1 - smooth(3.6, 4.8, d) * (t === 'day' ? 1 : 0) : 0,
    L = (0.074 + 0.03 * smooth(0.5, 3.4, d)) * sF * sF * (3 - 2 * sF),
    /* mostly one collected bank to the right, some days also one in the middle or a streak to the left */ present = [
      1,
      lo(1, 7) > 0.55 ? 1 : 0,
      lo(2, 7) > 0.68 ? 1 : 0,
    ];
  makeRoom(rows, sun, dt, snap || bigDay < 0.02);
  const { aside, low } = stand;
  for (let i = 0; i < 6; i++) {
    const c = TOWER[i];
    K.push(
      (sun - aside + c[0] + 0.006 * Math.sin(T * 0.01 + i)) * 1.778,
      c[1] * mix(0.55, 1, bigDay),
      bigDay > 0.001 ? c[2] * bigDay * (c[0] > 0.1 ? 1 - 0.35 * low : 1) : 0,
      c[3],
    );
    B.push(0);
  }
  for (let i = 0; i < 7; i++) {
    const c = SMALL[i],
      gr = (i / 3) | 0,
      x =
        ((c[0] + (lo(gr, 1) - 0.5) * [0.2, 0.22, 0.12][gr] + (lo(i, 2) - 0.5) * 0.05 + T * 0.00035 + 0.08) % 1.16) -
        0.08,
      near = 1 - smooth(0.3, 0.42, Math.abs(x - sun + aside)),
      s = (0.8 + 0.45 * lo(i, 3)) * (i % 3 ? 1 : 1.12);
    K.push(
      x * 1.778,
      c[1] * s * 1.24,
      present[gr] *
        lowering *
        Math.min(L * c[2] * s, mix(0.052, 1, smooth(0.47, 0.56, x - c[1] * s * 0.5))) *
        (1 - bigDay * near),
      /* to the left they stay below the text */ (lo(i, 4) - 0.5) * 0.2,
    );
    B.push(c[3] * smooth(0.44, 0.54, x));
  }
  return { uClouds: K, uRaise: B, uPresence: Math.max(fadeIn, bigDay) };
}
