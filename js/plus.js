// Up days: from clear air to almost divine light.
// Up to about +3% only the light and the colours grow. From 3.5 to 5% the sky transforms: morning and evening the cloud banks light up from below in gold and pink,
// during the day a cloud tower rises against the light (cumulus.js) with broad streaks of light and ranges like islands in a sea of light, and at night there are northern lights.
// stops: where the colours are heading at a given result in percent. Between the stops everything glides evenly. Keys that are missing are inherited from the previous stop.
// Every picture has two tones: the sky's and the light's. between: the colour halfway between · cloudDark: the darkness of the cloud · under: the underside of the cloud in the light · sea: the sea close to the viewer
// calm: how much the light stays away from the text · bank: how much the cloud banks take up · lightSea: how much the ranges sink into a sea of light
const X = {
  night: {
    between: '#5fb8a4',
    cloudDark: '#050d1e',
    under: '#9fe8cf',
    sea: '#0a2036',
    bank: 0,
    lightSea: 0.35,
    calm: 0.3,
  },
  morning: {
    between: '#e07a78',
    cloudDark: '#2a2352',
    under: '#ffc48a',
    sea: '#3a3464',
    bank: 1,
    lightSea: 0.6,
    calm: 0.3,
  },
  day: { between: '#ffd9a6', cloudDark: '#154e9e', under: '#ffe9b8', sea: '#2f6fae', bank: 0, lightSea: 0.9, calm: 0 },
  evening: {
    between: '#d8433c',
    cloudDark: '#1a1038',
    under: '#ff9c42',
    sea: '#2e1c42',
    bank: 1,
    lightSea: 0.35,
    calm: 0.3,
  },
};
/* the colours of the meadow, two per soil layer, bottom to top: from shadow to light */
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const MEADOW = {
  night: ['#23355c', '#455c8a', '#2c4e74', '#5c84a8', '#4a738e', '#88b2c4', '#8db3c4', '#dbe8ee'],
  morning: ['#6f5878', '#b0869c', '#a8697e', '#dfa2aa', '#c97e6e', '#ecc0a4', '#e8c498', '#f8edd8'],
  day: ['#4c6b53', '#8ca06e', '#8f7a4a', '#cfa968', '#b86e56', '#e0a27a', '#dfbd76', '#f7ecd0'],
  evening: ['#4c345c', '#82587c', '#874356', '#c27478', '#b2543c', '#de8a5c', '#d89b52', '#f4dc9e'],
};
const LEAF = {
  night: '#12494a',
  morning: '#54504c',
  day: '#4f7a2a',
  evening: '#4a3f22',
}; /* stems and leaves in the light of the day */
export const plus = {
  stops: {
    night: [
      [0.7, { sky: ['#061430', '#0f3252', '#3a6f86'], glow: '#cfe2e4', g: 0.55 }],
      [2, { sky: ['#06142f', '#103a5c', '#457f8e'], glow: '#cfe6e2', g: 0.72 }],
      [3.3, { sky: ['#05102a', '#123c58', '#4c8a94'], g: 0.85 }],
      [
        5,
        { sky: ['#030a22', '#0f3a52', '#58a89c'], glow: '#c8f5e0', g: 1.3, far: '#1b4f63', star: 1.6, mist: '#58b7a4' },
      ],
    ],
    morning: [
      [0.7, { sky: ['#1b4377', '#8f6b80', '#e2bda9'], glow: '#ffd2a0', g: 0.72 }],
      [2, { sky: ['#1a4180', '#9a6c8c', '#f0b99f'], glow: '#ffd294', g: 1.05 }],
      [3.3, { sky: ['#1a3a78', '#a8688a', '#f6b890'], g: 1.25 }],
      [
        5,
        {
          sky: ['#1f2a68', '#c0607c', '#ffc890'],
          glow: '#ffe6b0',
          g: 2.2,
          far: '#7a4a78',
          land: '#1c1b44',
          mist: '#f0988c',
        },
      ],
    ],
    day: [
      [0.7, { sky: ['#0c4480', '#4a88b6', '#dfe3de'], glow: '#ffe6bc', g: 0.7 }],
      [2, { sky: ['#0a4690', '#4597d2', '#eee2d2'], glow: '#ffdcae', g: 1.05 }],
      [3.3, { sky: ['#0c4c9c', '#4f9bd6', '#f6e6c6'], g: 1.25, mist: '#b9d6ea' }],
      [
        5,
        {
          sky: ['#0a3590', '#4a93e0', '#ffcf94'],
          glow: '#ffe6ac',
          g: 2.8,
          far: '#8fa8cc',
          land: '#0c3a72',
          mist: '#f0e4cb',
        },
      ],
    ],
    evening: [
      [0.7, { sky: ['#081a40', '#3a4a76', '#a8706e'], glow: '#ff8850', g: 0.95 }],
      [2, { sky: ['#0a1a48', '#4c4680', '#d07a62'], glow: '#ff9a50', g: 1.3 }],
      [3.3, { sky: ['#0c1846', '#5c3f78', '#e07c52'], g: 1.55 }],
      [
        5,
        {
          sky: ['#150f3c', '#8c2c50', '#ff8a48'],
          glow: '#ffd07a',
          g: 2.6,
          far: '#5a2444',
          land: '#120c26',
          mist: '#e0603f',
        },
      ],
    ],
  },
  chop: 0.35, // the restlessness of the water at full strength, 1 = as on a calm day
  uniforms: (T, dt, level, ctx) => {
    const t = ctx.st.time,
      x = X[t],
      E = ctx.E,
      f = Math.min(1, Math.max(0, (level - 0.66) / 0.3));
    return {
      uMeadow: f * f * (3 - 2 * f),
      uFlowers: E('meadow', MEADOW[t].flatMap(hx), dt, 1.2),
      uLeaf: E('leaf', LEAF[t], dt, 1.2),
      uPBetween: E('pb', x.between, dt),
      uPDark: E('pd', x.cloudDark, dt),
      uPUnder: E('pl', x.under, dt),
      uPSea: E('psea', x.sea, dt),
      uPNight: E('pnight', t === 'night' ? 1 : 0, dt),
      uPBank: E('pbank', x.bank, dt),
      uPLightSea: E('plightsea', x.lightSea, dt),
      uPCalm: E('pcalm', x.calm, dt),
    };
  },
  sky: `uniform float uPNight,uPBank,uPCalm;uniform vec3 uPBetween,uPDark,uPUnder;
float pV(vec2 p){return vn(p);}
/* seven broad, soft strokes of light fanning up from the rim light. Unequal in width, distance and strength, and each wanders and breathes on its own, so it never becomes a pattern */
float streaks(vec2 uv){vec2 p=vec2((uv.x-uSun.x)*1.778,uv.y-uH+.16);float a=atan(p.x,p.y),r=length(p),s=0.;
vec3 q[7]=vec3[7](vec3(-1.12,.10,.62),vec3(-.78,.13,.90),vec3(-.44,.085,.66),vec3(-.13,.13,1.),vec3(.20,.080,.72),vec3(.50,.12,.95),vec3(.90,.095,.66));
for(int i=0;i<7;i++){float f=float(i),d=(a-q[i].x-.07*sin(uT*(.011+.003*f)+f*2.4))/q[i].y;s+=q[i].z*exp(-d*d)*(.65+.35*sin(uT*(.021+.004*f)+f*4.1));}
return s*exp(-r*.80)*smoothstep(.12,.46,uv.y-uH+.02);}
vec3 plusSky(vec3 c,vec2 uv,float y,inout float on){
float k=uUp,e=uv.y-uH,sx=uv.x-uSun.x,X=sx*1.778,dg=1.-uPNight,lo=smoothstep(.62,.95,k)*dg;
/* the rim light grows: higher and wider, but always strongest down at right now, and it goes around the numbers, so the sky there keeps its own colour */
float tv=smoothstep(mix(.84,1.05,uPNight),.46,uv.x)*smoothstep(.555,.665,uv.y);
float l=exp(-X*X*mix(2.8,1.3,k)-e*e*mix(46.,mix(20.,10.,uPBank),smoothstep(.64,1.,k)))*smoothstep(0.,.72,k)*(1.-mix(.35,.92,smoothstep(.45,.85,k))*tv)*(1.-.35*uPNight);
c=mix(c,uPBetween,smoothstep(0.,.55,l)*.80);c=mix(c,uGlowC,smoothstep(.36,1.,l)*.94);
float hv=exp(-X*X*2.6-max(0.,e-.13)*13.)*smoothstep(.55,1.,k)*dg;c=mix(c,mix(uGlowC,vec3(1.),.45*uPBank),hv*mix(.58,.80,uPBank));/* the last gear: the light right down in the opening */
if(lo>.001){float bank=uPBank,calm=1.-uPCalm*max(smoothstep(.66,.47,uv.x)*smoothstep(.560,.655,uv.y),smoothstep(.62,.79,uv.x)*smoothstep(.655,.79,uv.y));/* the cloud banks, lit from below: gold at the lower edge near the light, pink further out, dark bodies. The light stands between the banks */
 float sg=streaks(uv)*lo*calm*mix(1.,gFree*1.7,1.-uPBank),m=0.;c+=uPUnder*sg*mix(.72,.75,bank)*(1.-.6*c);
 if(bank>.001)for(int i=0;i<6;i++){float f=float(i)/5.;vec4 b=bk(uv.x,i);float h=uv.y-b.x,a=smoothstep(-b.z,b.z,h)*b.w*bank;if(a<=.001)continue;
  float gap=mix(.06,.19,f),within=smoothstep(-b.z*3.,b.z*3.,uv.y-b.y),hh=max(h,0.);
  float D=exp(-X*X*mix(.55,.28,f)-max(0.,b.x-.60)*1.9),L=D*(exp(-hh*mix(34.,13.,f))*.95+exp(-hh*5.)*.38)*mix(.78,1.,within)*calm;
  vec3 body=mix(mix(uMid,uPBetween,.45),uPDark,mix(.30,1.,sqrt(f)));body=mix(body,mix(uPDark,uMid,.45),smoothstep(0.,gap*1.6,h)*.55);
  body=mix(uPDark,body,calm);vec3 q=mix(body,uPBetween,smoothstep(.05,.62,L)*.92);q=mix(q,uPUnder,smoothstep(.38,1.02,L));
  q+=uPUnder*sg*mix(.34,.06,f)*(1.-q);
  c=mix(c,q,a);m=max(m,a);}
 on=max(on,m);}
on=max(on,smoothstep(.10,.45,l)*smoothstep(0.,.3,k));/* no stars in the bright part */
if(uPNight>.01&&k>.3){/* northern lights: three curtains behind each other, the farthest lowest and faintest. A sharp lower edge that runs up into violet */
 float x=uv.x*1.778,G=smoothstep(.45,1.,k)*uPNight;
 for(int i=0;i<3;i++){float f=float(i),d=uT*(.0030+.0022*f);
  float e0=.625+.085*f+(vn(vec2(x*(1.25-.28*f)+d+f*7.,3.+f*5.))-.5)*(.13+.05*f)+(vn(vec2(x*(3.4-.6*f)-d*1.6,11.+f*3.))-.5)*.035,q=uv.y-e0;
  float fold=vn(vec2(x*(7.-1.6*f)+q*1.2+d*4.,uT*.022+f*9.)),str=vn(vec2(x*(30.-7.*f)+q*2.5+fold*2.5,uT*.05+f*4.));
  float I=smoothstep(-.022,.012,q)*exp(-max(q,0.)*(8.5-1.6*f))*(.30+.70*fold)*(.70+.30*str)*smoothstep(-.12,.30,vn(vec2(x*.8+f*3.7+d,21.)));
  c+=mix(mix(uPUnder,vec3(.20,.86,.62),.72),vec3(.50,.30,.82),smoothstep(.02,.24,q))*I*(.58+.18*f)*G*(1.-c*.7);}}
/* behind the text at the top the sky gets a soft ceiling, so white lettering can always be read. What is dimmed takes the hue of the sky, otherwise the cream turns brown */
float zo=mix(smoothstep(.60,.72,uv.y),max(smoothstep(mix(.585,.625,smoothstep(.48,.86,uv.x)),mix(.655,.80,smoothstep(.48,.80,uv.x)),uv.y)*mix(1.,.62*(1.-smoothstep(.0,.16,abs(uv.x-.64)))+smoothstep(.0,.16,abs(uv.x-.64)),uPBank),uPNight*tv),smoothstep(.45,.85,k));
const vec3 LV=vec3(.2126,.7152,.0722);float ly=dot(c,LV),lu=ly/mix(.42,.40,k),f=inversesqrt(sqrt(1.+lu*lu*lu*lu));
vec3 hc=mix(mix(uMid,uTop,.35),mix(uMid,uPBetween,.4),smoothstep(.6,1.,k)*uPBank);hc=max(mix(vec3(dot(hc,LV)),hc,1.25),0.);return mix(c,mix(c,hc*(ly/max(dot(hc,LV),.02)),smoothstep(.0,.16,1.-f)*.85*(1.-.8*uPNight))*f,zo*smoothstep(0.,.07,k)*mix(.55,1.,smoothstep(.1,.5,k)));}\n`,
  coast: `uniform float uMeadow,uPNight,uPLightSea;uniform vec3 uFlowers[8],uLeaf,uPSea,uPBetween,uPUnder;/* the flower meadow: uFlowers is two colours per soil layer, bottom layer first */
/* on the really big days the land bursts into bloom. Each soil layer, that is each stock, becomes a field in its own colour. It begins around the man and spreads out */
vec3 meadowLand(vec3 L,vec2 uv,float dp,float yc,float e,vec3 lc){
 float dpx=dp*1080.,st=2.6+.040*dpx,breathe=vn(vec2(uv.x*5.-uT*.21,dp*9.));/* the wind comes in gusts that run across the field */
 float gust=smoothstep(.38,.82,vn(vec2(uv.x*2.4-uT*(.11+.14*uWind),dp*4.5+uv.x*.9-uT*.025)))*(.35+.65*smoothstep(.15,.85,uWind));
 vec2 p=pl(uv.x+uWind*st*(.00010+.00034*breathe)*sin(uT*1.25+uv.x*41.+dpx*.023),dp);vec4 t=texture(uMeadowPlate,p);
 float X=e*1.778,near=exp(-X*X*(e<0.?1.3:2.4));
 /* in everyday life the meadow is grass and closed buds: blade by blade in the light of the day, clearest where the rim light brushes over the hill */
 {float g=mix(t.g,.16+.34*t.g,t.r)-.30,nd=exp(-dpx*.0065),glw=smoothstep(.05,.55,uGlow);L*=1.+g*mix(.55,1.25,near*nd)*uVegetation;
  L+=lc*max(g,0.)*near*nd*.20*uVegetation*(1.-.6*uDown)*mix(.25,1.,glw);
  L+=lc*gust*near*nd*(.045+.075*max(g,0.))*uVegetation*(1.-.7*uDown)*glw;}
 float fj=length(vec2(e*1.05,dp*1.5)),clock=(vn(vec2(uv.x*8.,dp*13.+4.))*.55+vn(vec2(uv.x*27.,dp*37.))*.45-.5);
 /* spring comes before the flowers: on the way towards a big day the grass turns green, first around the man. The light in the blade stays where it is, only the hue changes */
 {float gr=smoothstep(.0,1.3,smoothstep(.36,.94,uUp)*2.7-fj*1.25+clock*.35)*uVegetation;if(gr>.002){vec3 gm=mix(uLeaf,uGlowC*uLeaf*2.6,.35);gm=mix(gm,uLand,.27);float l=dot(L,vec3(.3,.59,.11));L=mix(L,gm*(l/max(dot(gm,vec3(.3,.59,.11)),.02))*mix(1.,.84,gr),gr*.68);}}
 float outside=uMeadow*2.35-fj*1.30+clock*.42-.10;if(uMeadow<.004||outside<=0.)return L;outside=min(outside,1.);
 float high=max(yc-(uH-.236),.02),s=1.-(dp+(t.a-.5)*64./1080.*t.r)/high;vec4 k=P(uv.x,4);
 float weave=(vn(vec2(uv.x*5.+1.7,s*4.+.8))-.5)*.16+(vn(vec2(uv.x*11.+4.2,s*8.5))-.5)*.06;
 float s2=s+weave+(t.b-.5)*.06*t.r;/* organic drifts weave the stock layers into natural fields of flowers */
 float open=t.r*smoothstep(0.,.10,outside*1.45-t.b*1.05-.04);/* they come out one by one, so the meadow never has an edge */
 float drift=vn(vec2(uv.x*7.+3.,s*9.));/* large areas of lighter and darker flowers */
 float toneF=clamp(t.b*.55+drift*.75-.15+.20*clamp(s,0.,1.),0.,1.),bw=.065;
 vec3 f=mix(mix(uFlowers[0],uFlowers[1],toneF),mix(uFlowers[2],uFlowers[3],toneF),smoothstep(k.x-bw,k.x+bw,s2));
 f=mix(f,mix(uFlowers[4],uFlowers[5],toneF),smoothstep(k.y-bw,k.y+bw,s2));
 f=mix(f,mix(uFlowers[6],uFlowers[7],toneF),smoothstep(k.z-bw,k.z+bw,s2));
 float down=smoothstep(-.12,.80,s);
 float sky=smoothstep(.34,.66,vn(vec2(uv.x*2.3-uT*.018,dp*5.+uT*.004)));/* the shadows of the clouds drift across the field */
 float light=mix(.62,1.10,down)*mix(.74,1.20,near)*mix(.66,1.12,sky);
 vec3 green=mix(uLeaf,uLeaf*f*2.2,.30),leaf=green*(.22+1.75*t.g)+mix(uGlowC,green,.4)*pow(t.g,2.2)*.42*(.35+.65*near);
 vec3 bl=f*(.30+1.12*t.g)+(f*.72+uGlowC*.28)*pow(t.g,2.6)*.72*(.45+.55*near);bl=max(mix(vec3(dot(bl,vec3(.3,.59,.11))),bl,1.08),0.);
 vec3 c=mix(leaf,bl,open)*light;
 /* slow wind waves catch the horizon glow across the meadow */
 c+=mix(uGlowC,f,.45)*gust*(.035+.065*near)*smoothstep(-.05,.65,s)*(1.-.5*uPNight);
 /* air: at the top the field is far away and lies in the rim light */
 c=mix(c,mix(uGlowC,f,.50),exp(-dpx*.022)*(.10+.44*near));
 return mix(L,c,max(smoothstep(.0,.95,outside),open)*uVegetation);}
/* petals and seeds rise from the field against the light: the opposite of rain. Three layers, the nearest largest */
vec3 leaves(vec3 c,vec2 uv){float m=(1.-smoothstep(.50,.44,uv.x)*smoothstep(.585,.66,uv.y))*(1.-smoothstep(.735,.77,uv.x)*smoothstep(.72,.77,uv.y))*smoothstep(.20,.32,uv.y)*smoothstep(1.02,.62,uv.y);if(m<=.01)return c;
 float X=(uv.x-uSun.x)*1.778,near=exp(-X*X*1.1);
 for(int i=0;i<3;i++){float f=float(i),n=mix(23.,9.5,f*.5);vec2 p=vec2(uv.x*1.778-uT*(.010+.007*f)-.05*sin(uT*.21+uv.y*4.+f*2.),uv.y-uT*(.009+.006*f))*n;vec2 g=floor(p),q=fract(p)-.5;g=mod(g,289.);
  float a=h(g+f*23.+5.);if(a>.13+.20*near)continue;float b=h(g+f*7.+31.),d=h(g+f*13.+67.);q-=(vec2(b,d)-.5)*.6;float l0=dot(q,q);
  float v=uT*(.35+.5*b)+d*6.3,cs=cos(v),sn=sin(v);q=mat2(cs,sn,-sn,cs)*q;q.y/=.28+.72*abs(sin(uT*(.5+.6*d)+b*9.));/* they turn and twist */
  float R=mix(.030,.052,b)*(1.+.25*f),l=length(q*vec2(1.,1.5+.5*q.x/R));float k=smoothstep(R*1.15,R*.55,l);int j=2+int(b*5.99);
  c=mix(c,uFlowers[j]*.72+uGlowC*.42,k*m*uMeadow*mix(.55,.95,f*.5));c+=uGlowC*exp(-l0/(R*R*5.))*.10*m*uMeadow*near;}
 return c;}
float pbx=-9.;vec4 pb;float pb4;vec3 pm;/* fetched once for all five ranges: their soft shape and the colour of the sky just above the crest */
void softenCrest(float x){pbx=x;pb=vec4(0.);pb4=0.;for(int j=0;j<4;j++){float s=clamp(x+(float(j)-1.5)*.004,.0005,.9995);pb+=P(s,2)*.25;pb4+=P(s,3).x*.25;}pm=texture(uSky,vec2(clamp(x,.001,.999),uH+.152)).rgb;}
vec3 plusRidge(vec3 c,vec2 uv,float d,float f){if(pbx!=uv.x)softenCrest(uv.x);
/* the haze has the colour of the sky at the same x and only turns into light near right now */
float X=(uv.x-uSun.x)*1.778,n=exp(-X*X*mix(6.,1.7,uUp)),fog=smoothstep(-.01,.085-.006*f,uH+(f<3.5?pb[int(f)]:pb4)-uv.y);
float gk=smoothstep(.60,1.,uUp);vec3 mist=mix(mix(pm,uPBetween,gk*.42),uGlowC,mix(.60,.95,uUp)*n*(1.-.5*uPNight)),t=mix(mist,uFar,.24+.165*f);t=mix(t,mist,fog*(.72-.05*f));{float hv=uPLightSea*smoothstep(.62,1.,uUp),dd=uH+(f<3.5?pb[int(f)]:pb4)-uv.y;t=mix(t,mix(mist,uGlowC,.15+.60*n),hv*smoothstep(.002,mix(.075,.040,n),dd)*(.86-.10*f));}
return mix(c,t+uGlowC*exp(-max(d,0.)*220.)*.07*n,smoothstep(0.,.25,uUp));}
vec3 plusLand(vec3 c,vec2 uv,float dp){float X=(uv.x-uSun.x)*1.778;return c+uGlowC*exp(-max(dp,0.)*26.)*.08*smoothstep(.2,1.,uUp)*exp(-X*X*3.);}
/* yc is the height of the coast minus what has passed into haze and water. From this comes how much water there is in the pixel, entirely without an edge */
vec3 plusAir(vec3 c,vec2 uv,float yc){
if(uMeadow>.01)c=leaves(c,uv);float m=smoothstep(.10,1.,uUp),d=uH-uv.y;if(d<0.||m<.001)return c;
float water=smoothstep(-.001,.001,uv.y-yc);
return mix(c,mix(c,uPSea,smoothstep(0.,.26,d)*.45),water*m);}/* the sea: light far out, deep and cool in here */\n`,
};
