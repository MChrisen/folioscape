// Plates: details that are painted once at startup and afterwards only looked up. That is why the land can be full of flowers without the Pi noticing.
// Both plates follow the edge of the land: x is the screen's x, and vertically it is measured downwards from the edge, so flowers and stones follow the shape of the hills when the curve moves.
import { gl, HEAD, QUAD, NOISE, prog, quad } from './gl.js';
export const PB = 1920,
  PD = 480,
  OP = 40; // width, height and how much of the height lies above the edge (blades and flowers against the sky)
/* flowers: r: flower or not · g: light · b: each head's own number (colour and when it comes out) · a: below the edge how far it is to the middle of the head, above the edge coverage */
const MEADOW =
  HEAD +
  NOISE +
  `out vec4 o;
const float A0=2.6,VX=.040,TT=.42;/* the size at the top, how much it grows downwards, and the density of the rows */
float str(float d){return A0+VX*max(d,0.);}
float row(float d){return log(str(d)/A0)/(VX*TT);}float depth(float k){return(A0*exp(k*VX*TT)-A0)/VX;}
void main(){float x=gl_FragCoord.x,d=float(${PD - OP})-gl_FragCoord.y;/* d: pixels below the edge */
 float R=0.,G=.16,B=.5,A=.5;
 if(d>-1.){float k0=floor(row(max(d,0.)));
 /* row by row, the distant ones first: blades with a dark root and light tip, and then the flowers of the row on top */
 for(int j=-4;j<=7;j++){float k=k0+float(j);if(k<0.)continue;float dk=depth(k),s=str(dk);
  float tf=vn(vec2(x/150.,dk/52.+3.))*.62+vn(vec2(x/47.,dk/21.+7.))*.38;/* clumps and clearings */
  {float bw=max(s*.17,1.25),u0=x/bw;for(int i=-2;i<=2;i++){float c=floor(u0)+float(i);vec2 id=vec2(c,k+300.);float a=h(id),b=h(id+13.),H1=s*(1.05+1.25*b),t=(dk-d)/H1;if(t<0.||t>1.)continue;
   float xs=(c+.5+(a-.5)*.9)*bw+(a-.5)*s*1.5*t*t,m=smoothstep(bw*.62+.35,bw*.22,abs(x-xs)*(1.+1.1*t));if(m<=0.)continue;
   G=mix(G,(.10+.62*t*t*(.45+.75*b)),m);R*=1.-m;}}
  float w=s*1.02;for(int i=-1;i<=1;i++){float c=floor(x/w)+float(i);vec2 id=vec2(c,k);float a=h(id+3.),b=h(id+17.),e=h(id+41.),f=h(id+67.);
   if(e>smoothstep(.16,.52,tf)*.93+.06)continue;
   vec2 m=vec2((c+.5+(a-.5)*1.1)*w,dk-s*(.55+.75*b));float r=s*(.36+.34*f*f);vec2 q=(vec2(x,d)-m)/r;q=mat2(cos((a-.5)*.7),sin((a-.5)*.7),-sin((a-.5)*.7),cos((a-.5)*.7))*q;
   float near=smoothstep(2.4,5.,r),top=-q.y;/* top: up against the light */
   /* the cup: wide at the top, narrow at the stalk. The rim is waved by petals */
   float wide=mix(1.,mix(.52,1.06,smoothstep(-.8,.45,top)),near),n=4.+floor(b*2.99),wave=1.+near*(.10*sin(q.x*n*1.7+a*20.)+.05*sin(q.x*9.+f*30.));
   float l=length(vec2(q.x/wide,q.y/(top>0.?.80*wave:.80))),px=.85/r,mk=smoothstep(1.+px,1.-px,l);if(mk<=0.)continue;
   /* lit from behind, the petals light up: strongest in the edge at the top, where they are thin. The folds gather down towards the stalk */
   float fold=.5+.5*sin(q.x/max(wide*(.45+.55*smoothstep(-.8,.7,top)),.1)*(3.2+2.*b)+a*9.),ly=.44+.36*smoothstep(-.8,.9,top)+.22*smoothstep(.35,.95,top)*smoothstep(.5,1.,l);
   ly*=mix(1.,.72+.40*fold,near*.75);
   /* some turn their face this way: a dark middle with a light wreath */
   if(f>.45){float mi=length((q-vec2(0.,-.12))/vec2(.40,.26));ly=mix(ly,.14,near*.8*smoothstep(1.,.45,mi));ly+=near*.12*smoothstep(.5,.0,abs(mi-1.25));}
   ly*=.82+.30*h(id+91.);G=mix(G,clamp(ly,0.,1.),mk);R=max(R*(1.-mk),mk);if(mk>.5){B=a*.5+f*.5;A=clamp((m.y-d)/64.+.5,0.,1.);}}}
 }
 else{/* above the edge: blades, stems and single flowers against the sky */
  float u=-d,dk=0.;for(int k=0;k<4;k++){float K=float(k),n=k<2?5.5:k==2?9.:17.,i0=floor(x/n);for(int j=-2;j<=2;j++){float i=i0+float(j);vec2 id=vec2(i,K*7.+200.);float a=h(id),b=h(id+9.),e=h(id+23.);
   float ta=smoothstep(.28,.70,vn(vec2(i*n/64.,K*3.+50.))),H1=(k<2?7.:k==2?14.:25.)*(.35+.65*b)*(.35+.75*ta)*(k>1?step(.30,e):1.);if(H1<2.)continue;float t=u/H1,xs=(i+.5+(a-.5)*.9)*n+(b-.5)*7.*t*t;
   if(t<1.)dk=max(dk,smoothstep(1.05,.35,abs(x-xs)*mix(1.,1.7,t)));
   if(k>1){vec2 c=vec2((i+.5+(a-.5)*.9)*n+(b-.5)*7.,H1);float r=(k==2?2.2:3.7)*(.7+.5*a);vec2 q=(vec2(x,u)-c)/r;q.y*=1.25;float v=atan(q.y,q.x),l=length(q),m=smoothstep(1.2,.75,l+.16*abs(sin(v*2.5+a*5.)));if(m>.02){dk=max(dk,m);R=max(R,m);G=mix(G,clamp(.62+.30*q.y,0.,1.),m);B=a*.5+b*.5;}}}}
  A=dk;if(R<.02)G=.28;}
 o=vec4(R,G,B,A);}`;
const STRIPS = 16,
  STRIPS_PER_FRAME = 2;
let bakeFb = null,
  bakeProg = null,
  bakeStrip = 0;
export function init() {
  const t = gl.createTexture();
  bakeFb = gl.createFramebuffer();
  bakeProg = null;
  bakeStrip = 0;
  gl.activeTexture(gl.TEXTURE0 + 10);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, PB, PD);
  for (const [a, b] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT],
    [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT],
  ])
    gl.texParameteri(
      gl.TEXTURE_2D,
      a,
      b,
    ); /* a high hill is deeper than the plate. There the meadow goes on as its own mirror image, not as stretched stripes */
  gl.bindFramebuffer(gl.FRAMEBUFFER, bakeFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.viewport(0, 0, PB, PD);
  gl.clearColor(0, 0.16, 0.5, 0.5);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
/** Bakes the plate a few strips per frame from the start, so no single frame is long enough to upset a slow GPU.
    It holds the everyday grass as well as the flowers, so every day needs it */
export function update(sync = false) {
  if (!gl || !bakeFb || bakeStrip >= STRIPS) return;
  if (!bakeProg) bakeProg = prog(QUAD, MEADOW);
  gl.bindFramebuffer(gl.FRAMEBUFFER, bakeFb);
  gl.viewport(0, 0, PB, PD);
  gl.disable(gl.BLEND);
  bakeProg({});
  gl.enable(gl.SCISSOR_TEST);
  const end = sync ? STRIPS : Math.min(STRIPS, bakeStrip + STRIPS_PER_FRAME);
  for (let i = bakeStrip; i < end; i++) {
    gl.scissor((PB * i) / STRIPS, 0, PB / STRIPS, PD);
    quad();
  }
  bakeStrip = end;
  gl.disable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (bakeStrip >= STRIPS) {
    gl.deleteFramebuffer(bakeFb);
    bakeFb = null;
    bakeProg = null;
  } else gl.flush();
}
/* lookup: x 0-1 and the depth below the edge in picture heights */
export const READ = `uniform sampler2D uMeadowPlate;
vec2 pl(float x,float dp){return vec2(x,(${(PD - OP).toFixed(1)}-dp*1080.)/${PD.toFixed(1)});}\n`;
