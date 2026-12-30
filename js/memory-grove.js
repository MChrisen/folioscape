// Draws the grove on the board: one small picture per tree, given the light of the hour, the season, the wind and the haze by a shader.
// The trees stand just behind the brow of the land, so the land covers their feet, and they follow it up and down without ever bending along the curve.
import { gl, HEAD, NOISE, DITHER, prog } from './gl.js';
import { FOG } from './special.js';
import { CELL, paintTree } from './memory-trees.js';
import { besideCamp } from './memory-camp.js';

const UNIT = 15,
  COLS = 4,
  ROWS = 2,
  POINTS = 56;
const VERT =
  HEAD +
  `uniform vec4 uBox;out vec2 q;
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);q=vec2(mix(-uBox.z,uBox.z,p.x),mix(-${CELL.foot}.,uBox.w,p.y));vec2 s=(uBox.xy+q)/vec2(1920.,1080.);gl_Position=vec4(s*2.-1.,0.,1.);}`;
const FRAG =
  HEAD +
  NOISE +
  `in vec2 q;out vec4 o;uniform sampler2D uTrees,uSky;uniform vec2 uCellAt,uSun;uniform vec4 uBox,uSeason,uSpecial;uniform vec3 uFar,uHor,uGlowC,uLand,uMid;
uniform float uT,uWind,uGlow,uUp,uDown,uH,uFade,uPhase,uDepth,uGrow,uFirst,uStep,uEdge[${POINTS}],uSeasonStrength;
${FOG}vec4 look(vec2 p,float layer){p=vec2(p.x+${CELL.w / 2}.,p.y+${CELL.foot}.);if(p.x<.5||p.y<.5||p.x>${CELL.w}.-.5||p.y>${CELL.h}.-.5)return vec4(0.);
 vec4 c=texture(uTrees,(uCellAt+vec2(p.x,p.y+layer*${ROWS * CELL.h}.))/vec2(${COLS * CELL.w}.,${2 * ROWS * CELL.h}.));return c;}
/* how much of the leaf at this point is still there. green: 0 falls last */
float leaf(vec4 c){if(c.a<.01)return 0.;float g=c.g/c.a,k=c.b/c.a;if(k>.75)return c.a;float there=uSeason.y*.80+uSeason.z*1.1+uSeason.w*.80;return c.a*smoothstep(-.06,.06,there-g-.02);}
void main(){float X=uBox.x+q.x,Y=uBox.y+q.y;
 float f=clamp((X-uFirst)/uStep,0.,${POINTS - 1}.),i=floor(f),edge=mix(uEdge[int(i)],uEdge[int(min(i+1.,${POINTS - 1}.))],f-i);
 float leaves=h(vec2(floor(X*.55),7.));float above=smoothstep(-.6,1.2,Y-edge+.9-2.4*leaves*leaves);if(above<=0.)discard;
 vec2 p=q/uGrow;float up=max(p.y,0.)/100.,bend=up*sqrt(up)*uWind;
 p.x-=bend*(1.6+2.6*sin(uT*.85+uPhase)+1.1*sin(uT*2.1+uPhase*1.7+p.y*.03));
 vec2 l=p-vec2(.5*sin(uT*3.1+q.x*.31+q.y*.17),.35*sin(uT*2.6+q.x*.23))*(.3+uWind);
 vec4 w=look(p,0.),b=look(l,1.);float lb=leaf(b),a=max(w.a,lb);if(a<.01)discard;
 float side=sign(uSun.x*1920.-X);vec2 to=vec2(side*1.3,1.1);
 float a1=max(look(p+to,0.).a,leaf(look(l+to,1.))),rim=clamp(a-a1,0.,1.),roof=clamp(a-max(look(p+vec2(0.,2.),0.).a,leaf(look(l+vec2(0.,2.6),1.))*.9),0.,1.);
 float kind=b.a>.01?b.b/b.a:w.b/max(w.a,.01),tl=b.r/max(b.a,.01),tw=w.r/max(w.a,.01),turn=b.g/max(b.a,.01);
 /* bark: brown-grey, white on the birch, reddish on the pine */
 vec3 bark=(kind>.75?mix(vec3(.30,.20,.16),vec3(.52,.33,.22),smoothstep(20.,70.,p.y)):kind>.25?mix(vec3(.26,.24,.23),vec3(.80,.78,.74),smoothstep(3.,15.,p.y)):vec3(.42,.36,.31))*(.35+1.05*tw);
 /* leaves: fresh in the spring, deep in the summer, gold and rust in the autumn */
 vec3 spring=mix(vec3(.17,.25,.13),vec3(.60,.70,.36),tl),summer=mix(vec3(.10,.16,.12),vec3(.40,.49,.29),tl),autumn=kind>.25?mix(vec3(.40,.28,.10),vec3(.90,.72,.32),tl):mix(vec3(.28,.15,.08),vec3(.74,.43,.20),tl+.25*(turn-.5)),pine=mix(vec3(.05,.12,.10),vec3(.28,.42,.28),tl);
 vec3 L=kind>.75?pine:(spring*uSeason.y+summer*uSeason.z+autumn*uSeason.w+vec3(.34,.24,.14)*uSeason.x)/max(dot(uSeason,vec4(1.)),.01);
 vec3 c=mix(bark,L,clamp(lb/max(a,.01),0.,1.));
 /* the light: the colour of the air, and the glow low in the sky on the side it comes from */
 vec3 air=mix(uFar,uHor,.42),lamp=air*1.12+uGlowC*uGlow*.10;c*=lamp*1.18;
 c+=uGlowC*rim*min(.10+.55*uGlow,.40)*(1.-.75*uDown)*.62;
 float snow=uSeason.x*(1.-smoothstep(.35,.80,uUp));if(snow>.01)c=mix(c,mix(uHor,vec3(1.),.35)*mix(1.,.80,uDown),roof*snow*mix(.36,.80,clamp(lb/max(a,.01),0.,1.)));
 /* haze: they stand a little way off, the small ones in the second row further still */
 float dusk=1.-smoothstep(.15,.55,dot(uHor,vec3(.3,.6,.1)));c=mix(c,mix(uFar,uHor,.30),min(.24+.30*uDepth+.22*dusk,.72));c=mix(c,uLand,.30*smoothstep(26.,0.,Y-edge));
 vec2 v=vec2(X/1920.,Y/1080.)-.5;
 /* fog: a little less of it in front of the tree than behind it, and a tree is always darker than the fog it stands in */
 if(uSpecial.y>.004){vec2 uv=v+.5;const vec3 W=vec3(.3,.6,.1);float most=dot(fogLayer(texture(uSky,uv).rgb,uv,0.),W)*.90,is;c=mix(c,fogLayer(c,uv,0.),.80);is=dot(c,W);if(is>most)c*=mix(1.,most/is,uSpecial.y);}
c*=1.-.30*smoothstep(.12,.62,dot(v,v)*1.15);
 o=vec4(c+${DITHER},a*above*uFade);}`;

/* where the trees stand: pixels from the left edge, how far back (0 near, 1 far), and how large a tree there may be. The first bought get the best places */
const SPOTS = [
  [196, 0.1, 1],
  [352, 0.35, 0.86],
  [146, 0.55, 0.8],
  [236, 0.8, 0.72],
  [384, 0.7, 0.66],
  [98, 0.9, 0.6],
  [170, 1, 0.62],
  [330, 1, 0.52],
];
const LEFT = 0,
  RIGHT = 470,
  END = 436; /* the cairn begins here */
let draw = null,
  texture = null,
  painted = '',
  trees = [];

export const spotX = (place) => SPOTS[place][0];
export const sizeAt = (place) => SPOTS[place][2];
export const depthAt = (place) => SPOTS[place][1];

/** list: [{id, seed, kind, height, place}]. Painted again only when a tree has come, gone or grown */
export function plant(list) {
  if (!gl) return;
  trees = list.slice().sort((a, b) => SPOTS[b.place][1] - SPOTS[a.place][1]);
  const key = trees.map((t) => [t.id, t.place, t.height.toFixed(1), t.kind].join()).join('|');
  if (key === painted) return;
  painted = key;
  if (!trees.length) return;
  const k = CELL.scale,
    c = document.createElement('canvas');
  c.width = COLS * CELL.w * k;
  c.height = 2 * ROWS * CELL.h * k;
  const wood = c.getContext('2d'),
    leafCanvas = document.createElement('canvas');
  leafCanvas.width = c.width;
  leafCanvas.height = c.height;
  const leaves = leafCanvas.getContext('2d');
  trees.forEach((t, i) => {
    for (const [g, layer] of [
      [wood, 0],
      [leaves, 1],
    ]) {
      const x = (i % COLS) * CELL.w,
        y = Math.floor(i / COLS) * CELL.h + layer * ROWS * CELL.h;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.save();
      g.beginPath();
      g.rect(x, y, CELL.w, CELL.h);
      g.clip();
      g.translate(x + CELL.w / 2, y + CELL.foot);
    }
    paintTree(wood, leaves, t);
    wood.restore();
    leaves.restore();
  });
  wood.setTransform(1, 0, 0, 1, 0, 0);
  wood.drawImage(leafCanvas, 0, 0);
  texture ??= gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  for (const [n, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, n, v);
  draw ??= prog(VERT, FRAG);
}

const edge = new Float32Array(POINTS),
  STEP = (RIGHT - LEFT) / (POINTS - 1),
  HIGHEST = 1080 - 398;
/** u: the uniforms of the hour · landY(x): the brow of the land in pixels from the bottom · fade · grown(id): 0-1 while a tree is being planted
    camp: {x, on} the night camp the trees give way to. While on goes from 0 to 1, a tree that has to move goes out of sight and comes back in its other place */
export function drawGrove(u, landY, fade, grown, camp) {
  if (!gl || !trees.length || fade < 0.004) return;
  for (let i = 0; i < POINTS; i++) edge[i] = landY(LEFT + i * STEP);
  gl.activeTexture(gl.TEXTURE0 + UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  trees.forEach((t, i) => {
    const [spot, depth] = SPOTS[t.place],
      g = grown(t.id),
      aside = camp.on > 0 ? besideCamp(spot, t.height, camp.x, END) : { x: spot, sight: 1 },
      moves = Math.abs(aside.x - spot) > 2 || aside.sight < 1,
      x = camp.on > 0.5 || !moves ? aside.x : spot,
      sight = fade * (!moves ? 1 : Math.abs(2 * camp.on - 1) * (camp.on > 0.5 ? aside.sight : 1));
    if (g < 0.02 || sight < 0.004) return;
    /* a large tree far back stands a little lower behind the brow. On a day with very high land they sink behind it, so they never reach the text */
    const land = landY(x),
      foot = Math.min(land - Math.min(9, 1 + t.height * 0.06) * (0.5 + depth), HIGHEST - t.height);
    draw({
      ...u,
      uTrees: UNIT,
      uSky: 1,
      uBox: [x, foot, Math.min(CELL.w / 2, t.height * 0.62 + 10), Math.min(CELL.h - CELL.foot, t.height * 1.1 + 6)],
      uCellAt: [(i % COLS) * CELL.w, Math.floor(i / COLS) * CELL.h],
      uPhase: (t.seed % 628) / 100,
      uDepth: depth,
      uGrow: g,
      uFirst: LEFT,
      uStep: STEP,
      uEdge: edge,
      uFade: sight,
    });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
  gl.disable(gl.BLEND);
}
