// Cloud banks: the sky's answer to the ranges. Each bank is a silhouette hanging down, with the same aerial perspective as the landscape:
// the distant ones lie low and are small, light and slow, the near ones hang high and are big, dark and faster.
// The shape is computed once per column (FORM), so that the sky only has to look it up.
import { gl, HEAD, QUAD, NOISE, prog, quad, target } from './gl.js';
export const NB = 6;
const W = 960;
const FORM =
  HEAD +
  NOISE +
  `out vec4 o;uniform float uT,uBase[${NB}],uAmp[${NB}],uCover[${NB}],uSunX,uArch,uSoftness;
/* soft bulges hanging downwards: round underneath, with narrow clefts between */
float bump(float x,float s){float t=vn(vec2(x,s))*2.-1.;return sqrt(t*t+.05);}
void main(){float x=gl_FragCoord.x/${W}.;int i=int(gl_FragCoord.y);float f=float(i),n=f/${NB - 1}.;
float fr=mix(5.2,1.25,pow(n,.75)),d=uT*mix(.0016,.0060,n),X=(x+d)*fr+f*17.3,A=uAmp[i];
float large=vn(vec2(X*.55,f*3.1+.5))-.5,longWave=vn(vec2(X*1.35,f*5.7+2.5))-.5;
float b1=bump(X*2.7+large*.9,f*7.3+4.5),b2=bump(X*6.9+longWave*1.3,f*9.1+7.5),b3=bump(X*16.+b1,f*4.3+1.5);
/* the bulges gather in clusters, so that the edge alternates between long, smooth stretches and heavy bulges */
float kl=smoothstep(.30,.72,vn(vec2(X*.9+5.,f*2.9+8.5)));
float dx=x-uSunX,hv=uArch*exp(-dx*dx*mix(9.,4.5,n));
float op=large*1.5+longWave*.7;op=op>0.?op*.42:op;/* the edge may well hang down, but never rise into a peak: then it looks like a mountain in the air */
float e=uBase[i]+hv*mix(.55,1.,n)+A*(op-kl*(b1*.62+b2*.28+b3*.10)-.10*b2);
/* the inner fold: another row of bulges behind the edge, so that the bank gets thickness */
float e2=e+A*(.34+.55*vn(vec2(X*1.1+9.,f*6.1+3.5))-kl*(bump(X*3.6+8.,f*8.3+2.5)*.40+bump(X*8.3+3.,f*3.7+5.5)*.16));
float bl=mix(.0020,.0060,n)*uSoftness*mix(2.4,.75,kl);
o=vec4(e,e2,bl,uCover[i]*smoothstep(.0,.35,vn(vec2(X*.42+3.,f*4.9+9.5))+uCover[i]*.6));}`;
let B, t;
export function init() {
  B = prog(QUAD, FORM);
  t = target(5, W, NB);
}
export function drawBanks(u) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
  gl.viewport(0, 0, W, NB);
  B(u);
  quad();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
export const BANK = `uniform sampler2D uBank;
vec4 bk(float x,int i){return texture(uBank,vec2(x,(float(i)+.5)/${NB}.));}
`;
