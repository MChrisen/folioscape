// The special elements. Each of them belongs to one kind of day, and at most one is on show at a time.
// Who has a report or a day of at least +5% is decided in rules.js. The rules here are listed in the order in which they beat each other:
//   waterspout    the day is down 7% or more
//   record        the portfolio reaches its highest point ever, and it is at least four weeks since the last time: he raises the flag, and the following night shooting stars fall
//   rainbow       the day has been below -1% and has come back into the plus
//   (theme)       one of the stocks reports today: the board switches to the stock's own theme or the ordinary one and beats everything else, see themes/index.js
//   fog           the market is standing still: the exchange has been open for at least two hours, the price has stayed within half a per cent since the open, and the day is right around zero
//   (guest)       a stock has a day of at least +5%: something from its world comes to visit
//   Christmas     24-26 December: snow whatever the result, and he has built a snowman
// The bird migration belongs to the big plus days from +4.5%. December is a season and not an element: rain turns into snow, and the hat into a Santa hat.
import { clamp, mix, smooth } from './gl.js';
export { rule } from './special-days.js';
/* ---- shader parts ---- uSpecial: rainbow, fog, waterspout, snow · uSpecialAt: the foot of the rainbow and the position of the waterspout */
const DECLARE = 'uniform vec4 uSpecial;uniform vec2 uSpecialAt;\n';
export const SKY =
  DECLARE +
  `vec3 rainbow(vec3 c,vec2 uv){if(uSpecial.x<.004)return c;float s=sign(uSpecialAt.x-uSun.x),R=abs(uSpecialAt.x-uSun.x)*1.778;vec2 p=vec2((uv.x-uSun.x)*1.778,uv.y-uH+.02);float r=length(p*vec2(1.,.94)),t=(r-R)/.058;if(p.x*s<0.)return c;
 /* the shower that is moving off stands as a darker wall behind the bow */
 float v=smoothstep(R-.34,R+.10,p.x*s)*smoothstep(.42,.05,uv.y-uH);c=mix(c,c*vec3(.70,.75,.84),v*.75*uSpecial.x);
 float sight=smoothstep(.345,.08,uv.y-uH)*(.78+.22*vn(vec2(uv.x*5.,uv.y*4.+uT*.01)))*uSpecial.x;
 float inside=smoothstep(.05,-.10,r-R)*smoothstep(-.34,-.02,r-R);c+=uGlowC*inside*.045*sight;/* the air inside the bow is lighter */
 if(t<-.75||t>.75)return c;float q=t+.5;vec3 k=vec3(smoothstep(.36,.80,q)+.42*smoothstep(.22,.02,q),smoothstep(.14,.46,q)*smoothstep(.92,.60,q),smoothstep(.62,.24,q));
 float a=smoothstep(-.75,-.30,t)*smoothstep(.75,.34,t);return c+(vec3(1.)-c*.65)*k*a*.66*sight;}\n`;
export const FOG = `/* the fog lies low in long, slow drifts */
vec3 fogLayer(vec3 c,vec2 uv,float yc){if(uSpecial.y<.004)return c;float d=uv.y-uH-.03,a=vn(vec2(uv.x*2.1-uT*.012,uv.y*7.))*.6+vn(vec2(uv.x*5.3-uT*.021+4.,uv.y*17.+uT*.01))*.4;
 float f=exp(-d*d*(d>0.?34.:70.))*smoothstep(.12,.72,a+.20)*uSpecial.y;vec3 k=mix(uHor,uGlowC,.18);return mix(c,k,min(f*.88,.86));}
`;
export const COAST =
  DECLARE +
  FOG +
  `/* the waterspout: a twisted funnel from the cloud down into the water. The light catches the side facing the opening on the horizon */
vec3 waterspout(vec3 c,vec2 uv){if(uSpecial.z<.004)return c;float b=uH-.012,t=(uv.y-b)/(.735-b);if(t<-.12||t>1.15)return c;float tt=clamp(t,0.,1.),x0=uSpecialAt.y+(.030*sin(tt*3.3+uT*.11)+.010*sin(tt*9.-uT*.5))*(1.-tt*.55)+tt*tt*.022;
 float w=mix(.0032,.0145,tt)+.062*pow(tt,5.),x=(uv.x-x0)/w,sd=sign(uSun.x-uSpecialAt.y);float twisted=vn(vec2(x*1.7+tt*15.-uT*1.9,tt*24.-uT*.7))*.6+vn(vec2(x*3.5+tt*34.-uT*2.7,tt*50.))*.4;
 float a=smoothstep(1.,.62,abs(x)+(twisted-.5)*.34)*smoothstep(1.12,.80,t)*smoothstep(-.02,.03,t);float ly=smoothstep(-1.,1.,x*sd);
 vec3 k=mix(uLand*1.6,uStormLight*.62,.20+.62*ly*ly)*(.72+.55*twisted);c=mix(c,k,a*.94*uSpecial.z);
 vec2 q=vec2((uv.x-x0)*1.778,uv.y-b);float sk=exp(-q.x*q.x*900.-pow(abs(q.y-.006),1.4)*620.)*(.45+.9*vn(vec2(q.x*90.+uT*.9,q.y*80.-uT*1.8)));return mix(c,mix(uStormLight,uStormStripe,.4),min(sk*.85*uSpecial.z,.8));}
/* snow: four layers, the nearest ones biggest and fastest. They drift with the wind */
uniform float uChristmas;
float snow(vec2 uv){float r=0.;for(int i=0;i<4;i++){float f=float(i),n=mix(46.,15.,f/3.);vec2 p=vec2(uv.x*1.778+uv.y*(.05+.16*uWind),uv.y)*n;p.x+=.35*sin(uT*(.5+.1*f)+uv.y*6.+f*2.)+uT*uWind*(.5+.3*f);p.y+=uT*(1.5+.30*f);vec2 g=floor(p),q=fract(p)-.5;g.y=mod(g.y,97.);g.x=mod(g.x,211.);float a=h(g+f*19.),b=h(g+f*7.+3.);if(a<.52)continue;q-=(vec2(b,h(g+11.+f))-.5)*.62;float R=mix(.045,.085,b);r+=smoothstep(R,R*.25,length(q))*mix(.45,.95,f/3.);}return r*(1.-.60*max(smoothstep(.52,.44,uv.x)*smoothstep(.60,.68,uv.y),smoothstep(.72,.80,uv.x)*smoothstep(.70,.78,uv.y)));}\n`;
/* ---- bird migration and shooting stars: a small canvas that is moved across the sky ---- */
const W = 420,
  H = 190;
let cv,
  g,
  shown = '';
export function init(stage, before) {
  cv = document.createElement('canvas');
  cv.id = 'tree';
  cv.width = W;
  cv.height = H;
  cv.setAttribute('aria-hidden', 'true');
  stage.insertBefore(cv, before);
  g = cv.getContext('2d');
}
const css = (c, a) => `rgba(${c.map((x) => Math.round(clamp(x) * 255)).join()},${a})`;
/* the flock flies in a V, up and forward. One pass takes 78 seconds, and then the sky is empty for 22 */
const FLOCK = Array.from({ length: 13 }, (_, i) => {
  const s = i % 2 ? 1 : -1,
    k = Math.ceil(i / 2),
    r = (n) => {
      const x = Math.sin(i * 51.7 + n * 17.3) * 4375.5;
      return x - Math.floor(x);
    };
  return {
    x: 350 - k * (38 + 7 * r(1)) - (s > 0 ? 6 : 0),
    y: 70 + s * k * (9.5 + 3 * r(2)) + k * 5,
    s: 8.6 + 2.6 * r(3) - k * 0.35,
    f: r(4) * 6.28,
    v: 4.6 + r(5) * 0.9,
  };
});
export function draw(a, T, s) {
  /* a: how far the record is on show, s: {night, colour, glow} */
  if (a < 0.01) {
    if (shown) {
      cv.style.opacity = 0;
      shown = '';
    }
    return;
  }
  shown = '1';
  g.clearRect(0, 0, W, H);
  if (s.night) {
    const u = (T % 11) / 1.15,
      k = Math.floor(T / 11),
      z = Math.sin(k * 91.7) * 4375.5,
      q = z - Math.floor(z);
    if (u > 1) {
      cv.style.opacity = 0;
      return;
    }
    const x = 30 + 330 * u,
      y = 24 + 120 * u,
      l = 150 * smooth(0, 0.3, u) * (1 - smooth(0.75, 1, u) * 0.7),
      gr = g.createLinearGradient(x - l * 0.94, y - l * 0.342, x, y);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(1, `rgba(255,255,255,${Math.sin(Math.min(1, u * 1.06) * Math.PI) * 0.95})`);
    g.strokeStyle = gr;
    g.lineWidth = 2.1;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - l * 0.94, y - l * 0.342);
    g.lineTo(x, y);
    g.stroke();
    cv.style.transform = `translate(${(960 + q * 380).toFixed(0)}px,${(90 + q * 70).toFixed(0)}px)`;
    cv.style.opacity = a;
    return;
  }
  const u = (T % 100) / 78;
  if (u > 1) {
    cv.style.opacity = 0;
    return;
  }
  g.strokeStyle = css(s.colour, 0.9);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const b of FLOCK) {
    const x = b.x + Math.sin(T * 0.35 + b.f) * 5,
      y = b.y + Math.cos(T * 0.28 + b.f) * 4,
      sl = Math.sin(T * b.v + b.f),
      z = b.s,
      vx = z * (0.98 - 0.1 * Math.abs(sl)),
      vy = z * (-0.1 + 0.52 * sl);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x - vx, y - vy);
    g.quadraticCurveTo(x - vx * 0.42, y - vy * 0.5 - z * 0.3, x, y);
    g.quadraticCurveTo(x + vx * 0.42, y - vy * 0.5 - z * 0.3, x + vx, y - vy);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 1, y - 0.4);
    g.lineTo(x + z * 0.42, y + 0.2);
    g.stroke();
  }
  cv.style.transform = `translate(${mix(620, 1960, u).toFixed(1)}px,${mix(380, 150, smooth(0, 1, u)).toFixed(1)}px) scale(${mix(0.8, 1.1, u).toFixed(3)})`;
  cv.style.opacity = (a * smooth(0, 0.12, u) * (1 - smooth(0.93, 1, u))).toFixed(3);
}
