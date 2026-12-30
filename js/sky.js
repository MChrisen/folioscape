// The sky and the everyday coast. Builds directly on the first draft.
import { gl, HEAD, QUAD, NOISE, DITHER, prog, progSoon, quad, target, viewSize } from './gl.js';
import { BANK, NB, init as bankInit, drawBanks } from './clouds.js';
import * as cumulus from './cumulus.js';
import * as special from './special.js';
import { plus } from './plus.js';
import { minus } from './minus.js';
import { NH } from './data.js';
import * as season from './season.js';
import * as theme from './themes/index.js';
import * as plate from './meadow.js';
/* uUp and uDown are the day's result: 0 at 0%, 1 at +5% or -5%. Only one of them is above zero at a time */
const MOOD = 'uniform float uUp,uDown;\n';
/* the day's only light: a glow like the one before sunrise. Widest and strongest down at the horizon, with no centre, edge or disc */
export const GLOW = `float glow(vec2 uv,vec2 s){float x=(uv.x-s.x)*1.778,h=max(0.,uv.y-s.y);x*=x;return exp(-x*1.7-h*(2.2+h*18.))*.68+exp(-x*6.-h*(7.5+h*10.))*.52;}\n`;
const SKY = () =>
  HEAD +
  NOISE +
  MOOD +
  GLOW +
  BANK +
  cumulus.READ +
  `out vec4 o;uniform vec2 uRes,uSun;uniform vec3 uTop,uMid,uHor,uGlowC,uLit,uDark;uniform float uT,uGlow,uH,uCumulusFade,uThemeSum;uniform vec3 uTextArea;uniform sampler2D uProf;float gFree=1.;
${theme.DECLARE()}${theme.code('sky')}
${special.SKY}${plus.sky}${minus.sky}
void main(){vec2 uv=gl_FragCoord.xy/uRes;float y=max(0.,(uv.y-uH)/(1.-uH));
vec3 c=mix(uHor,uMid,smoothstep(0.,.44,y));const vec3 LU=vec3(.30,.59,.11);float mt=smoothstep(.11,.82,y),ma=mix(length(c-dot(c,LU)),length(uTop-dot(uTop,LU)),mt);c=mix(c,uTop,mt);/* the dark top reaches down behind the text, so that white can be read */
{vec3 m=vec3(dot(c,LU));c=max(m+(c-m)*mix(1.,clamp(ma/max(length(c-m),.01),1.,2.),.75*smoothstep(.2,.4,uH)),0.);}/* pink and blue turn muddy in the middle: give the mix back the saturation it has lost (weekdays only) */
float g=glow(uv,uSun);c=mix(c,uGlowC,(1.-exp(-g*uGlow*1.9))*.86);
float on=0.;/* the weekend sky is completely clear */
/* rays: how much of the way in to the light is free of cloud */
gFree=1.;if(uCloudsOn>.5&&uUp>.5){float a=0.,j=h(gl_FragCoord.xy);vec2 m=vec2(uSun.x,uH+.16);for(int i=0;i<12;i++){vec2 q=mix(uv,m,(float(i)+j)/12.);a+=1.-cloudAt(q).a;}gFree=a/12.;gFree*=gFree;}
if(uUp>.001)c=plusSky(c,uv,y,on);c=rainbow(c,uv);
if(uCloudsOn>.5){vec4 k=cloudAt(uv);k*=uCumulusFade*smoothstep(-.0060,-.0015,uv.y-uH-texture(uProf,vec2(clamp(uv.x,.0005,.9995),.5/8.)).x);/* the cloud ends behind the farthest ridge, because the ranges take their haze from the sky here */if(k.a>0.){float te=max(smoothstep(.50,.455,uv.x)*smoothstep(.640,.675,uv.y),smoothstep(.755,.790,uv.x)*smoothstep(uTextArea.x-.022,uTextArea.x+.008,uv.y));/* behind text the cloud is dimmed */
 vec3 kc=k.rgb/max(k.a,.001);float ly=dot(kc,vec3(.2126,.7152,.0722)),f=1./sqrt(1.+pow(ly/.40,2.));kc=mix(kc,mix(kc*f,uMid*.8*ly*f/max(dot(uMid,vec3(.2126,.7152,.0722)),.05),.5),te);{float X=(uv.x-uSun.x)*1.778;kc=mix(kc,mix(uHor,uGlowC,.55),smoothstep(.668,.572,uv.y)*smoothstep(.55,1.,uUp)*(.25+.45*exp(-X*X*3.)));}/* the foot stands in warm haze */c=mix(c,kc,k.a);on=max(on,k.a);}}if(uDown>.001)c=minusSky(c,uv,y,on);
${theme.call('sky', 'c', 'c,uv')}
/* if there are more lines below the clock, the sky behind them must not get lighter than white text can carry */
if(uTextArea.y+uThemeSum>.001){float rows=uTextArea.y*smoothstep(uTextArea.z-.095,uTextArea.z-.005,uv.x)*smoothstep(uTextArea.x-.070,uTextArea.x-.005,uv.y);
 float result=min(uThemeSum,1.)*smoothstep(.62,.45,uv.x)*smoothstep(.580,.665,uv.y);/* and behind the day's result, in a company's own light */
 const vec3 LUM=vec3(.2126,.7152,.0722);float ly=dot(c,LUM),o=max(ly-.33,0.),calm=min(ly,.33)+.10*(1.-exp(-o/.10));
 /* what is far too bright there (a white cloud) thins out into the colour of the sky; it does not turn dirty */
 vec3 sky=uMid*calm/max(dot(uMid,LUM),.05);c=mix(c,mix(c*calm/max(ly,.001),sky,.75*smoothstep(.02,.35,o)),max(rows,result));}
o=vec4(c,on);}`;
export const STARS = `uniform float uStar,uT;float stars(vec2 uv,float clear){if(uStar<.01)return 0.;vec2 g=uv*vec2(176.,99.),id=floor(g),f=fract(g)-.5;float r=h(id);if(r<.962)return 0.;vec2 q=(vec2(h(id+3.1),h(id+7.7))-.5)*.6;return uStar*clear*smoothstep(.05+(r-.962)*3.4,0.,length(f-q))*(.55+.45*sin(uT*(.6+h(id+1.)*1.6)+r*999.));}\n`;
/* ---- the profile: everything that depends only on x (ranges, soil layers, the grain of the coast) is computed once per column and not per pixel ----
   row 0-1: the edges of the ranges above the horizon, the grain of the coast and the day's curve without jags · 2-3: the same without jags, for the haze · 4-5: the edges of the soil layers · 6-7: the tone of the layers */
const PW = 1920,
  PH = 8;
const PROFILE =
  HEAD +
  NOISE +
  `out vec4 o;uniform sampler2D uDay;uniform float uCut[9],uVegetation;
float cv(float t,int r){float f=clamp(t,0.,1.)*276.;int i=int(f);return mix(texelFetch(uDay,ivec2(i,r),0).r,texelFetch(uDay,ivec2(min(i+1,276),r),0).r,fract(f));}
/* the ridge is round (cubic) and not straight segments, and the jags are damped with distance: 28% at the back, 85% at the front. */
float cvb(float t,int r){float f=clamp(t,0.,1.)*276.,u=fract(f),q=1.-u;int i=int(f);
return(q*q*q*texelFetch(uDay,ivec2(max(i-1,0),r),0).r+(3.*u*u*u-6.*u*u+4.)*texelFetch(uDay,ivec2(i,r),0).r+(3.*q*q*q-6.*q*q+4.)*texelFetch(uDay,ivec2(min(i+1,276),r),0).r+u*u*u*texelFetch(uDay,ivec2(min(i+2,276),r),0).r)/6.;}
float start(float x){return .5*(x+.08+sqrt((x-.08)*(x-.08)+.0009));}/* the day's first points all lie near zero and gave a dip at the left edge: the curve is kept calm there. From about x=.15 the time is the same as in the coast */
/* the height of the range is the day's curve. Large swings are compressed, so that even a bad day stays above water */
float CREST(float f,float v){return .172-.0325*f+.046*tanh(v/2.1);}
/* spruces: each tree is a point with a jagged side. Dense stands and open stretches alternate, and the trees get smaller with distance */
float forest(float x,float s,float n,float H,float density){float r=0.;for(int j=-2;j<=2;j++){float i=floor(x*n)+float(j),a=h(vec2(i,s)),b=h(vec2(i+31.,s+3.));float hh=H*(.38+.62*b*b),w=hh*${(1080 / 1920).toFixed(5)}*(.20+.10*a),d=abs(x-(i+.5+(a-.5)*.9)/n)/w;if(d<1.)r=max(r,hh*(pow(1.-d,1.15)+.10*(h(vec2(floor(x*1920.),i))-.5)*(1.-d)));}
return max(r,0.)*smoothstep(density,density+.16,vn(vec2(x*7.+s,s*3.+.5))*.72+vn(vec2(x*23.+s,s*5.+.5))*.28);}
float crest(float x,int k){float f=float(k),a=.28+.1425*f,t=start(x),s=0.,g=0.;
for(int j=-7;j<=7;j++){float w=exp(-float(j*j)*.05);s+=w*cv(t+float(j)*.0036,k);g+=w;}
return CREST(f,mix(s/g,cvb(t,k),a))+(vn(vec2(x*34.+f*7.,f))-.5)*.004*a+(vn(vec2(x*6.+f*3.,f+4.))-.5)*.016+uVegetation*(k==4?forest(x,3.,330.,.0165,.40):k==3?forest(x,8.,520.,.0098,.38):k==2?forest(x,5.,760.,.0052,.36):0.);}
float crestSoft(float x,int k){float f=float(k);return CREST(f,cv(start(x),k))+(vn(vec2(x*34.+f*7.,f))-.5)*.004*(.28+.1425*f)+(vn(vec2(x*6.+f*3.,f+4.))-.5)*.016;}/* cheap version: soften smooths it out by itself */
float soften(float x,int k){float s=0.;for(int j=-4;j<=4;j++)s+=crestSoft(x+float(j)*.016,k)*(5.-abs(float(j)));return s/25.;}
/* terrain down to the coast: used when the land lies high */
float terr(float x){return(vn(vec2(x*23.,31.))-.5)*.016+(vn(vec2(x*57.,37.))-.5)*.007+(vn(vec2(x*131.,41.))-.5)*.0026;}
float layer(float x,int i){float f=float(i);return uCut[i+1]+(vn(vec2(x*3.1+f*3.7,f))-.5)*.082+(vn(vec2(x*11.+f*5.1,f+9.))-.5)*.022;}
float tone(float x,int i){float f=float(i);return .21*smoothstep(.05,.62,vn(vec2(x*2.1+f*6.3,f*1.9)));}/* some edges merge completely with the ground */
void main(){float x=gl_FragCoord.x/${PW}.;int r=int(gl_FragCoord.y);
if(r==0)o=vec4(crest(x,0),crest(x,1),crest(x,2),crest(x,3));else if(r==1){float s=0.;for(int j=-5;j<=5;j++)s+=cv(x+float(j)*.006,5)*(6.-abs(float(j)));o=vec4(crest(x,4),(vn(vec2(x*110.,2.))-.5)*.0035,s/36.,terr(x));}
else if(r==2)o=vec4(soften(x,0),soften(x,1),soften(x,2),soften(x,3));else if(r==3)o=vec4(soften(x,4),0.,0.,0.);
else if(r==4)o=vec4(layer(x,0),layer(x,1),layer(x,2),layer(x,3));else if(r==5)o=vec4(layer(x,4),layer(x,5),layer(x,6),2.);
else if(r==6)o=vec4(tone(x,0),tone(x,1),tone(x,2),tone(x,3));else o=vec4(tone(x,4),tone(x,5),tone(x,6),tone(x,7));}`;
/* the hook `front`: a theme's own landscape in front of all five ridges, for the pixels it covers. It takes (vec4 F,vec2 uv,a,g) and returns colour and coverage. Where it covers fully,
   nothing behind it is worked out. Visitors from the themes after it (their `back`) stand on it and not behind it. Without such a theme every piece is empty, and the shader is the same
   as if the hook were not here */
const front = () => {
  const k = theme.call('front', 'F', 'F,u0');
  if (!k) return { code: '', first: '', over: '' };
  const n = theme.THEMES.findLastIndex((t) => t.glsl?.front) + 1,
    on = (v) => theme.call('behind', v, v + ',u0', n);
  return {
    code: theme.code('front'),
    first: `vec4 F=vec4(0.);${k}if(F.a>.998){if(uDown>.001){mC=s.rgb;mA=s.a;mK=1.;}vec3 q=F.rgb;${on('q')}return q;}`,
    over: `if(F.a>.004){c=mix(c,F.rgb,F.a);vec3 q=c;${on('q')}c=mix(c,q,F.a);}`,
  };
};
const COAST = () => {
  const F = front();
  return (
    HEAD +
    NOISE +
    MOOD +
    STARS +
    GLOW +
    `out vec4 o;uniform float uVegetation;uniform sampler2D uSky,uDay,uProf;uniform vec2 uRes,uSun;uniform vec3 uHor,uGlowC,uLand,uFar;uniform float uSpark,uChop,uBell,uClose,uSunk,uNow,uDrop,uH,uStrata,uGlow,uFade;uniform vec2 uMan;uniform float uWind,uThemeSum,uThemeCovers;/* the general earnings day: a level lake or plain between the far and the near ridges. x: its height over the horizon, y: how far the two near ridges sink, z: ripple */uniform vec3 uLake;float gLake=0.;/* the ripple of the lake at this point */uniform vec3 uMistColour;uniform float uCrest[5],uContribution[8];
float cv(float t,int r){float f=clamp(t,0.,1.)*276.;int i=int(f);return mix(texelFetch(uDay,ivec2(i,r),0).r,texelFetch(uDay,ivec2(min(i+1,276),r),0).r,fract(f));}
float lift(float v){return .066*v/(1.+abs(v)*.26);}/* the same formula as in man.js */
vec4 P(float x,int r){return texture(uProf,vec2(x,(float(r)+.5)/${PH}.));}
${plate.READ}${special.COAST.replace('/* the fog', 'uniform vec3 uStormStripe,uStormLight;\n/* the fog')}${plus.coast}${minus.coast.replace('uniform vec3 uStormStripe,uStormLight,uFlashColour;', 'uniform vec3 uFlashColour;')}${season.COAST}
${theme.DECLARE()}
${theme.code('behind')}${F.code}${theme.code('water')}${theme.code('land')}${theme.code('air')}
/* bl: how soft the edges are. Sharp in the air, blurred in the water */
vec3 scene(vec2 uv,float bl){vec2 u0=uv;bool lake=uLake.x>.002&&uv.y<uH+uLake.x;if(lake){float q=uH+uLake.x-uv.y;uv.y+=2.*q;float z=1./(q+.022),w=vn(vec2(uv.x*z*.5+uT*.05,z*2.1+uT*.10))-.5;uv+=vec2(.10,.30)*w*uLake.z*min(q,.05);gLake=w;}/* the lake: everything far away is seen as its reflection */
vec4 s=texture(uSky,uv);${F.first}vec3 c=s.rgb;c+=stars(uv,1.-s.a)*smoothstep(uH,.72,uv.y);
if(uv.y>uH+.225){if(uThemeSum>.004){${theme.call('behind', 'c', 'c,uv')}}${F.over}return c;}
if(uThemeCovers>.998)return c;/* the theme draws everything behind the land itself (covers), e.g. Palantir and Anthropic */
float x=clamp(uv.x,.0005,.9995),yy=uv.y-uH,sk=0.;vec4 a=P(x,0),b=P(x,2);float a4=P(x,1).x,b4=P(x,3).x;
/* a ridge covers everything behind it, so the drawing starts at the nearest ridge that hides the rest */
int k0=0;{float y0=u0.y-uH;if(a4-.55*uLake.y-y0>bl)k0=4;else if(a[3]-uLake.y-y0>bl+.00055)k0=3;else if(a[2]-yy>bl+.0011)k0=2;else if(a[1]-yy>bl+.00165)k0=1;if(k0>0&&uDown>.001){mC=s.rgb;mA=s.a;mK=1.;}/* what minusRidge would have noted at the first ridge */if(k0>2){uv=u0;yy=y0;}}
/* the glow fills the haze between the ranges and draws their edges */
float gx=(uv.x-uSun.x)*1.778;gx=exp(-gx*gx*2.2);float gl=1.-exp(-gx*uGlow*1.5);vec3 haze=mix(uHor,uGlowC,gl*.62);
/* the five previous trading days as ranges in haze */
for(int k=k0;k<5;k++){if(k==3&&k0<3){uv=u0;yy=uv.y-uH;${theme.call('behind', 'c', 'c,uv')}}float f=float(k);if(k>2)sk=uLake.y*(k==3?1.:.55);float d=(k<4?a[k]:a4)-sk-yy,bk=bl+.00055*(4.-f);if(d<-bk)continue;/* aerial perspective: the edge is softest at the back */float ds=(k<4?b[k]:b4)-sk-yy;
vec3 air=mix(s.rgb,haze,.30+.10*f);vec3 t=mix(air,uFar,.16+.17*f);t=mix(t,mix(t,haze,.70),smoothstep(-.01,.085-.006*f,ds)*(.55+.62*vn(vec2(x*(3.1+f*.6)-uT*.008+f*5.,f*2.7+uT*.004))));
t+=uGlowC*exp(-max(d,0.)*190.)*(gl*.030*f+uCrest[k]*(.05+.10*gl)*(.55+.45*uGlow)*(1.-uDown));/* a range with a light crest ended the day in the plus */
float win=uSeason.x*uVegetation*(1.-smoothstep(.35,.80,uUp));if(win>.01){float cap=exp(-max(d,0.)*mix(44.,78.,f*.25))*(.55+.45*vn(vec2(x*(18.+f*5.)+f*3.1,f*4.7)));vec3 snowC=mix(mix(uFar,uHor,.58),mix(uHor,vec3(1.),.34),(.35+.65*gl)*(.4+.6*uSeasonStrength));t=mix(t,snowC,cap*win*(.22+.24*f*.25)*(1.-.55*uDown));}/* winter snow-dusted ridge crests */
if(k>=3&&uSeason.w>.01){float aut=uSeason.w*uSeasonStrength*uVegetation*(1.-.45*uDown),belt=exp(-max(d,0.)*mix(22.,34.,f-3.))*(.55+.45*vn(vec2(x*(14.+f*3.)+f*2.3,f*5.1)));vec3 cop=mix(vec3(.58,.29,.14),mix(uHor,vec3(.82,.48,.22),.55),.42+.32*gl);t=mix(t,mix(t,cop,.62),belt*aut*(k==4?.36:.26));}/* autumn copper haze on tree-lined ridges */
if(uUp>.001)t=plusRidge(t,uv,d,f);if(uDown>.001)t=minusRidge(t,uv,d,f);c=mix(c,t,smoothstep(-bk,bk,d));}${F.over}return c;}
void main(){vec2 uv=gl_FragCoord.xy/uRes;vec3 c=uLand;float H=uH;
/* e: the distance to right now. The land runs all the way to the right edge, and the layers go with it */
float v=cv(uv.x,5),e=uv.x-uNow,e1=max(e,0.);
vec4 kp=P(uv.x,1);float lv=lift(v),kn=1.-smoothstep(-.02,.05,e),y0=lv+kp.y*kn+kp.w*.35*smoothstep(.03,.14,lv);y0=mix(y0,lift(kp.z)+kp.w*.35,smoothstep(.04,.13,lv)*.8*exp(-e*e*900.));/* high land gets a rounded shoulder at right now */
y0=mix(y0,lift(kp.z),.7*uSunk);/* the water blurs the jags */
/* after right now the day has not been written yet. The land carries on all the way to the edge as calm hills that slope down towards yesterday's close, or below it when the day is in the minus */
float now=e1/.105,nf=(1.+now)*exp(-now),hill=(vn(vec2(uv.x*4.7+2.,53.))-.5)*.040+(vn(vec2(uv.x*11.3+7.,57.))-.5)*.014;
float goal=mix(max(lv,0.)*.36+.016+hill*(.55+2.2*max(lv,0.)),lv-.062+hill*.9,uSunk);y0=mix(goal+kp.w*mix(.5,1.,uSunk),y0,nf);
y0=mix(y0,uMan.y,exp(-pow((uv.x-uMan.x)*62.,2.)));/* a small level patch for the man to stand on */
float yc=H+y0-uDrop,dp=yc-uv.y;
float g1=exp(-e*e*(e<0.?30.:900.)),g2=exp(-e*e*(e<0.?26.:120.));/* the light gathers in towards right now and lets go just after */
float large=smoothstep(.55,1.,uUp);vec3 lc0=mix(mix(uGlowC,vec3(1.,.97,.92),.24*(1.-large)),mix(uGlowC,uHor,.35),uSunk);lc0=mix(lc0,lc0*lc0,.45*large);/* the light of the edge: the glow's own colour, a shade lighter */
/* what lies hidden under land is not computed; scene() is called once to keep ANGLE/FXC HLSL size halved on Windows */
if(dp<.006||uSunk>.01){
float d=0.,w=0.;vec2 suv=uv;float sbl=.0008;
if(uv.y<=H){d=H-uv.y;float z=1./(d+.045);w=vn(vec2(uv.x*z*1.7+uT*.10,z*5.+uT*.42))*.6+vn(vec2(uv.x*z*4.-uT*.16,z*11.+uT*.6))*.4-.5;
w*=uChop*(.25+.75*smoothstep(0.,.07,d));suv=vec2(uv.x+w*.024*(.3+d*3.),H+d*.9+w*.045*min(1.,d*8.));sbl=.0015+.10*min(d,.25);}
c=scene(suv,sbl);
if(uv.y<=H){c=mix(c*(.92-.30*d),mix(uLand,uFar,.42),smoothstep(.0,.27,d)*.72)+w*.040*uHor;
/* a quiet, broken gleam on the water below the glow */
float bx=(uv.x-uSun.x)*1.778;c+=uGlowC*exp(-bx*bx*(5.+d*10.))*smoothstep(-.10,.30,w)*exp(-d*7.)*smoothstep(0.,.02,d)*.22*uGlow;
/* subtle short-lived rain rings on sunken water */
if(uDown>.27&&uv.y<H&&dp<0.&&uSpecial.w<.99){float rings=0.,rw=smoothstep(.27,.62,uDown)*(1.-uSpecial.w)*smoothstep(0.,.025,d)*smoothstep(.38,.08,d);
 for(int li=0;li<2;li++){float fl=float(li),sc=li==0?10.5:17.,cyc0=li==0?1.8:1.4;vec2 gp=vec2(uv.x*1.778,d*3.8)*sc+vec2(fl*4.3,fl*7.1),id=floor(gp),fr=fract(gp)-.5;
  float sd=h(id+fl*37.3);if(sd<.45)continue;float cyc=cyc0+1.1*h(id+11.7),ph=fract(uT/cyc+sd*7.3);vec2 cen=(vec2(h(id+3.1),h(id+9.7))-.5)*.24;
  float rad=length(fr-cen),r0=ph*.36,life=smoothstep(0.,.08,ph)*pow(1.-ph,1.8);
  rings+=(exp(-pow((rad-r0)*34.,2.))+.45*exp(-pow((rad-r0*.62)*42.,2.))*smoothstep(.15,.4,ph))*life*smoothstep(.38,.30,rad)*(li==0?1.:.72);}
 c+=mix(uHor,uStormStripe,.55)*rings*rw*.16;}${theme.call('water', 'c', 'c,uv')}}}
float in_=smoothstep(-.0009,.0009,dp);
/* grass along the edge: blade by blade, bent by the wind, in tufts. It is part of the land and gets the same colour as the edge beneath it */
float gt=0.;{float gh=-dp;if(uVegetation>.02&&gh>-.002&&gh<.0175*uVegetation){float g=0.;for(int k=0;k<3;k++){float K=float(k),n=k==0?780.:k==1?640.:520.,X=uv.x*n;for(int j=-2;j<=2;j++){float i=floor(X)+float(j),a=h(vec2(i,4.+K)),b=h(vec2(i+17.,9.+K));
 float tue=smoothstep(.30,.78,vn(vec2(i/n*27.,61.+K*3.))),H1=(k==0?.0042:k==1?.0080:.0122)*(.30+.70*b*b)*(.22+.78*tue)*(k==2?step(.38,a):1.);float t=clamp(gh/H1,0.,1.);if(gh>H1)continue;
 float bl=(a-.5)*1.8+uWind*(.7+.4*sin(uT*(1.3+uWind*.9)+i/n*38.+b*1.6))*(k==0?1.:2.1),dx=abs(X-(i+.5+(b-.5)*.9)-bl*t*t);g=max(g,smoothstep(.62,.18,dx/(.98-.90*sqrt(t)))*uVegetation);gt=max(gt,t*step(dx,.5));}}
 in_=max(in_,g);}}
float rim=mix(.20,1.,smoothstep(.05,.55,uGlow)),sp=uSpark*rim;
if(in_>0.){dp=max(dp,0.);vec3 L=mix(uLand*1.75+uHor*.15,uLand,smoothstep(0.,.19,dp));
 if(uStrata>.01){/* one soil layer per stock: the thickness is its share. The layer lights up when the price moves */
  float s=1.-dp/(yc+uDrop-(H-.236));/* 0 = the bottom, 1 = the surface. Neighbouring layers share exactly the same edge */
  float tone=0.,lo=0.,seam=0.;vec4 k0=P(uv.x,4),k1=P(uv.x,5),n0=P(uv.x,6),n1=P(uv.x,7);
  for(int i=0;i<${NH};i++){float hi=i==${NH - 1}?2.:i<4?k0[i]:k1[i-4];
   float in2=(i==0?1.:smoothstep(lo-.005,lo+.005,s))*(1.-smoothstep(hi-.005,hi+.005,s));
   float top=i==${NH - 1}?1.:hi,th=top-max(lo,0.);
   if(in2>0.){float d=clamp((top-s)/max(th,.02),0.,1.);tone+=in2*(mix(.24,.66,clamp(s,0.,1.))+uContribution[i]*.20+d*d*(i<4?n0[i]:n1[i-4]));}
   if(uUp>.55&&i<${NH - 1})seam+=exp(-abs(s-hi)*mix(150.,60.,s))*step(.03,hi);
   lo=hi;}
  /* stones and sediments: fine stripes that follow the layers, and a few coarser bands */
  float grain=(vn(vec2(uv.x*46.,s*74.))-.5)*.55+(vn(vec2(uv.x*150.+s*20.,s*210.))-.5)*.40+(vn(vec2(uv.x*430.,s*300.+9.))-.5)*.30;tone+=grain*.115*smoothstep(.02,.4,s);
  vec3 S=mix(uLand,mix(uLand*1.35,mix(uHor,uFar,.62),.46),clamp(tone,0.,1.));
  L=mix(L,mix(uLand,S,smoothstep(-.04,.34,s)),uStrata);
  if(seam>0.)L+=uGlowC*min(seam,1.)*.19*smoothstep(.55,1.,uUp)*exp(-e*e*(e<0.?5.:30.))*smoothstep(.12,.45,s);/* on the really big days the light runs in between the layers */}
 /* the glow falls in over the edge and down into the ground; damped at low uGlow so dark storms never get a spotlight */
 float hush=1.-.10*uSunk,su=uSunk*rim;vec3 lc=lc0;float p=max(dp,0.);
 float ps=max(0.,H+lift(kp.z)-uDrop-uv.y+.003);/* the gleam follows the curve without jags, so that it does not get stripes */
 float edge=exp(-p*(620.-340.*g1))*(.18+.80*g1)+exp(-ps*mix(70.,38.,su))*(.28+.24*su)*g1;
 L=mix(L,lc,clamp(edge*hush*sp*1.25,0.,.94)*(1.-.22*large))+lc*exp(-ps*15.)*.10*g2*sp;
 /* below yesterday's close the land lies under the surface of the sea */
 float sea=uSunk*smoothstep(H+.001,H-.004,uv.y);L=mix(L,mix(L,mix(c,uHor*.35+uFar*.35,.65),.20)+uHor*(vn(vec2(uv.x*60.+uT*.3,uv.y*150.-uT*.2))-.5)*.05*exp(-dp*14.),sea);if(uUp>.001){/* above yesterday's close the land is light and lets the light through. Below it, it lies in shadow. The boundary is the close itself */
  float hh=max(yc-H,.010),tt=clamp((uv.y-H)/hh,0.,1.),st=smoothstep(0.,.75,sqrt(uUp)),x2=e*1.778,nr=exp(-x2*x2*(e<0.?1.1:3.));
  float al=smoothstep(-.0065,.0065,uv.y-H+(vn(vec2(uv.x*9.,71.))-.5)*.006)*mix(.12+.10*st,.42+.40*st,tt*sqrt(tt))*(e<0.?1.:mix(1.,.45,smoothstep(0.,.26,e)));
  vec3 ly=mix(uMistColour,uGlowC,nr*tt*tt*(.25+.55*st));ly*=.86+.28*dot(L,vec3(.33))/max(dot(uLand,vec3(.33)),.02)*.35;ly*=mix(.72,1.,smoothstep(.55,1.,uUp));/* the white is saved for the big days */
  L=mix(L,min(ly,vec3(1.)),al*smoothstep(0.,.05,uUp));L=plusLand(L,uv,dp);}
 if(uVegetation>.01)L=seasonLand(L,uv,dp,e);if(uVegetation>.01)L=meadowLand(L,uv,dp,yc,e,lc0);if(uDown>.001)L=minusLand(L,uv,dp);
 ${theme.call('land', 'L', 'L,uv,dp')}
 if(uSpecial.w>.004){float sn=exp(-max(0.,ps-.004)*(70.+60.*vn(vec2(uv.x*31.,83.))))*uSpecial.w;L=mix(L,mix(mix(uHor,vec3(1.),.42),L,.12),sn*.66);}
 L=mix(L,mix(mix(uLand*1.1,uLeaf*.9,uMeadow*.9),L,.45),smoothstep(0.,.45,gt)*(1.-.75*g1));L=mix(L,lc0,gt*gt*g2*.55*sp);/* the tips catch the light */
 /* written day (left of man) vs unwritten future (right of man): a whisper-thin cool silver veil over the unwritten hills */
 float fut=smoothstep(.01,.14,e)*(1.-uThemeCovers);
 if(fut>.001){float fl=dot(L,vec3(.2126,.7152,.0722)),hLum=dot(uHor,vec3(.2126,.7152,.0722));
  vec3 coolVeil=mix(uHor,uFar,.35)*vec3(.95,.99,1.06)+vec3(.02,.03,.045)*smoothstep(.15,.65,hLum);
  L=mix(L,vec3(fl),fut*.14*(1.-.5*uSunk));
  float veilA=fut*mix(.15,.04,smoothstep(.0,.22,dp))*(.45+.55*rim)*(1.-.35*uDown);
  L=mix(L,mix(L,coolVeil,.55),veilA);}
 else{float past=smoothstep(.02,-.12,e)*(1.-uThemeCovers);L+=uGlowC*.008*rim*exp(-dp*18.)*past*(1.-uDown);}
 c=mix(c,L,in_);dp=yc-uv.y;}
/* the air just above the edge lifts a little where the day has got to */
c+=lc0*(exp(-abs(dp)*34.)*.13+exp(-abs(dp)*90.)*.16*uSunk*rim*smoothstep(-.06,.06,-dp+.03))*g2*sp;
if(uBell>0.){/* the exchange opens: the glow spreads along the horizon in towards right now, lifts the whole morning and settles */
 float b=smoothstep(0.,.62,uBell),r=(1.-b)*1.05,a=abs(e)-r;float bg=smoothstep(-.42,0.,-abs(a))*smoothstep(0.,.10,uBell)*smoothstep(.80,.50,uBell);
 float op=smoothstep(.35,.66,uBell)*smoothstep(1.,.66,uBell),h=uv.y-max(yc,H);
 float k=bg*(exp(-abs(h)*48.)*.16+exp(-abs(h)*300.)*.20)+op*glow(vec2(uv.x,H+abs(uv.y-H)),vec2(uNow,H))*(h>0.?.72:.20);c=mix(c,mix(lc0,vec3(1.,.98,.94),.35),min(k*1.15,.85));}
if(uClose>0.){/* market close: a calm 8-second exhale — the horizon glow gently swells around right now and widens softly into evening */
 float env=smoothstep(0.,.32,uClose)*smoothstep(1.,.22,uClose),ex=exp(-e*e*mix(5.5,.85,smoothstep(0.,1.,uClose))),hh=uv.y-max(yc,H);
 float band=exp(-abs(hh)*mix(16.,28.,uClose))*(hh>0.?.22:.07)+exp(-abs(hh)*95.)*.08;
 c=mix(c,mix(lc0,uHor,.35),min(env*ex*band*(.55+.45*rim),.28));}
if(uSpecial.z>.004&&dp<0.)c=waterspout(c,uv);c=fogLayer(c,uv,yc);if(uSpecial.w>.004){float a=max(smoothstep(.12,.40,uDown),uChristmas*.62)*uSpecial.w;if(a>.004)c=mix(c,mix(uHor,vec3(1.),.72),min(snow(uv),1.)*a*.80);}if(uSeason.w>.05)c=seasonAir(c,uv);if(uUp>.001)c=plusAir(c,uv,yc);if(uDown>.001)c=minusAir(c,uv,yc);
${theme.call('air', 'c', 'c,uv,yc')}
c=mix(uLand,c,smoothstep(.12,.30,uv.y)*.94+.06*smoothstep(0.,.13,uv.y));
/* like a photograph: the corners fall off slightly, and a fine grain lies over everything */
{vec2 q=uv-.5;c*=1.-.30*smoothstep(.12,.62,dot(q,q)*1.15);c+=(h(gl_FragCoord.xy*.731+fract(floor(uT*12.)*.137)*91.)-.5)*.014*(.4+dot(c,vec3(.33)));}
o=vec4(c+${DITHER},uFade);}`
  );
};
let S, C, B, tgt, prof;
/* also called when the demo adds the general slots */
let coming = null;
const swap = (sky, coast) => {
  S?.drop?.();
  C?.drop?.();
  S = sky;
  C = coast;
};
export function build() {
  coming?.forEach((p) => p.drop());
  coming = null;
  swap(prog(QUAD, SKY()), prog(QUAD, COAST()));
}
/* a stock comes to visit in the middle of the day: its shaders are compiled behind the scenes, and the old ones draw until they are finished */
export function buildSoon() {
  coming?.forEach((p) => p.drop());
  coming = [progSoon(QUAD, SKY()), progSoon(QUAD, COAST())];
}
export function built() {
  if (!coming) return true;
  if (!coming.every((p) => p.ready())) return false;
  swap(...coming.map((p) => p.take()));
  coming = null;
  return true;
}
export function init() {
  bankInit();
  cumulus.init();
  plate.init();
  build();
  B = prog(QUAD, PROFILE);
  tgt = target(1, 960, 540, { float: false });
  prof = target(3, PW, PH, { float: true });
}
export function drawSky(u) {
  if (u.uBase) drawBanks(u);
  if (u.cumulus) u = { ...u, ...cumulus.update(u.cumulus, u.uT, u.atOnce, u.tempo, u.sync) };
  plate.update(u.sync);
  gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.f);
  gl.viewport(0, 0, tgt.w, tgt.h);
  S({ uBank: 5, ...theme.PLATES, uProf: 3, ...u, uRes: [tgt.w, tgt.h] });
  quad();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const [vw, vh] = viewSize();
  gl.viewport(0, 0, vw, vh);
}
/* drawn before the sky, which needs to know where the farthest ridge is */
export function drawProfile(u) {
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, prof.f);
  gl.viewport(0, 0, PW, PH);
  B({ uDay: 0, uCut: u.uCut, uVegetation: u.uForest ?? 1 });
  quad();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const [vw, vh] = viewSize();
  gl.viewport(0, 0, vw, vh);
}
export function drawCoast(u) {
  const [vw, vh] = viewSize();
  gl.viewport(0, 0, vw, vh);
  C({
    ...theme.PLATES,
    uMeadowPlate: 10,
    uVegetation: 1,
    uLake: [0, 0, 0],
    uClose: 0,
    ...u,
    uSky: 1,
    uDay: 0,
    uProf: 3,
    uRes: [vw, vh],
  });
  quad();
}
