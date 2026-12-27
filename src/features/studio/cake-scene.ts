import { cakeInterior, crumbShader, type CakeBand } from "./cake-interior";
import { portraitLighting } from "./portrait-lighting";
import { RECEIPT_LOGO } from "@/features/commerce/receipt-logo";
import { tokens } from "@/theme/tokens";
import {
  BORDERS,
  tierPlan,
  type Border,
  type CakeShape,
  type Icing,
  type TierCount,
} from "./diy-spec";

/**
 * Offline, original procedural WebGL cake. It is a design illustration of the
 * customer's choices (flavour, size, shape, tiers, icing, colours, message
 * and extras), never a photograph or scan of the finished product. Tier sizes
 * come from the same plan the kitchen receives, so a bigger cake really is
 * bigger. No third-party models or network requests are used. The board uses
 * the embedded owner logo.
 */

export type CakeLook = {
  sponge: string;
  filling: string;
  drip: string | null;
  fruit: "strawberry" | "cherry" | "berries" | null;
};

export type CandleStyle = "classic" | "long" | "sparkler";

export type CakeDesign = {
  colour: string;
  message: string;
  candles: boolean;
  sprinkles?: boolean;
  /** Product name; used only to choose an illustrative flavour look. */
  flavour?: string;
  /** Cake weight parsed from the inventory size, if any. */
  sizeKg?: number | null;
  slice?: boolean;
  served?: boolean;
  autoRotate?: boolean;
  reduceMotion: boolean;
  backdrop?: [string, string];
  /** "lite" renders at a lower resolution without antialiasing. */
  quality?: "full" | "lite";
  shape?: CakeShape;
  icing?: Icing;
  border?: Border;
  /** Icing colour of each tier, bottom first; its length is the tier count. */
  tierColours?: string[];
  /** Piping, pearls or ribbon. */
  accent?: string;
  candleStyle?: CandleStyle | null;
  /** Number candles, read left to right. */
  digits?: string;
  /** Topper wording; null when there is no topper. */
  topper?: string | null;
  flower?: boolean;
  balloons?: boolean;
  /** Real-size guide: a 20 cm plate beside the cake and dimension lines. */
  guide?: boolean;
  view?: "orbit" | "top" | "message" | "front";
};

/** One tier in centimetres, bottom first. */
export type SceneTier = { colour: string; kg: number; w: number; h: number };

export type CakeSceneConfig = {
  colour: string;
  message: string;
  candles: boolean;
  sprinkles: boolean;
  slice: boolean;
  served: boolean;
  autoRotate: boolean;
  reduceMotion: boolean;
  quality: "full" | "lite";
  look: CakeLook;
  interior: CakeBand[];
  lighting?: "daylight" | "golden" | "soft";
  portraitView?: "whole" | "angle" | "slice" | "macro";
  sizeKg: number;
  backdrop: [string, string];
  shape: CakeShape;
  icing: Icing;
  border: Border;
  accent: string;
  tiers: SceneTier[];
  candleStyle: CandleStyle | null;
  digits: string;
  topper: string | null;
  flower: boolean;
  balloons: boolean;
  guide: boolean;
  view: "orbit" | "top" | "message" | "front";
};

const LOOKS: [RegExp, CakeLook][] = [
  [
    /black\s*forest/i,
    { sponge: "#4A2A1E", filling: "#F6EEE6", drip: "#2E160F", fruit: "cherry" },
  ],
  [
    /red\s*velvet/i,
    { sponge: "#9A2431", filling: "#F7F0E7", drip: null, fruit: null },
  ],
  [
    /choc|cocoa|mocha|fudge|brownie|oreo|ganache/i,
    { sponge: "#553022", filling: "#3A1F16", drip: "#3A1D14", fruit: null },
  ],
  [
    /caramel|toffee|butterscotch|dulce/i,
    { sponge: "#E3BE88", filling: "#C08142", drip: "#B26A28", fruit: null },
  ],
  [
    /straw/i,
    { sponge: "#F5D9C9", filling: "#D2405A", drip: null, fruit: "strawberry" },
  ],
  [
    /berry|forest|fruit|passion|mango/i,
    { sponge: "#F2DDB0", filling: "#B8345A", drip: null, fruit: "berries" },
  ],
  [
    /lemon|lime|citrus/i,
    { sponge: "#F4DE86", filling: "#FFF0A8", drip: null, fruit: null },
  ],
  [
    /coffee|espresso|tiramisu/i,
    { sponge: "#8A5A3C", filling: "#DDB892", drip: null, fruit: null },
  ],
  [
    /carrot|spice|banana/i,
    { sponge: "#C98A4E", filling: "#F6EEE3", drip: null, fruit: null },
  ],
];
const VANILLA: CakeLook = {
  sponge: "#F1D9A2",
  filling: "#FFF4E4",
  drip: null,
  fruit: null,
};

export function cakeLook(name: string | null | undefined): CakeLook {
  const text = String(name || "");
  return LOOKS.find(([pattern]) => pattern.test(text))?.[1] ?? VANILLA;
}

/** Reads "1 Kg", "1.5kg", "Half kg", "500 g" style inventory sizes. */
export function cakeWeightKg(
  attributes: { value?: unknown }[] | null | undefined,
): number | null {
  if (!Array.isArray(attributes)) return null;
  for (const attribute of attributes) {
    const value =
      typeof attribute?.value === "string" ? attribute.value.trim() : "";
    if (!value) continue;
    if (/\b(half|½)\s*(a\s*)?kg/i.test(value)) return 0.5;
    // Catalogue slugs write decimals with a dash or comma: "2-5kg-serves-25".
    const kg = value.match(/(\d+(?:[.,-]\d+)?)\s*(kg|kgs|kilo)/i);
    if (kg) return Number(kg[1].replace(/[,-]/, ".")) || null;
    const grams = value.match(/(\d{3,4})\s*(g|gm|grams?)\b/i);
    if (grams) return Number(grams[1]) / 1000 || null;
  }
  return null;
}

const HEX = /^#[0-9a-f]{6}$/i;
const safeHex = (value: string | undefined, fallback: string) =>
  value && HEX.test(value) ? value : fallback;
const CANDLES: CandleStyle[] = ["classic", "long", "sparkler"];

export function cakeSceneConfig(design: CakeDesign): CakeSceneConfig {
  const kg = design.sizeKg && design.sizeKg > 0 ? design.sizeKg : 1;
  const sizeKg = Math.min(25, Math.max(0.25, kg));
  const colour = safeHex(design.colour, "#FFF8EE");
  const requested =
    Array.isArray(design.tierColours) && design.tierColours.length
      ? design.tierColours.slice(0, 3)
      : [colour];
  const shape: CakeShape = design.shape === "square" ? "square" : "round";
  const icing: Icing = design.icing === "hard" ? "hard" : "soft";
  const border =
    design.border && BORDERS[icing].includes(design.border)
      ? design.border
      : BORDERS[icing][0];
  const tiers = tierPlan(sizeKg, requested.length as TierCount, shape).map(
    (tier, i) => ({
      colour: safeHex(requested[i], colour),
      kg: tier.kg,
      w: tier.width_cm,
      h: tier.height_cm,
    }),
  );
  const candleStyle =
    design.candleStyle && CANDLES.includes(design.candleStyle)
      ? design.candleStyle
      : design.candles
        ? "classic"
        : null;
  return {
    colour,
    message: String(design.message || "").slice(0, 32),
    candles: candleStyle !== null,
    sprinkles: !!design.sprinkles,
    slice: !!design.slice,
    served: !!design.slice && !!design.served,
    autoRotate: design.autoRotate === true,
    reduceMotion: !!design.reduceMotion,
    quality: design.quality === "lite" ? "lite" : "full",
    look: cakeLook(design.flavour),
    interior: cakeInterior(design.flavour),
    sizeKg,
    backdrop: [
      safeHex(design.backdrop?.[0], "#FFFFFF"),
      safeHex(design.backdrop?.[1], "#F6E9EF"),
    ],
    shape,
    icing,
    border,
    accent: safeHex(design.accent, "#FFFFFF"),
    tiers,
    candleStyle,
    digits: String(design.digits ?? "")
      .replace(/\D/g, "")
      .slice(0, 3),
    topper:
      typeof design.topper === "string" ? design.topper.slice(0, 24) : null,
    flower: !!design.flower,
    balloons: !!design.balloons,
    guide: !!design.guide,
    view:
      design.view === "top" ||
      design.view === "message" ||
      design.view === "front"
        ? design.view
        : "orbit",
  };
}

/** JSON that is safe inside an inline <script> and an injected JS call. */
export function sceneJson(config: CakeSceneConfig) {
  return JSON.stringify(config)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Script injected into the native WebView to update the live scene. */
export function cakeSceneUpdate(config: CakeSceneConfig) {
  return `window.cakeUpdate&&window.cakeUpdate(${sceneJson(config)});true;`;
}

export function cakeScene(design: CakeDesign) {
  return sceneHtml(cakeSceneConfig(design));
}

/** The page for an already-resolved config, so a new view opens on the current design. */
export function sceneHtml(
  config: CakeSceneConfig,
  camera = false,
  studio = false,
) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:${camera ? "transparent" : config.backdrop[1]}}canvas{width:100%;height:100%;display:block;touch-action:none}#note{position:absolute;bottom:8px;left:10px;right:10px;text-align:center;font:600 11px system-ui,-apple-system,sans-serif;color:#71515b;pointer-events:none}#guide{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible;font:700 11px system-ui,-apple-system,sans-serif}#guide line{stroke:#3B2A33;stroke-width:1.5;stroke-linecap:round}#guide text{fill:#3B2A33;stroke:#fff;stroke-width:3.5px;paint-order:stroke;stroke-linejoin:round}</style></head><body><canvas id="c" role="img" aria-label="Interactive three dimensional cake design illustration"></canvas><svg id="guide" aria-hidden="true"></svg><div id="note"></div><script>var BOARD_LOGO=${JSON.stringify(RECEIPT_LOGO)};var BOARD_COLOURS=${JSON.stringify(tokens.gradient.primary)};var CAMERA_MODE=${camera};var STUDIO=${studio};var LAMP=${studio ? JSON.stringify(portraitLighting) : "null"};var CUT_SURFACE=${JSON.stringify(crumbShader)};var INITIAL=${sceneJson(config)};${SCENE_SCRIPT}</script></body></html>`;
}

// The renderer is plain WebGL 1 so it runs in every Android/iOS WebView offline.
// String.raw keeps GLSL/JS escapes intact; it must contain no template holes.
const SCENE_SCRIPT = String.raw`(function(){
var canvas=document.getElementById('c'),note=document.getElementById('note'),guideSvg=document.getElementById('guide');
var lite=INITIAL.quality==='lite',Q=lite?.6:1;
// Tell the app so it can switch to the real photo instead of a dead canvas.
function fail(text){note.textContent=text;try{if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage('cake-webgl-unavailable');else if(window.parent!==window)window.parent.postMessage({type:'cake-webgl-unavailable'},'*')}catch(e){}}
try{
var gl=canvas.getContext('webgl',{antialias:!lite,alpha:CAMERA_MODE,preserveDrawingBuffer:false,powerPreference:lite?'low-power':'default'});
if(!gl){fail('Restarting the cake preview…');return;}
canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();fail('Restoring your design…')});
var hp=gl.getShaderPrecisionFormat&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT);
var PREC=(hp&&hp.precision>0)?'highp':'mediump';
var PI=Math.PI,TAU=PI*2;
function sub(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
function add(a,b){return[a[0]+b[0],a[1]+b[1],a[2]+b[2]]}
function scl(a,s){return[a[0]*s,a[1]*s,a[2]*s]}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function nrm(a){var l=Math.sqrt(dot(a,a));return l<1e-10?[0,1,0]:scl(a,1/l)}
function lin(hex){hex=String(hex||'#ffffff').replace('#','');var v=[0,2,4].map(function(i){var x=parseInt(hex.slice(i,i+2),16);return isNaN(x)?1:Math.pow(x/255,2.2)});return v}
function luma(c){return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function mixv(a,b,t){return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function angDiff(a,b){var d=(a-b)%TAU;if(d<-PI)d+=TAU;if(d>PI)d-=TAU;return d}

function compile(kind,src){var s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function program(vs,fs){var p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vs));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,'precision '+PREC+' float;'+fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));var u={},a={},i,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(i=0;i<n;i++){var info=gl.getActiveUniform(p,i);u[info.name]=gl.getUniformLocation(p,info.name)}n=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);for(i=0;i<n;i++){var at=gl.getActiveAttrib(p,i);a[at.name]=gl.getAttribLocation(p,at.name)}return{p:p,u:u,a:a}}

var SQ='uniform vec3 uSquash;vec3 squash(vec3 w){w.y=uSquash.z+(w.y-uSquash.z)*uSquash.y;w.xz*=uSquash.x;return w;}';
var MESH=program(
'attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute vec2 aK;uniform mat4 uVP;uniform vec3 uS;uniform vec3 uT;uniform float uGrow;uniform float uTop;uniform vec2 uTurn;'+SQ+
'varying vec3 vN;varying vec3 vC;varying vec2 vK;varying vec3 vW;varying vec3 vCake;void main(){vCake=aP;vec3 p=aP;if(p.y<uTop)p.y=uTop-(uTop-p.y)*uGrow;mat2 turn=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x);p.xz=turn*p.xz;vec3 w=squash(p*uS+uT);vec3 n=aN;n.xz=turn*n.xz;vN=normalize(n/(uS*vec3(uSquash.x,uSquash.y,uSquash.x)));vC=aC;vK=aK;vW=w;gl_Position=uVP*vec4(w,1.);}',
CUT_SURFACE+(STUDIO?LAMP.surface:'varying vec3 vN;varying vec3 vC;varying vec2 vK;varying vec3 vW;uniform vec3 uEye;uniform vec3 uTint;uniform float uGloss;uniform float uSheen;uniform float uMetal;'+
'float h3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}'+
'vec3 env(vec3 r){float sky=smoothstep(-.35,1.,r.y);vec3 c=mix(vec3(.28,.2,.21),vec3(1.,.95,.93),sky);c+=vec3(2.4)*smoothstep(.8,.97,dot(r,normalize(vec3(-.55,.75,.45))));c+=vec3(1.3,1.2,1.3)*smoothstep(.88,.99,dot(r,normalize(vec3(.85,.35,-.3))));c+=vec3(1.,.55,.75)*smoothstep(.55,1.,-r.y)*.22;return c;}'+
'void main(){vec3 n=normalize(vN);vec3 v=normalize(uEye-vW);vec3 alb=mix(vC,vC*uTint,vK.x);'+
'if(vK.y>0.){alb=cutSurface(alb,vK.y);}else{alb*=.985+.03*h3(floor(vW*240.));}'+
'vec3 L1=normalize(vec3(-.55,.95,.6)),L2=normalize(vec3(.75,.35,-.55));float w=uSheen;float d1=max((dot(n,L1)+w)/(1.+w),0.);float d2=max((dot(n,L2)+w)/(1.+w),0.);'+
'vec3 amb=mix(vec3(.2,.15,.16),vec3(.56,.54,.58),.5+.5*n.y);vec3 col=alb*(amb+vec3(1.05,1.,.95)*d1*1.08+vec3(.55,.62,.82)*d2*.45);'+
'float nv=max(dot(n,v),0.);float fr=pow(1.-nv,5.);vec3 h=normalize(L1+v);col+=vec3(1.,.97,.93)*pow(max(dot(n,h),0.),mix(14.,280.,uGloss))*mix(.05,2.4,uGloss);'+
'vec3 R=env(reflect(-v,n));float k=clamp(uGloss*(.05+.95*fr)+uMetal*.75,0.,1.);col=mix(col,R*mix(vec3(1.),alb*1.7,uMetal),k*mix(.5,.85,uMetal));col+=alb*fr*.38*uSheen;'+
'col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);}'));

// The portrait light stays fixed as the camera turns. Reuse its shadow map.
var lamp=null;
function portraitDepth(){
 if(lamp)return;
 var N=1024,shader=program(LAMP.vertex,LAMP.depth),bounds=[Math.max(state.Rb*state.sfMax,state.yTop*.5)*1.65,state.yTop*.5];
 var tex=gl.createTexture(),fb=gl.createFramebuffer(),depth=gl.createRenderbuffer();
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,N,N);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Studio depth unavailable');
 gl.viewport(0,0,N,N);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
 gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(shader.p);gl.uniform2fv(shader.u.uBounds,bounds);
 gl.enableVertexAttribArray(shader.a.aP);
 meshes.forEach(function(m){
  if(m.kind==='plate'||m.piece==='slice')return;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.b.p);gl.vertexAttribPointer(shader.a.aP,3,gl.FLOAT,false,0,0);
  gl.drawArrays(gl.TRIANGLES,0,m.count);
 });
 gl.disableVertexAttribArray(shader.a.aP);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);
 gl.deleteRenderbuffer(depth);gl.deleteProgram(shader.p);
 gl.bindTexture(gl.TEXTURE_2D,null);
 lamp={tex:tex,bounds:bounds};
}

var SPRITE=program(
'attribute vec2 aUV;uniform mat4 uVP;uniform vec3 uC;uniform vec3 uAx;uniform vec3 uAy;uniform float uScreen;'+SQ+'varying vec2 vUV;varying vec3 vW;void main(){vUV=aUV;if(uScreen>.5){vW=vec3(0.);gl_Position=vec4(aUV,.9999,1.);return;}vec3 w=squash(uC+uAx*aUV.x+uAy*aUV.y);vW=w;gl_Position=uVP*vec4(w,1.);}',
'varying vec2 vUV;varying vec3 vW;uniform float uMode;uniform sampler2D uTex;uniform float uReveal;uniform float uTime;uniform vec3 uCol;uniform vec3 uCol2;uniform float uA;uniform vec3 uWedge;uniform float uAspect;uniform float uPitch;'+
'void main(){vec2 p=vUV;'+
'if(uMode<.5){if(uWedge.x>.5){float d=abs(mod(atan(vW.z,vW.x)-uWedge.y+3.14159265,6.2831853)-3.14159265);if(d<uWedge.z)discard;}vec2 t=vec2(p.x*.5+.5,.5-p.y*.5);float e=1.-smoothstep(uReveal-.035,uReveal,t.x);gl_FragColor=texture2D(uTex,t)*e*uA;}'+
'else if(uMode<1.5){float fl=sin(uTime*17.+uCol.x*9.)*.5+sin(uTime*7.3+uCol.x*3.)*.5;p.x+=fl*.06*(p.y+1.);float wdt=max(.06,.5*(1.-(p.y+1.)*.42));float f=1.-length(vec2(p.x/wdt,(p.y+.3)/.72));float core=smoothstep(0.,.55,f);float inner=smoothstep(.45,.9,f);float g=exp(-dot(p,p)*2.6)*.4;vec3 c=mix(vec3(1.,.42,.08),vec3(1.,.93,.66),inner)*core*1.25+vec3(1.,.62,.28)*g;c+=vec3(.15,.25,.9)*smoothstep(.2,.6,f)*(1.-smoothstep(-.75,-.35,p.y))*.6;gl_FragColor=vec4(c*uA,0.);}'+
(STUDIO?'else if(uMode<2.5){vec2 b=p*p;b*=b;float d=uMode>2.1?pow(dot(b,b),.125):length(p);float a=(1.-smoothstep(uA>.9?.77:.48,1.,d))*uA;gl_FragColor=vec4(vec3(.13,.19,.21)*a,a);}':'else if(uMode<2.5){float d=length(p);float a=1.-smoothstep(0.,1.,d);a=a*a*uA;gl_FragColor=vec4(vec3(.17,.08,.1)*a,a);}')+
'else if(uMode<3.5){float a=exp(-abs(p.x)*14.)*exp(-abs(p.y)*1.6)+exp(-abs(p.y)*14.)*exp(-abs(p.x)*1.6)+exp(-dot(p,p)*9.)*.8;gl_FragColor=vec4(uCol*a*uA,0.);}'+
(STUDIO?LAMP.backdrop:'else{float wash=.69-.13*p.y+.035*p.x*min(uAspect,2.);vec3 c=mix(uCol,uCol2,wash);gl_FragColor=vec4(c,1.);}}'));

var quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);

// ---------- shape ----------
// Square tiers are a superellipse: crisp corners for fondant, softer for cream.
var SHAPE={sq:false,n:8},ARC=null;
function sf(th){if(!SHAPE.sq)return 1;var c=Math.abs(Math.cos(th)),s=Math.abs(Math.sin(th));return 1/Math.pow(Math.pow(c,SHAPE.n)+Math.pow(s,SHAPE.n),1/SHAPE.n)}
function arcTable(){var N=360,t=[0],L=0,prev=[sf(0),0];for(var i=1;i<=N;i++){var th=i/N*TAU,r=sf(th),p=[Math.cos(th)*r,Math.sin(th)*r];L+=Math.hypot(p[0]-prev[0],p[1]-prev[1]);t.push(L);prev=p}ARC={t:t,L:L,N:N}}
function arcAt(th){th=((th%TAU)+TAU)%TAU;var f=th/TAU*ARC.N,i=Math.min(ARC.N-1,Math.floor(f));return(ARC.t[i]+(ARC.t[i+1]-ARC.t[i])*(f-i))/ARC.L}
function thAt(frac){var target=frac*ARC.L,lo=0,hi=ARC.N;while(hi-lo>1){var m=(lo+hi)>>1;if(ARC.t[m]<target)lo=m;else hi=m}var seg=ARC.t[hi]-ARC.t[lo]||1;return(lo+(target-ARC.t[lo])/seg)/ARC.N*TAU}
// Evenly spaced points around the tier outline, so square borders stay even.
function outline(R,count,phase){var pts=[];for(var i=0;i<count;i++){var th=thAt(((i+(phase||0))/count)%1),r=R*sf(th);pts.push({th:th,x:Math.cos(th)*r,z:Math.sin(th)*r})}return pts}

// ---------- geometry ----------
function G(){return{p:[],n:[],c:[],k:[]}}
function vtx(g,p,n,c,k){g.p.push(p[0],p[1],p[2]);g.n.push(n[0],n[1],n[2]);g.c.push(c[0],c[1],c[2]);g.k.push(k[0],k[1])}
function fn(x){return typeof x==='function'?x:function(){return x}}
function grid(g,rows,cols,closed,pos,col,kk,ref){col=fn(col);kk=fn(kk);var P=[],N=[],i,j;
for(i=0;i<=rows;i++){P[i]=[];for(j=0;j<=cols;j++)P[i][j]=pos(i/rows,j/cols)}
for(i=0;i<=rows;i++){N[i]=[];for(j=0;j<=cols;j++){var i0=Math.max(0,i-1),i1=Math.min(rows,i+1),j0=j-1,j1=j+1;if(closed){if(j0<0)j0=cols-1;if(j1>cols)j1=1}else{j0=Math.max(0,j0);j1=Math.min(cols,j1)}
var n=cross(sub(P[i1][j],P[i0][j]),sub(P[i][j1],P[i][j0]));n=nrm(n);if(ref){var r=ref(P[i][j]);if(dot(n,sub(P[i][j],r))<0)n=scl(n,-1)}N[i][j]=n}}
for(i=0;i<rows;i++)for(j=0;j<cols;j++){var q=[[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]];for(var t=0;t<6;t++){var a=q[t][0],b=q[t][1];vtx(g,P[a][b],N[a][b],col(a/rows,b/cols,P[a][b]),kk(a/rows,b/cols))}}}
function lathe(g,prof,a0,a1,rows,cols,col,kk,o){o=o||{};var closed=a1-a0>=TAU-1e-6,cx=o.x||0,cy=o.y||0,cz=o.z||0;
grid(g,rows,cols,closed,function(u,v){var th=a0+(a1-a0)*v,rp=prof(u,th),r=rp[0];return[cx+Math.cos(th)*r,cy+rp[1],cz+Math.sin(th)*r]},col,kk,o.ref||function(p){return[cx,cy+(o.refY||0),cz]})}
function sphere(g,x,y,z,r,col,kk,sy,rows,cols){lathe(g,function(u){var a=-PI/2+u*PI;return[Math.cos(a)*r,Math.sin(a)*r*(sy||1)]},0,TAU,rows||10,cols||16,col,kk,{x:x,y:y,z:z})}
function quadFace(g,a,b,c,d,n,col,k){vtx(g,a,n,col,k);vtx(g,b,n,col,k);vtx(g,c,n,col,k);vtx(g,a,n,col,k);vtx(g,c,n,col,k);vtx(g,d,n,col,k)}
function tube(g,A,B,rad,c,k,sides){var ax=nrm(sub(B,A)),ref=Math.abs(ax[1])>.9?[1,0,0]:[0,1,0],s1=nrm(cross(ax,ref)),s2=cross(ax,s1);sides=sides||6;k=k||[0,0];function ring(p){return add(scl(s1,Math.cos(p)*rad),scl(s2,Math.sin(p)*rad))}for(var q=0;q<sides;q++){var r0=ring(q/sides*TAU),r1=ring((q+1)/sides*TAU),n0=nrm(r0),n1=nrm(r1);vtx(g,add(A,r0),n0,c,k);vtx(g,add(B,r0),n0,c,k);vtx(g,add(B,r1),n1,c,k);vtx(g,add(A,r0),n0,c,k);vtx(g,add(B,r1),n1,c,k);vtx(g,add(A,r1),n1,c,k)}}
function sprinkle(g,m,rot,len,c){var ax=[Math.cos(rot),0,Math.sin(rot)];tube(g,sub(m,scl(ax,len)),add(m,scl(ax,len)),.0085,c)}

var meshes=[],flames=[],sparklers=[],state={},cur=null,anim={pop:9,slice:0,sliceT:0,drip:1,candle:1,sprinkle:1,fruit:1,deco:1,reveal:1,revealFrom:0,revealTo:1,flames:1,grow:1,growFrom:[1,1],drop:[1,1,1],sparks:[],embers:[]};
var tints={t:[[1,1,1],[1,1,1],[1,1,1]],acc:[1,1,1]},tintTarget=null;
function texture(){var t=gl.createTexture();return t}
function upTex(tex,source,mip){gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}
var msgTex=texture(),msgReady=false,msgCanvas=document.createElement('canvas');msgCanvas.width=1024;msgCanvas.height=512;
var digitTex=texture(),digitReady=false,digitCanvas=document.createElement('canvas');digitCanvas.width=512;digitCanvas.height=256;
var topperTex=texture(),topperReady=false,topperCanvas=document.createElement('canvas');topperCanvas.width=1024;topperCanvas.height=512;
// Owner-supplied Cake City logo, embedded offline and attached to the board.
var boardTex=texture(),boardReady=false,boardImage=new Image();
boardImage.onload=function(){var mark=document.createElement('canvas');mark.width=boardImage.naturalWidth||boardImage.width;mark.height=boardImage.naturalHeight||boardImage.height;var ink=mark.getContext('2d');ink.drawImage(boardImage,0,0);ink.globalCompositeOperation='source-in';ink.fillStyle='#FFFFFF';ink.fillRect(0,0,mark.width,mark.height);upTex(boardTex,mark,false);boardReady=true;wake()};
boardImage.src=BOARD_LOGO;

function upload(g,mat,kind,piece,tint,tier,seed){if(!g.p.length)return;var m={count:g.p.length/3,mat:mat,kind:kind,piece:piece,tint:tint,tier:tier,seed:seed||0,b:{}};['p','n','c','k'].forEach(function(key){var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g[key]),gl.STATIC_DRAW);m.b[key]=b});meshes.push(m)}
function clearMeshes(){if(lamp){gl.deleteTexture(lamp.tex);lamp=null}meshes.forEach(function(m){for(var k in m.b)gl.deleteBuffer(m.b[k])});meshes=[];flames=[];sparklers=[]}

var CREAM={gloss:.16,sheen:.62,metal:0},FONDANT={gloss:.36,sheen:.26,metal:0},CUT={gloss:.03,sheen:.35,metal:0},BOARD={gloss:.78,sheen:0,metal:.9},GLAZE={gloss:.95,sheen:.06,metal:0},BERRY={gloss:.72,sheen:.2,metal:0},WAX={gloss:.42,sheen:.25,metal:0},PEARL={gloss:.9,sheen:.45,metal:.3},SATIN={gloss:.55,sheen:.5,metal:.08},STEEL={gloss:.9,sheen:0,metal:.95},PORCELAIN={gloss:.92,sheen:.08,metal:0},LATEX={gloss:.85,sheen:.3,metal:0},PETAL={gloss:.6,sheen:.4,metal:.12};
var MATS={stand:PORCELAIN,drip:GLAZE,cut:CUT,fruit:BERRY,candle:WAX,sprinkle:WAX,pearl:PEARL,ribbon:SATIN,wire:STEEL,flower:PETAL,balloon:LATEX,plate:PORCELAIN};

// The piping tip twists and lifts away. Vary pressure and direction by position
// so that the same design stays consistent when turned or shared.
function pipedCream(g,o,y,size){
 // Follow a pastry bag spiralling inward. The overlapping folds and contact
 // shadows come from the shape of the ribbon rather than a painted texture.
 var a=o.th,phase=a+1.38+Math.sin(a*43)*.39,scale=size*(1+.067*Math.sin(a*21.));
 var rise=scale*(.87+.125*Math.cos(a*13.)),turn=TAU*(1.42+.09*Math.sin(29*a));
 grid(g,36,24,true,function(u,v){
   var theta=phase+u*turn,t=-TAU*v;
   var taper=Math.pow(Math.min(1,(1-u)*4.7),.75);
   var tip=Math.max(0,(u-.82)/.18);
   var coil=scale*(.635*(1-u)+.066);
   var radius=scale*(.445-.1*u)*taper*Math.min(1,.55+8*u);
   var flute=6*t-u*5+phase;
   radius*=1+.21*Math.cos(flute)+.055*Math.cos(2*flute);
   var r=coil+radius*Math.cos(t);
   var h=scale*(.115+.32*tip*tip)+rise*u+.9*radius*Math.sin(t);
   return [o.x+r*Math.cos(theta)+scale*.23*tip*Math.cos(a+1.6),y+h,o.z+r*Math.sin(theta)+scale*.23*tip*Math.sin(a+1.6)];
 },function(u,v){return scl(whiteCream,.956+.03*u+.014*Math.cos(-6*TAU*v-u*5+phase))},[1,0]);
}
var whiteCream=[1,.995,.978];
// Place a fresh half at each strawberry position, leaning back towards the
// centre. The cut surface and skin share a boundary when viewed from behind.
function portraitBerry(g,x,y,z,index,radius){
 var random=rng(index+407),s=Math.min(.113,radius*.123)*(.9+.15*random());
 var a=Math.atan2(z,x)+.35+(random()-.5)*1.1,dx=Math.cos(a),dz=Math.sin(a);
 var slope=.46+.49*random(),sn=Math.sin(slope),cs=Math.cos(slope),skew=(random()-.5)*s;
 var h=s*(1.98+.44*random()),low=lin('#BB0412'),high=lin('#FB2330'),seed=lin('#FFC86F');
 var heart=lin('#FFDFBD'),pulp=lin('#FF7055');
 function local(u,w,d){
   var along=h*u,across=w+skew*(u-.5),depth=d*cs-along*sn+s*.65;
   return [x+dx*depth-dz*across,y+along*cs+d*sn,z+dz*depth+dx*across];
 }
 function width(u){return s*Math.pow(Math.max(0,Math.sin(PI*u)),.57)*(1.32-.85*u)*(1+.035*Math.sin(11*u+index))}
 function pit(u,v){
  var row=u*8,i=Math.round(row),around=v*12+.5*(i%2)+Math.sin(i+index)*.13;
  var dx=around-Math.round(around),dy=row-i;
  return Math.max(0,1.-15*dx*dx-9*dy*dy);
 }
 grid(g,40,40,false,function(u,v){
   var t=PI*v,r=width(u)*(1-.056*pit(u,v)*Math.sin(t));
   return local(u,r*Math.cos(t),-r*Math.sin(t));
 },function(u,v){return mixv(mixv(low,high,.46+.39*Math.sin(v*PI+index)),seed,.28*Math.pow(pit(u,v),3))},[0,0],function(){return local(.42,0,-s*.08)});
 grid(g,40,32,false,function(u,v){
   var t=v*2-1;
   return local(u,width(u)*t,s*.02*(1-t*t)*Math.sin(PI*u));
 },function(u,v){
   var w=Math.abs(v*2-1),d=Math.min(1,Math.sqrt(w*w+u*u*.62));
   var lines=.15*Math.sin(72*u-11*w+index)+.049*Math.cos(w*30+37*u);
   var core=Math.max(0,1.-2.85*d+lines);
   var rim=Math.min(1,Math.max(0,(d-.53+lines*.5)*2.7));
   return mixv(mixv(pulp,heart,Math.max(core,.16+.8*lines)),mixv(high,low,w*.65),rim);
 },[0,0],function(){return local(.48,0,-s*2)});

}
function build(cfg){clearMeshes();
SHAPE.sq=cfg.shape==='square';SHAPE.n=cfg.icing==='hard'?14:8;arcTable();
var hard=cfg.icing==='hard',look=cfg.look,white=[1,1,1],drip=!hard&&look.drip;
// Centimetres to scene units (1 unit = 10 cm): sizes stay true to the plan.
var T=[],y=0;cfg.tiers.forEach(function(t,i){var R=Math.max(.3,t.w/20),H=Math.max(.5,t.h/10);T.push({R:R,H:H,y0:y,b:hard?.026:Math.min(.08,R*.075)});y+=H});
var top=T[T.length-1],last=T.length-1,sfMax=SHAPE.sq?sf(PI/4):1,Rb=T[0].R*1.14+.1,topY=y+(drip?.014:0);
state={T:T,R:T[0].R,H:y,Rb:Rb,sfMax:sfMax,topY:topY,top:top};
var wedge=cfg.slice?PI/3.6:0,wc=PI/2;state.wedge=wedge;state.wc=wc;
var ranges=cfg.slice?[{a0:wc+wedge/2,a1:wc-wedge/2+TAU,piece:'main'},{a0:wc-wedge/2,a1:wc+wedge/2,piece:'slice'}]:[{a0:0,a1:TAU,piece:'main'}];
function inPiece(th,r){if(!cfg.slice||r<.12)return'main';return Math.abs(angDiff(th,wc))<wedge/2?'slice':'main'}
var groups={};function grp(kind,piece,tint,tier,seed){var key=kind+':'+piece+':'+tint+':'+tier+':'+(seed||0);return(groups[key]||(groups[key]={g:G(),kind:kind,piece:piece,tint:tint,tier:tier,seed:seed})).g}
function cols(R,span){return Math.max(16,Math.round(Math.min(200,Math.max(72,100*R))*(SHAPE.sq?1.4:1)*Q*span/TAU))}
// Low fluted porcelain stand beneath the separate, branded cake board.
// Coordinates in the cross-section are fractions of the stand radius.
if(STUDIO){
 var platter=Rb*1.09;
 var profile=[[0,0],[.88,0],[.922,.001],[.946,.006],[.968,.014],[.978,.018],[.986,.019],[.993,.017],[.998,.013],[1,.006],[1,-.003],[.996,-.012],[.984,-.022],[.975,-.026],[.964,-.031],[.96,-.039],[.957,-.051],[.955,-.096],[.954,-.104],[.947,-.115],[.936,-.12],[.901,-.123],[.89,-.127],[.887,-.133],[.887,-.148],[.881,-.155],[.871,-.158],[0,-.158]];
 state.platter=platter*sfMax;state.floor=-.06-.158*platter;
 // Sweep from underneath to give the rolled lip continuous highlights.
 grid(grp('stand','main',null,null),profile.length-1,384,true,function(u,v){
   var p=profile[Math.round((1-u)*(profile.length-1))],th=v*TAU;
   var flutes=p[1]<-.038&&p[1]>-.115?.0045*(1+Math.cos(64*th)):0;
   var r=platter*(p[0]+flutes)*sf(th);
   return [r*Math.cos(th),-.06+platter*p[1],r*Math.sin(th)];
 },white,function(u){
   var row=Math.round((1-u)*(profile.length-1));
   return [0,(row>=6&&row<=8)||(row>=23&&row<=25)?1:0];
 });
}
// The board retains its footprint, brand and orientation even on a square cake.
lathe(grp('board','main',null,null),function(u,th){var pts=[[0,0],[Rb-.015,0],[Rb,-.012],[Rb,-.045],[Rb-.015,-.06]];var f=u*(pts.length-1),i=Math.min(pts.length-2,Math.floor(f)),t=f-i,k=sf(th);return[(pts[i][0]+(pts[i+1][0]-pts[i][0])*t)*k,pts[i][1]+(pts[i+1][1]-pts[i][1])*t]},0,TAU,16,cols(Rb,TAU),function(u,v,p){var r=Math.sqrt(p[0]*p[0]+p[2]*p[2]);return scl(mixv(lin(BOARD_COLOURS[0]),lin(BOARD_COLOURS[1]),Math.max(0,Math.min(1,(p[0]+p[2])/(Rb*2.8)+.5))),.96+.04*Math.sin(r*140))},[0,0],{refY:-.5});
T.forEach(function(tr,ti){var R=tr.R,H=tr.H,b=tr.b,y0=tr.y0,isTop=ti===last,s=.05;
 function profR(yy){if(yy<=H-b)return R;var d=yy-(H-b);return R-b+Math.sqrt(Math.max(0,b*b-d*d))}
 function surfaceRadius(r,th,yy){
   if(hard)return r;
   if(STUDIO)r+=.0024*Math.sin(th*19+yy*4.7)+.0006*Math.sin(yy*65+Math.cos(th*5));
   return r*(1+(.005*Math.sin(3*th+1.3+ti)+.003*Math.sin(7*th+.4))*Math.min(1,yy/.2));
 }
 ranges.forEach(function(rg){var span=rg.a1-rg.a0;
  // Icing: a hand-finished wobble and scraper lines for cream, taut and smooth for fondant.
  lathe(grp('body',rg.piece,ti,ti),function(u,th){var yy,r;if(u<.45){yy=u/.45*(H-b);r=R}else if(u<.75){var a=(u-.45)/.3*PI/2;r=R-b+b*Math.cos(a);yy=H-b+b*Math.sin(a)}else{r=(R-b)*(1-(u-.75)/.25);yy=H}return[(u<.75?surfaceRadius(r,th,yy):r*surfaceRadius(R,th,yy)/R)*sf(th),y0+yy]},rg.a0,rg.a1,STUDIO&&!hard?96:Math.round((hard?22:34)*Q)+4,cols(R,span),function(u,v,p){var yy=p[1]-y0,ao=.74+.26*Math.min(1,yy/.16);return scl(white,ao*(hard?1:1-.012*Math.sin(yy*95)))},[1,0],{refY:y0+H*.4});
  if(cfg.border==='rosettes'||cfg.border==='shells'){var big=cfg.border==='shells',bead=big?.048:.04,nb=Math.max(12,Math.round(ARC.L*R/(big?.085:.07)));
   lathe(grp('pipe',rg.piece,'acc',ti),function(u,th){var phi=u*TAU,f=arcAt(th),wave=Math.abs(Math.sin(f*nb*PI)),bb=bead*(.55+.45*Math.pow(wave,big?.9:.6)),rr=R*sf(th)+.012;if(STUDIO){
     var pull=(f*nb)%1;
     bb=bead*(.72+.32*Math.sin(PI*Math.pow(pull,.65)))*(1+.13*Math.cos(phi*6+pull*2.2)+.06*Math.sin(th*23));
     return[rr+Math.cos(phi)*bb,y0+.027+.005*Math.sin(th*17)+Math.sin(phi)*bb*.82];
   }return[rr+Math.cos(phi)*bb,y0+.034+Math.sin(phi)*bb]},rg.a0,rg.a1,STUDIO?20:Math.round(6*Q)+3,Math.max(16,Math.round(nb*(STUDIO?9:6*Q)*span/TAU)),function(u){return scl(white,.82+.18*Math.max(0,Math.sin(u*TAU)))},[1,0],{ref:function(p){var a=Math.atan2(p[2],p[0]),rr=R*sf(a)+.012;return[Math.cos(a)*rr,y0+.034,Math.sin(a)*rr]}});
   if(big)lathe(grp('pipe',rg.piece,'acc',ti),function(u,th){var phi=u*TAU,f=arcAt(th),wave=Math.abs(Math.sin(f*nb*PI)),bb=.034*(.5+.5*Math.pow(wave,.9)),rr=(R-.03)*sf(th);return[rr+Math.cos(phi)*bb,y0+H+Math.sin(phi)*bb*.8]},rg.a0,rg.a1,Math.round(6*Q)+3,Math.max(16,Math.round(nb*6*Q*span/TAU)),white,[1,0],{ref:function(p){var a=Math.atan2(p[2],p[0]),rr=(R-.03)*sf(a);return[Math.cos(a)*rr,y0+H,Math.sin(a)*rr]}})}
  if(cfg.border==='ribbon')lathe(grp('ribbon',rg.piece,'acc',ti),function(u,th){return[R*sf(th)+.007,y0+.02+u*Math.min(.17,H*.22)]},rg.a0,rg.a1,2,cols(R,span),white,[1,0],{refY:y0+.1});
  // Glossy ganache or caramel drip over the top tier (soft icing only).
  if(isTop&&drip){var rd=rng(7),nd=Math.round(ARC.L*R/(STUDIO?.18:.12)),dr=[];for(var k=0;k<nd;k++)dr.push({th:thAt(k/nd)+rd()*.08,len:(.05+rd()*(STUDIO?.38:.27))*H,w:.035+rd()*.03});
   // The portrait uses a round meniscus at the end of each ribbon of ganache.
   function glazeLength(th){
    var d=.03;
    dr.forEach(function(q){
      var x=angDiff(th,q.th)/q.w;
      if(!STUDIO)d=Math.max(d,q.len*Math.exp(-x*x));
      else if(Math.abs(x)<2.5){
       var lip=.018*Math.exp(-x*x*.58);
       d=Math.max(d,.027+lip+q.len/(1+5*x*x*x*x));
      }
    });
    return d;
   }
   var e=.014;lathe(grp('drip',rg.piece,null,ti),function(u,th){var r,yy,k2=sf(th);if(u<.32){r=(R-b)*u/.32;yy=H+e+(STUDIO?.0023*Math.cos(th*4+r*14)*r:0)}else if(u<.58){var a=PI/2-(u-.32)/.26*PI/2;r=R-b+(b+e)*Math.cos(a);yy=H-b+(b+e)*Math.sin(a)}else{var t=(u-.58)/.42,d=glazeLength(th);yy=H-b-d*t;
   if(STUDIO){
     var lip=Math.min(.016,d*.4),a=Math.max(0,t-.76)/.24*PI/2;
     yy=H-b-(d-lip)*Math.min(1,t/.76)-lip*Math.sin(a);
     r=R+e*(1+.46*Math.pow(Math.min(1,t/.76),3))*Math.cos(a)-.011*Math.pow(t,12);
   }else r=R+e*(t>.86?Math.sqrt(Math.max(0,1-Math.pow((t-.86)/.14,2)))*1.25:1+.25*t)}return[r*k2,y0+yy]},rg.a0,rg.a1,30,Math.max(24,Math.round((STUDIO?1080:380*Q)*(SHAPE.sq?1.3:1)*span/TAU)),lin(look.drip),[0,0],{refY:y0+H*.4})}
  // Both sides and the loose wedge share exactly the same layer boundaries.
  // The input uses relative weights, so no rounding gaps build up at the top.
  if(!cfg.slice)return;
  var total=cfg.interior.reduce(function(sum,l){return sum+l[0]},0);
  var bands=cfg.interior.map(function(l){return [l[0]/total,lin(l[1]),l[2]]});
  [[rg.a0,1],[rg.a1,-1]].forEach(function(face){var th=face[0],kf=sf(th),n=scl([Math.sin(th),0,-Math.cos(th)],face[1]),dx=Math.cos(th)*kf,dz=Math.sin(th)*kf,g=grp('cut',rg.piece,ti,ti),Hi=H-s,layers=bands,ys=[0],acc=0;layers.forEach(function(l){acc+=l[0];ys.push(Math.min(Hi,acc*Hi))});for(var q=1;q<=6;q++)ys.push(H-b+b*q/6);ys.push(Hi,H);ys=ys.filter(function(v,i,a){return a.indexOf(v)===i}).sort(function(a,b){return a-b});
   function P(r,yy){return[dx*r,y0+yy,dz*r]}function layerAt(yy){var a=0;for(var i=0;i<layers.length;i++){a+=layers[i][0]*Hi;if(yy<=a+1e-6)return layers[i]}return layers[layers.length-1]}
   for(var i=0;i<ys.length-1;i++){var ya=ys[i],yb=ys[i+1],m=(ya+yb)/2,o0=surfaceRadius(profR(ya),th,ya),o1=surfaceRadius(profR(yb),th,yb);if(m<Hi){var L=layerAt(m);var steps=lite?14:28;
    function seam(t,h){
      var irregular=.004*Math.sin(t*18+h*8.)+.0023*Math.sin(t*43.-h*21.)+.0023*Math.sin(85*t+143*h);
      return P(t*(surfaceRadius(profR(h),th,h)-s),h+(h<=0||h>=Hi-.00001?0:irregular*Math.sin(t*PI)));
    }
    for(var j=0;j<steps;j++){
      var left=j/steps,right=(j+1)/steps;
      quadFace(g,seam(left,ya),seam(right,ya),seam(right,yb),seam(left,yb),n,L[1],[0,L[2]]);
    }
    quadFace(g,P(o0-s,ya),P(o0,ya),P(o1,yb),P(o1-s,yb),n,white,[1,0])}else quadFace(g,P(0,ya),P(o0,ya),P(o1,yb),P(0,yb),n,white,[1,0])}
   if(isTop&&drip){
    var glaze=lin(look.drip);
    quadFace(g,P(0,H),P(R-b,H),P(R-b,H+.014),P(0,H+.014),n,glaze,[0,.1]);
    for(var step=0;step<10;step++){
     function edge(t,depth){return P(R-b+(b+depth)*Math.sin(t),H-b+(b+depth)*Math.cos(t))}
     var a0=step*PI/20,a1=a0+PI/20;
     quadFace(g,edge(a0,-.009),edge(a1,-.009),edge(a1,.014),edge(a0,.014),n,glaze,[0,.1]);
    }
   }
  })
 });
 // Piped star rosettes around each tier's top edge.
 if(cfg.border==='rosettes'){var rr=R-(STUDIO?.106:.075),nr=Math.max(10,Math.round(ARC.L*rr/.155)),size=STUDIO?.094:.064,ty=y0+H+(isTop&&drip?.012:0);outline(rr,nr,0).forEach(function(o){var icingGroup=grp('rosette',inPiece(o.th,rr),'acc',ti);if(STUDIO)return pipedCream(icingGroup,o,ty-.006,size);lathe(icingGroup,function(u,t){var r=size*Math.pow(1-u,.75)*(.72+.28*Math.sin(Math.min(1,u*2.6)*PI/2));r*=1+.2*Math.cos(8*t+u*5.5)*(1-u*.55);return[r,u*size*1.3]},0,TAU,Math.round(9*Q)+3,Math.round(26*Q)+6,function(u){return scl(white,.86+.14*u)},[1,0],{x:o.x,y:ty-.006,z:o.z})})}
 // Sugar pearls around the base of fondant tiers.
 if(cfg.border==='pearls'){var pr=.024,np=Math.max(16,Math.round(ARC.L*R/(pr*2.15)));outline(R+pr*.55,np,0).forEach(function(o){sphere(grp('pearl',inPiece(o.th,R),'acc',ti),o.x,y0+pr,o.z,pr,white,[1,0],1,lite?4:6,lite?6:8)})}
});
// Decorations on the top tier.
var R=top.R,hasMsg=!!cfg.message,ring=R-Math.min(.23,R*.27),back=hasMsg?-R*.46:-R*.08;
state.msgZ=(cfg.digits||cfg.topper!==null||cfg.flower)&&hasMsg?R*.12:0;
var deco={},digitH=.78;
// The topper stands behind any number candles, on picks long enough to clear them.
if(cfg.topper!==null){var tw=Math.min(1.9,Math.max(1.2,R*1.8)),textH=tw*.26,picks=cfg.digits?digitH+.2:.34;deco.topper={x:0,z:hasMsg?-R*.6:-R*.3,w:tw,h:picks+textH,textH:textH,y:topY-.12}}
if(cfg.digits)deco.digits={x:cfg.flower?-R*.26:0,z:deco.topper?deco.topper.z+R*.3:back,w:Math.min(digitH*2,R*1.55),h:digitH,y:topY};
if(cfg.flower)deco.flower={x:cfg.digits?R*.3:0,z:deco.digits?deco.digits.z:deco.topper?deco.topper.z+R*.28:back};
state.deco=deco;
var decoTop=topY;
if(cfg.candleStyle){var style=cfg.candleStyle,nC=style==='sparkler'?(R<.9?3:4):(R<.75?5:R<1.05?6:8);
 outline(ring,nC,.15).forEach(function(o,idx){var piece=inPiece(o.th,ring),g=grp(style==='sparkler'?'wire':'candle',piece,null,last);
  if(style==='sparkler'){tube(g,[o.x,topY-.02,o.z],[o.x,topY+.72,o.z],.006,lin('#B9B4AE'),[0,0],5);tube(g,[o.x,topY+.39,o.z],[o.x,topY+.72,o.z],.012,lin('#6C6863'),[0,0],6);sparklers.push({p:[o.x,topY+.72,o.z],piece:piece,seed:idx});decoTop=Math.max(decoTop,topY+.88)}
  else{var cc=lin(['#F06BB0','#5BC7E6','#F4C95D','#B78BE0'][idx%4]),ch=style==='long'?.85:.56,rad=style==='long'?.022:.032;lathe(g,function(u){return u<.94?[rad,u/.94*ch]:[rad*(1-(u-.94)/.06),ch]},0,TAU,style==='long'?20:14,14,function(u,v){var stripe=((v*2+u*(style==='long'?9:4.2))%1)<.5;return stripe?cc:[.98,.96,.94]},[0,0],{x:o.x,y:topY,z:o.z,refY:ch/2});lathe(g,function(u){return[.004,u*.035]},0,TAU,2,6,[.08,.06,.05],[0,0],{x:o.x,y:topY+ch,z:o.z});flames.push({p:[o.x,topY+ch+.075,o.z],piece:piece,seed:idx});decoTop=Math.max(decoTop,topY+ch+.16)}})}
// The flavour's own fruit, on the top tier ring or centre.
if(look.fruit){if(STUDIO)decoTop=Math.max(decoTop,topY+.235);var fruitN=hasMsg||cfg.candleStyle||deco.digits||deco.topper?(cfg.candleStyle?(R<.75?5:R<1.05?6:8):Math.max(6,Math.round(ring*9))):(look.fruit==='cherry'?7:8),spots=[];
 if(hasMsg||cfg.candleStyle||deco.digits||deco.topper||deco.flower)spots=outline(ring+(cfg.candleStyle?0:.02),fruitN,cfg.candleStyle?.65:.5);else{spots=[{th:0,x:0,z:0}].concat(outline(.26*R,fruitN-1,0))}
 spots.forEach(function(o,idx){var x=o.x,z=o.z,piece=inPiece(o.th,Math.hypot(x,z)),fg=grp('fruit',piece,null,last),ft=look.fruit==='berries'?(idx%2?'blue':'straw'):look.fruit;
  if(STUDIO&&(ft==='straw'||ft==='strawberry'))portraitBerry(fg,x,topY-.01,z,idx,R);
  else if(ft==='straw'||ft==='strawberry'){var sz=.07;lathe(fg,function(u){var r=sz*Math.pow(Math.max(0,Math.sin(PI*(.15+.85*u))),.6)*(1-u*.3);return[r,u*sz*1.55]},0,TAU,12,16,function(u,v){var seed=Math.abs(Math.sin(u*61+v*131))>.985;return seed?lin('#F2D88C'):mixv(lin('#C8102E'),lin('#E8384F'),u)},[0,0],{x:x,y:topY-.01,z:z,refY:.04});for(var l=0;l<4;l++){var la=l/4*TAU+idx;sphere(fg,x+Math.cos(la)*.035,topY+.004,z+Math.sin(la)*.035,.026,lin('#3E8E41'),[0,0],.25,6,8)}}
  else if(ft==='cherry'){sphere(fg,x,topY+.05,z,.05,lin('#6E0B1A'),[0,0]);lathe(fg,function(u){return[.004,u*.09]},0,TAU,2,6,lin('#5B4A1E'),[0,0],{x:x+.01,y:topY+.09,z:z})}
  else{sphere(fg,x,topY+.03,z,.034,lin('#2F3A73'),[0,0],1,8,12);sphere(fg,x+.045,topY+.028,z+.02,.03,lin('#3B4890'),[0,0],1,8,12)}})}
// Musical lotus candle: ruffled petals around a small candle.
if(deco.flower){var fx=deco.flower.x,fz=deco.flower.z,fp=inPiece(Math.atan2(fz,fx),Math.hypot(fx,fz)),fg2=grp('flower',fp,null,last);
 lathe(fg2,function(u,th){var lobe=Math.pow(Math.abs(Math.cos(4*th)),.7),r=(.03+.16*Math.sin(u*PI*.55))*(.7+.3*lobe);return[r,u*.13*(.55+.45*lobe)]},0,TAU,Math.round(10*Q)+3,Math.round(64*Q)+8,function(u){return mixv(lin('#E25C9A'),lin('#FFD7EA'),u)},[0,0],{x:fx,y:topY,z:fz,refY:.35});
 sphere(fg2,fx,topY+.05,fz,.035,lin('#F4C95D'),[0,0],.8,8,12);lathe(grp('candle',fp,null,last),function(u){return[.012,u*.13]},0,TAU,4,10,[.98,.96,.94],[0,0],{x:fx,y:topY+.05,z:fz});flames.push({p:[fx,topY+.255,fz],piece:fp,seed:9});decoTop=Math.max(decoTop,topY+.32)}
if(deco.topper)decoTop=Math.max(decoTop,deco.topper.y+deco.topper.h*1.02);
if(deco.digits)decoTop=Math.max(decoTop,topY+deco.digits.h);
// Sprinkles on the top and on every exposed ledge.
if(cfg.sprinkles){var rs=rng(3),pal=['#EC008C','#F4C95D','#51C4DC','#A7E2B8','#BE87C5','#FFFFFF'];T.forEach(function(tr,ti){var isTop=ti===last,inner=isTop?0:T[ti+1].R+.04,outer=tr.R-.08,yy=tr.y0+tr.H+(isTop&&drip?.014:0)+.01,count=Math.round((isTop?200:110)*Q);if(outer<=inner)return;for(var i=0;i<count;i++){var a=rs()*TAU,rad=isTop?(hasMsg?ring-.06+rs()*.12:Math.sqrt(rs())*outer):inner+rs()*(outer-inner),k=sf(a);sprinkle(grp('sprinkle',inPiece(a,rad),null,ti),[Math.cos(a)*rad*k,yy,Math.sin(a)*rad*k],rs()*PI,.028,lin(pal[i%pal.length]))}})}
// Party balloons tied to the back of the board.
var yTop=decoTop,extra=[];
if(cfg.balloons){var bcol=['#EC6FA9','#F3C958','#51C4DC'];for(var bi=0;bi<3;bi++){var ba=PI*1.1+bi*.36,bd=Rb*sfMax+.3+bi*.1,bx=Math.cos(ba)*bd,bz=Math.sin(ba)*bd,by=y*.7+.85+(bi===1?.36:bi*.14),br2=.3,g=grp('balloon','b'+bi,null,null,bi*2.1),c=lin(bcol[bi]),tie=Math.cos(ba)*(Rb-.06)*sf(ba),tiz=Math.sin(ba)*(Rb-.06)*sf(ba);sphere(g,bx,by,bz,br2,c,[0,0],1.2,lite?8:12,lite?12:20);sphere(g,bx,by-br2*1.2-.02,bz,.034,c,[0,0],1,4,6);tube(g,[bx,by-br2*1.2-.04,bz],[tie,.01,tiz],.004,lin('#D9D2D8'),[0,0],4);yTop=Math.max(yTop,by+br2*1.25);extra.push([bx-br2,by+br2*1.2,bz],[bx+br2,by,bz],[bx,by,bz-br2],[bx,by,bz+br2])}}
// A 20 cm dessert plate shows the real size; it is placed beside the cake each frame.
// Prepare the plate with the cut meshes. Serving only changes transforms.
if(cfg.guide||cfg.slice)lathe(grp('plate','main',null,null),function(u){var pts=[[0,.012],[.62,.012],[.78,.03],[.98,.07],[1,.068],[.99,.058],[.8,.022],[.6,0]];var f=u*(pts.length-1),i=Math.min(pts.length-2,Math.floor(f)),t=f-i;return[pts[i][0]+(pts[i+1][0]-pts[i][0])*t,pts[i][1]+(pts[i+1][1]-pts[i][1])*t]},0,TAU,21,72,function(u){return u>.34&&u<.62?lin('#C9C0D3'):lin('#F6F3EE')},[0,0],{refY:-.4});
state.yTop=yTop;state.extra=extra;
for(var key in groups){var gr=groups[key];var mat=STUDIO&&gr.kind==='board'?BOARD:MATS[gr.kind]||(gr.kind==='body'&&hard?FONDANT:CREAM);upload(gr.g,mat,gr.kind,gr.piece,gr.tint,gr.tier,gr.seed)}
drawMessage(cfg);drawDigits(cfg);drawTopper(cfg);buildGuide(cfg);}

function drawMessage(cfg){var x=msgCanvas.getContext('2d');x.clearRect(0,0,1024,512);var text=cfg.message;state.msg=text;if(!text){msgReady=false;return}
var topTier=cfg.tiers[cfg.tiers.length-1],top=cfg.look.drip&&cfg.icing!=='hard'?lin(cfg.look.drip):lin(topTier.colour),pipe=luma(top)<.22?'#FFF6EC':cfg.look.drip&&cfg.icing!=='hard'?'#FFF6EC':'#5A2C22';
var words=text.split(/\s+/),lines=[text],fs=170,fam='"Snell Roundhand","Segoe Script","Brush Script MT","Dancing Script",cursive';
function fit(){x.font=(STUDIO?'italic 500 ':'italic 700 ')+fs+'px '+fam;return lines.every(function(l){return x.measureText(l).width<900})}
while(fs>70&&!fit())fs-=6;if(!fit()&&words.length>1){var half=Math.ceil(words.length/2);lines=[words.slice(0,half).join(' '),words.slice(half).join(' ')];fs=150;while(fs>48&&!fit())fs-=6}
x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';var lh=fs*1.05,y0=256-(lines.length-1)*lh/2;
lines.forEach(function(l,i){var y=y0+i*lh;x.fillStyle='rgba(40,14,10,.28)';x.fillText(l,516,y+7);x.strokeStyle=pipe;x.lineWidth=fs*(STUDIO?.016:.11);x.strokeText(l,512,y);x.fillStyle=pipe;x.fillText(l,512,y);x.save();x.globalCompositeOperation='source-atop';var gr=x.createLinearGradient(0,y-fs/2,0,y+fs/2);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(.45,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,y-fs/2,1024,fs);x.restore()});
var w=0;lines.forEach(function(l){w=Math.max(w,x.measureText(l).width)});state.msgX0=Math.max(0,(512-w/2-20)/1024);state.msgX1=Math.min(1,(512+w/2+20)/1024);
upTex(msgTex,msgCanvas,true);
if(STUDIO){
 // Keep script legible when seen across the top of the cake at a shallow angle.
 var af=gl.getExtension('EXT_texture_filter_anisotropic');
 if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
}
msgReady=true}

function gold(x,y0,y1){var g=x.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'#FFF4C4');g.addColorStop(.45,'#E8B847');g.addColorStop(.7,'#C48A1E');g.addColorStop(1,'#F3D27A');return g}
function glitter(x,w,h,seed){var r=rng(seed);x.save();x.globalCompositeOperation='source-atop';for(var i=0;i<420;i++){x.fillStyle=i%3?'rgba(255,255,255,.75)':'rgba(140,90,10,.35)';x.beginPath();x.arc(r()*w,r()*h,1+r()*2.4,0,TAU);x.fill()}x.restore()}
// Glittery gold number candles, read left to right.
function drawDigits(cfg){var x=digitCanvas.getContext('2d');x.clearRect(0,0,512,256);if(!cfg.digits){digitReady=false;return}
var n=cfg.digits.length,fs=n>2?180:226;x.font='900 '+fs+'px "Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif';x.textAlign='center';x.textBaseline='alphabetic';var step=Math.min(512/n,fs*.78),start=256-step*n/2;
for(var i=0;i<n;i++){var cx=start+step*(i+.5);x.fillStyle='#4A3A2A';x.fillRect(cx-3,4,6,44)}
for(i=0;i<n;i++){var cx2=start+step*(i+.5);x.lineJoin='round';x.lineWidth=16;x.strokeStyle='#8A5D12';x.strokeText(cfg.digits[i],cx2,246);x.fillStyle=gold(x,50,246);x.fillText(cfg.digits[i],cx2,246)}
glitter(x,512,256,n*7+1);upTex(digitTex,digitCanvas,true);digitReady=true}
// A gold acrylic topper on two picks, with the customer's wording.
function drawTopper(cfg){var tp=state.deco&&state.deco.topper;if(cfg.topper===null||!tp){topperReady=false;return}
// The canvas keeps the sprite's proportions so the wording is never stretched.
var W=1024,H=Math.min(2048,Math.round(W*tp.h/tp.w)),textPx=Math.round(H*tp.textH/tp.h);topperCanvas.width=W;topperCanvas.height=H;var x=topperCanvas.getContext('2d');x.clearRect(0,0,W,H);
var text=cfg.topper||'Celebrate',fs=Math.round(textPx*.9),fam='"Snell Roundhand","Segoe Script","Brush Script MT","Dancing Script",cursive';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';
do{x.font='italic 700 '+fs+'px '+fam;fs-=6}while(fs>40&&x.measureText(text).width>940);
x.fillStyle=gold(x,textPx*.7,H);x.fillRect(372,textPx*.78,18,H-textPx*.78);x.fillRect(634,textPx*.78,18,H-textPx*.78);
x.lineWidth=fs*.16;x.strokeStyle='#9A6A12';x.strokeText(text,512,textPx*.5);x.fillStyle=gold(x,0,textPx);x.fillText(text,512,textPx*.5);glitter(x,W,textPx,text.length*13+5);
// Not a power of two, so WebGL 1 needs it without mipmaps.
upTex(topperTex,topperCanvas,false);topperReady=true}

// ---------- size guide (dimension lines drawn over the canvas) ----------
var guideParts=null;
function buildGuide(cfg){if(!cfg.guide){guideSvg.innerHTML='';guideParts=null;return}
guideSvg.innerHTML='<line id="gw"/><line id="gw0"/><line id="gw1"/><line id="gh"/><line id="gh0"/><line id="gh1"/><text id="gwt" text-anchor="middle"></text><text id="ght" text-anchor="start"></text><text id="gpt" text-anchor="middle">20 cm plate</text>';
guideParts={};['gw','gw0','gw1','gh','gh0','gh1','gwt','ght','gpt'].forEach(function(id){guideParts[id]=document.getElementById(id)});
var t0=cfg.tiers[0],total=0;cfg.tiers.forEach(function(t){total+=t.h});guideParts.gwt.textContent=(cfg.shape==='square'?'':'Ø ')+t0.w+' cm';guideParts.ght.textContent=(Math.round(total*2)/2)+' cm'}
function setLine(el,a,b){el.setAttribute('x1',a[0].toFixed(1));el.setAttribute('y1',a[1].toFixed(1));el.setAttribute('x2',b[0].toFixed(1));el.setAttribute('y2',b[1].toFixed(1))}
function proj(VP,p,w,h){var x=VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12],y=VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13],ww=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15];return[(x/ww*.5+.5)*w,(1-(y/ww*.5+.5))*h]}
function drawGuide(VP,w,h,right,toward,gs){if(!guideParts)return;var R=state.R*gs[0],front=scl(toward,state.R*state.sfMax*gs[0]+.2),a=add(front,scl(right,-R)),b=add(front,scl(right,R)),pa=proj(VP,a,w,h),pb=proj(VP,b,w,h),tick=[0,6];
setLine(guideParts.gw,pa,pb);setLine(guideParts.gw0,[pa[0],pa[1]-6],[pa[0],pa[1]+6]);setLine(guideParts.gw1,[pb[0],pb[1]-6],[pb[0],pb[1]+6]);guideParts.gwt.setAttribute('x',((pa[0]+pb[0])/2).toFixed(1));guideParts.gwt.setAttribute('y',(Math.max(pa[1],pb[1])+16).toFixed(1));
var side=add(scl(right,-(state.R*state.sfMax*gs[0]+.22)),scl(toward,.05)),h0=proj(VP,side,w,h),h1=proj(VP,add(side,[0,state.H*gs[1],0]),w,h);setLine(guideParts.gh,h0,h1);setLine(guideParts.gh0,[h0[0]-6,h0[1]],[h0[0]+6,h0[1]]);setLine(guideParts.gh1,[h1[0]-6,h1[1]],[h1[0]+6,h1[1]]);guideParts.ght.setAttribute('x',Math.max(4,h1[0]-8).toFixed(1));guideParts.ght.setAttribute('y',(h1[1]-10).toFixed(1));
if(state.platePos){var pp=proj(VP,add(state.platePos,scl(toward,1.05)),w,h);guideParts.gpt.setAttribute('x',pp[0].toFixed(1));guideParts.gpt.setAttribute('y',(pp[1]+14).toFixed(1))}}

// ---------- camera & interaction ----------
// Track the slice angle relative to the viewer. Lock the drag target until release.
var plateSpeed=0,plateMoved=0;var plateAngle=1.16,plateDrag=null,plateBounds=null;
function overPlate(x,y){var b=plateBounds;return b&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom}
function sliceTurn(yaw,angle,carry){
 var target=yaw+angle;
 return carry===1?target:Math.atan2(Math.sin(target),Math.cos(target))*carry;
}
// A turntable keeps the lens height and framing of the chosen photograph.
var portraitTurn=0,portraitTilt=0,tiltIntent=0,tilting=false,shotMove=null;
function stepShot(dt){
 if(!shotMove)return false;
 var s=shotMove;
 s.t=Math.min(1,s.t+dt/.34);
 var k=s.t*s.t*(3-2*s.t);
 cam.pitch=s.pitch+(s.toPitch-s.pitch)*k;
 cam.zoom=s.zoom+(s.toZoom-s.zoom)*k;
 cam.yaw=s.yaw+(s.toYaw-s.yaw)*k;
 if(s.t===1)shotMove=null;
 return shotMove!==null;
}
function stepTurn(dt){
 if(!portraitTurn&&!portraitTilt)return false;
 var step=portraitTurn*(1-Math.exp(-Math.max(.004,dt)*41));
 if(Math.abs(portraitTurn-step)<.001)step=portraitTurn;
 cam.yaw+=step;
 portraitTurn-=step;
 var tilt=portraitTilt*(1-Math.exp(-Math.max(.004,dt)*41));
 if(Math.abs(portraitTilt-tilt)<.001)tilt=portraitTilt;
 cam.pitch+=tilt;
 portraitTilt-=tilt;
 return portraitTurn!==0||portraitTilt!==0;
}
var cam={yaw:-.5,pitch:.42,zoom:1,ty:null,tp:null,fit:null},pointers={},pinch=null,lastTap=0,downAt=null;
// Let the WebView sleep during the pause, even on cakes without candles.
// Time-based rotation stays at the same speed on 60 Hz and 120 Hz displays.
var orbitAfter=0,orbitTimer=null;
function canOrbit(c){
 return !!(!STUDIO&&c&&c.autoRotate&&!c.reduceMotion&&!CAMERA_MODE&&c.view==='orbit'&&!c.slice&&!c.served&&!c.guide);
}
function pauseOrbit(ms){
 if(orbitTimer!==null){clearTimeout(orbitTimer);orbitTimer=null}
 orbitAfter=performance.now()+ms;
}
function orbit(now,dt){
 if(!canOrbit(cur)||document.hidden||cam.ty!=null||anim.sliceT>0||Object.keys(pointers).length)return false;
 if(now<orbitAfter){
  if(orbitTimer===null)orbitTimer=setTimeout(function(){orbitTimer=null;wake()},orbitAfter-now);
  return false;
 }
 var ramp=Math.min(1,(now-orbitAfter)/650);
 cam.yaw=(cam.yaw+dt*.24*ramp*ramp*(3-2*ramp))%TAU;
 return true;
}
function nearestYaw(angle){return angle+Math.round((cam.yaw-angle)/TAU)*TAU}
// Frames the whole design at any aspect ratio: the silhouette is projected and the
// closest camera distance that keeps it on screen is found by bisection. The camera
// eases to it after a size change, so growth is visible before the view settles.
// The macro cutaway hides the loose portion, but keeps its meshes for serving.
function showWedge(){return !STUDIO || cur.portraitView==='slice'}
function plateRadius(){return cur&&cur.served?Math.max(1,state.R*.87):1}
// Keep the toolbar clear without cropping the render or changing the touch coordinates.
function controlInset(w,h){
 if(STUDIO)return {x:0,y:0};
 var horizontal=cur.slice&&h<150;
 return {x:cur.slice&&!horizontal?Math.min(.2,48/w):0,y:horizontal?Math.min(.4,43/h):0};
}
function fitTarget(asp,inset){var sfm=state.sfMax||1,sh=(state.Rb||1.2)*sfm,T=state.T||[],bot=-.06,top=state.yTop||1,guide=cur&&(cur.guide||cur.served),plate=plateRadius(),off=guide?plate+.12:0,yc=bot+(top-bot)*.46,pts=[[0,top,0]],i,a;
for(i=0;i<12;i++){a=i/12*TAU;var c=Math.cos(a),s=Math.sin(a);pts.push([c*sh,bot,s*sh]);if(T.length){var t0=T[0],tl=T[T.length-1];pts.push([c*t0.R*sfm,t0.H,s*t0.R*sfm],[c*tl.R*sfm,state.H,s*tl.R*sfm])}}
// Use a fixed fit for a complete orbit. Include the swept outline of
// off-centre decorations so the camera does not pump as the cake turns.
if(STUDIO){
 // Account for the near rim when centring the projected cake and plate.
 yc=(state.floor+top)*.5-.085*state.platter*Math.sin(cam.pitch*2);
 for(i=0;i<28;i++){
   a=i/28*TAU;
   pts.push([Math.cos(a)*state.platter,-.03,Math.sin(a)*state.platter],
            [Math.cos(a)*state.platter*.887,state.floor,Math.sin(a)*state.platter*.887]);
 }
}
var spinning=canOrbit(cur)||STUDIO;
(state.extra||[]).forEach(function(p){
 if(!spinning){pts.push(p);return}
 var r=Math.hypot(p[0],p[2]);
 for(var j=0;j<16;j++)pts.push([r*Math.cos(j*TAU/16),p[1],r*Math.sin(j*TAU/16)]);
});
// Include the pulled-out wedge in the fit, including square edges and upper tiers.
if(STUDIO&&cur.slice&&!cur.served&&showWedge()){
 var sweep=state.R*((state.sfMax||1)+.42);
 for(i=0;i<24;i++){
  a=i/24*TAU;var dx=Math.cos(a)*sweep,dz=Math.sin(a)*sweep;
  pts.push([dx,0,dz],[dx,top+.05,dz]);
 }
}
if(cur.slice&&!cur.served&&!STUDIO){
 var extent=state.R*(state.sfMax||1),reach=state.R*.42;
 for(i=-2;i<=2;i++){
  a=state.wc+state.wedge*i/4;
  var wx=Math.cos(a)*extent,wz=Math.sin(a)*extent+reach;
  pts.push([wx,0,wz],[wx,top+.05,wz]);
 }
}
var cy=spinning?1:Math.cos(cam.yaw),sy=spinning?0:Math.sin(cam.yaw);
if(guide){var pc=[cy*(sh+plate+.25),STUDIO?state.floor:-.06,-sy*(sh+plate+.25)];for(i=0;i<12;i++){a=i/12*TAU;
 var px=pc[0]+Math.cos(a)*plate*1.06,pz=pc[2]+Math.sin(a)*plate*1.06;
 pts.push([px,pc[1],pz]);if(cur.served)pts.push([px,state.H,pz])}}
var t=[cy*off,yc,-sy*off],P=persp(STUDIO?.36:.52,asp,.1,90),xl=STUDIO?.833:cur.slice?(cur.served?.95:.89)-inset.x:guide?.84:.92,yl=(guide?.7:cur.slice?.78:.86)-inset.y,yh=(cur.slice?.82:.9)-inset.y,cp=Math.cos(cam.pitch),spch=Math.sin(cam.pitch);
function fits(d){var e=[t[0]+sy*cp*d,t[1]+spch*d,t[2]+cy*cp*d],M=mul(P,look(e,t).m);for(var j=0;j<pts.length;j++){var p=pts[j],w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];if(w<=.1)return false;var x=(M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w,y=(M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w;if(x<-xl||x>xl||y<-yl||y>yh)return false}return true}
var lo=1,hi=90;for(i=0;i<16;i++){var mid=(lo+hi)/2;if(fits(mid))hi=mid;else lo=mid}
return{d:hi,y:yc,off:off}}
function eye(){var f=cam.fit||{d:5,y:.4,off:0},d=f.d*cam.zoom,cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),t=[cy*f.off,f.y,-sy*f.off];return{e:[t[0]+sy*Math.cos(cam.pitch)*d,t[1]+Math.sin(cam.pitch)*d,t[2]+cy*Math.cos(cam.pitch)*d],t:t}}
function persp(f,a,n,fa){var t=1/Math.tan(f/2),nf=1/(n-fa);return[t/a,0,0,0,0,t,0,0,0,0,(fa+n)*nf,-1,0,0,2*fa*n*nf,0]}
function look(e,c){var z=nrm(sub(e,c)),x=nrm(cross([0,1,0],z)),y=cross(z,x);return{m:[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1],x:x,y:y}}
function mul(a,b){var o=new Array(16);for(var i=0;i<4;i++)for(var j=0;j<4;j++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}
canvas.addEventListener('pointerdown',function(e){if(STUDIO){shotMove=null;tiltIntent=0;tilting=false}plateSpeed=0;pauseOrbit(2500);canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId);pointers[e.pointerId]=[e.clientX,e.clientY];cam.ty=null;var ids=Object.keys(pointers);if(ids.length===2){downAt=null;plateDrag=null;var a=pointers[ids[0]],b=pointers[ids[1]];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:cam.zoom}}else if(ids.length===1&&overPlate(e.clientX,e.clientY)){plateDrag=e.pointerId;downAt=null}else downAt={x:e.clientX,y:e.clientY,t:performance.now()};wake()});
canvas.addEventListener('pointermove',function(e){var p=pointers[e.pointerId];if(!p)return;var ids=Object.keys(pointers);if(ids.length>=2&&pinch){pointers[e.pointerId]=[e.clientX,e.clientY];var a=pointers[ids[0]],b=pointers[ids[1]];cam.zoom=Math.max(.5,Math.min(1.6,pinch.z*pinch.d/Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1]))));wake();return}var dx=e.clientX-p[0],dy=e.clientY-p[1];pointers[e.pointerId]=[e.clientX,e.clientY];if(plateDrag===e.pointerId){plateAngle+=dx*.018;plateSpeed=Math.max(-1.8,Math.min(1.8,dx*.35));plateMoved=performance.now();wake();return}if(STUDIO){
 var width=Math.max(1,canvas.clientWidth);
 portraitTurn-=dx*3.6/width;
 // Keep tiny diagonal drift out of a horizontal swipe. Drag down to see the top.
 if(!tilting){
   tiltIntent+=dy;
   tilting=Math.abs(tiltIntent)>8;
   dy=tilting?tiltIntent-Math.sign(tiltIntent)*8:0;
 }
 portraitTilt=Math.max(.14,Math.min(1.55,cam.pitch+portraitTilt+dy*2.45/width))-cam.pitch;
}else{cam.yaw-=dx*.011;cam.pitch=Math.max(.08,Math.min(1.45,cam.pitch+dy*.006))}wake()});
function up(e){if(!pointers[e.pointerId])return;delete pointers[e.pointerId];pauseOrbit(2500);if(plateDrag===e.pointerId){plateDrag=null;if(performance.now()-plateMoved>75)plateSpeed=0;wake()};if(Object.keys(pointers).length<2)pinch=null;if(!STUDIO&&e.type==='pointerup'&&downAt&&Math.hypot(e.clientX-downAt.x,e.clientY-downAt.y)<8&&performance.now()-downAt.t<260){var now=performance.now();if(now-lastTap<320){cam.ty=nearestYaw(-.5);cam.tp=cur&&cur.view==='top'?1.38:.42;cam.zoom=1}else{poke()}lastTap=now}downAt=null;wake()}
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);
canvas.addEventListener('wheel',function(e){e.preventDefault();if(STUDIO)shotMove=null;pauseOrbit(2500);cam.zoom=Math.max(.5,Math.min(1.6,cam.zoom*(1+e.deltaY*.001)));wake()},{passive:false});
function poke(){if(cur&&!cur.reduceMotion){anim.pop=0;sparkle(10)}}
function sparkle(n){if(cur&&cur.reduceMotion)return;var r=rng((performance.now()|0)+n);for(var i=0;i<n;i++){var a=r()*TAU,d=(state.R||1)*(.4+r()*.8);anim.sparks.push({p:[Math.cos(a)*d,(state.H||.9)*(.3+r()*.9),Math.sin(a)*d],t:-r()*.25,c:[[1,.86,.45],[1,1,1],[1,.5,.78]][i%3]})}}

// ---------- updates from the app ----------
function layout(c){return JSON.stringify([c.sizeKg,c.slice,c.candleStyle,c.sprinkles,c.look,c.interior,c.shape,c.icing,c.border,c.tiers.map(function(t){return[t.w,t.h]}),c.digits,c.topper!==null,c.flower,c.balloons,c.guide,!!c.message])}
function describe(c){var n=c.tiers.length;return'Interactive 3D cake illustration: '+n+'-tier '+c.shape+' cake, '+(c.icing==='hard'?'hard fondant':'soft cream')+' icing'+(c.message?', message '+c.message:'')+(c.candleStyle?', with candles':'')+(c.digits?', number '+c.digits:'')+(c.topper!==null?', topper':'')+(c.slice?', slice view':'')}
// Animate appended letters only; deleting or replacing text keeps the remainder visible.
function messageReveal(oldText,text,x0,x1,motion){if(!motion||!text||(oldText&&text.indexOf(oldText)!==0))return{from:x1,to:x1,progress:1};return{from:oldText?x0+(x1-x0)*oldText.length/Math.max(1,text.length):x0,to:x1,progress:0}}
function apply(cfg){if(!cfg||typeof cfg!=='object'||!Array.isArray(cfg.tiers)||!cfg.tiers.length)return;var prev=cur;cur=cfg;
if(!prev||canOrbit(prev)!==canOrbit(cfg))pauseOrbit(750);
var structural=!prev||layout(prev)!==layout(cfg);var motion=!cfg.reduceMotion&&!!prev;
if(!prev||prev.served!==cfg.served){plateSpeed=0;plateAngle=1.16;plateDrag=plateBounds=null;anim.serve=cfg.served&&motion?0:1;cam.zoom=1}
if(structural){var old=prev?{R:state.R,H:state.H,n:state.T.length}:null;build(cfg);
 if(motion){if(cfg.view!=='message'&&cfg.served===prev.served&&cfg.slice===prev.slice)anim.pop=0;
  // A new size grows or shrinks in place; added tiers drop onto the stack.
  if(old.n===state.T.length&&(Math.abs(old.R-state.R)>.005||Math.abs(old.H-state.H)>.005)){anim.grow=0;anim.growFrom=[old.R/state.R,old.H/state.H]}
  for(var i=old.n;i<state.T.length;i++)anim.drop[i]=0;
  if(cfg.candleStyle&&cfg.candleStyle!==prev.candleStyle){anim.candle=0;anim.flames=0}
  if(cfg.sprinkles&&!prev.sprinkles)anim.sprinkle=0;
  if((cfg.digits&&cfg.digits!==prev.digits)||(cfg.topper!==null&&prev.topper===null)||(cfg.flower&&!prev.flower))anim.deco=0;
  if(cfg.look.fruit&&prev.look.fruit!==cfg.look.fruit)anim.fruit=0;if(cfg.look.drip&&prev.look.drip!==cfg.look.drip)anim.drip=0;sparkle(14)}
 if(cfg.slice!==(prev&&prev.slice)){anim.slice=cfg.slice?1:0;if(!motion)anim.sliceT=anim.slice;if(cfg.slice&&!STUDIO){cam.zoom=1;cam.ty=nearestYaw(.32);cam.tp=Math.min(cam.pitch,.5)}}}
else if(prev.topper!==cfg.topper)drawTopper(cfg);
if(prev&&prev.message!==cfg.message){if(!structural)drawMessage(cfg);var reveal=messageReveal(prev.message||'',cfg.message,state.msgX0||0,state.msgX1||1,motion);anim.revealTo=reveal.to;anim.revealFrom=reveal.from;anim.reveal=reveal.progress}
var writing=cfg.view==='message'||cfg.view==='front',pitch=cfg.view==='top'?1.38:cfg.view==='message'?1.16:.42;
if(STUDIO&&(!prev||prev.portraitView!==cfg.portraitView)){
 pitch=cfg.portraitView==='angle'?PI/4:cfg.portraitView==='macro'?.235:cfg.slice?.35:cfg.message?.46:.375;
 var zoom=cfg.portraitView==='macro'?.61:1;
 var yaw=cfg.portraitView==="macro"?-.36:cfg.slice?-.55:cfg.message?-.08:-.39;
 portraitTilt=portraitTurn=0;
 if(prev&&!cfg.reduceMotion){
   // Keep the customer's orientation for whole views. Face the cut towards
   // the lens for a detail view, taking the shorter arc around the plate.
   shotMove={t:0,pitch:cam.pitch,toPitch:pitch,zoom:cam.zoom,toZoom:zoom,
     yaw:cam.yaw,toYaw:cfg.slice?nearestYaw(yaw):cam.yaw};
 }else{shotMove=null;cam.pitch=pitch;cam.zoom=zoom;if(!prev||cfg.slice)cam.yaw=yaw}
 cam.tp=cam.ty=null;
}if(!prev){anim.revealFrom=anim.revealTo=1;anim.reveal=1;cam.pitch=pitch;if(writing)cam.yaw=0}
else if(prev.view!==cfg.view){cam.tp=pitch;cam.ty=writing?nearestYaw(0):cam.yaw;cam.zoom=1;if(!motion){cam.pitch=cam.tp;cam.yaw=cam.ty}}
tintTarget={t:[0,1,2].map(function(i){return lin((cfg.tiers[i]||cfg.tiers[cfg.tiers.length-1]).colour)}),acc:lin(cfg.accent)};
if(!motion){tints={t:tintTarget.t.map(function(c){return c.slice()}),acc:tintTarget.acc.slice()}}else if(JSON.stringify(prev.tiers.map(function(t){return t.colour}))!==JSON.stringify(cfg.tiers.map(function(t){return t.colour}))||prev.accent!==cfg.accent)sparkle(8);
note.textContent='';canvas.setAttribute('aria-label',describe(cfg));wake()}
var snapshotKey=null;window.cakeSnapshot=function(key){if(typeof key==='string'&&key.length<10000){snapshotKey=key;wake()}};
window.cakeUpdate=apply;window.addEventListener('message',function(e){var d=e&&e.data;if(d&&d.type==='cake-config')apply(d.config);else if(d&&d.type==='cake-snapshot-request')window.cakeSnapshot(d.key)});

// ---------- render loop ----------
var frame=null,last=0,time=0,framing=null;
// Flames and decorations animate independently of the camera. Only refit
// after a design update, viewport resize or rotation.
function cameraTarget(w,h){
 var yaw=STUDIO||canOrbit(cur)?0:cam.yaw;
 if(!framing||framing.design!==cur||framing.w!==w||framing.h!==h||framing.yaw!==yaw||framing.pitch!==cam.pitch){
  framing={design:cur,w:w,h:h,yaw:yaw,pitch:cam.pitch,target:fitTarget(w/h,controlInset(w,h))};
 }
 return framing.target;
}
function wake(){if(!frame&&!document.hidden){last=performance.now();frame=requestAnimationFrame(draw)}}
function ease(t){t=Math.min(1,Math.max(0,t));return 1-Math.pow(1-t,3)}
function easeBack(t){t=Math.min(1,Math.max(0,t));var c=1.4;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)}
function bounce(t){t=Math.min(1,Math.max(0,t));var n=7.5625,d=2.75;if(t<1/d)return n*t*t;if(t<2/d)return n*(t-=1.5/d)*t+.75;if(t<2.5/d)return n*(t-=2.25/d)*t+.9375;return n*(t-=2.625/d)*t+.984375}
function useMesh(m){var A=MESH.a;[['aP','p',3],['aN','n',3],['aC','c',3],['aK','k',2]].forEach(function(x){gl.bindBuffer(gl.ARRAY_BUFFER,m.b[x[1]]);gl.enableVertexAttribArray(A[x[0]]);gl.vertexAttribPointer(A[x[0]],x[2],gl.FLOAT,false,0,0)})}
function tintFor(m){return m.tint==='acc'?tints.acc:typeof m.tint==='number'?tints.t[m.tint]:[1,1,1]}
function sprite(tex,c,ax,ay,a){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(SPRITE.u.uTex,0);gl.uniform1f(SPRITE.u.uMode,0);gl.uniform1f(SPRITE.u.uA,a);gl.uniform1f(SPRITE.u.uReveal,1.1);gl.uniform3fv(SPRITE.u.uWedge,[0,0,0]);gl.uniform3fv(SPRITE.u.uC,c);gl.uniform3fv(SPRITE.u.uAx,ax);gl.uniform3fv(SPRITE.u.uAy,ay);gl.drawArrays(gl.TRIANGLES,0,6)}
function draw(now){frame=null;var dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;time+=dt;var reduce=cur&&cur.reduceMotion,busy=false;
var turning=STUDIO&&(stepShot(dt)||stepTurn(dt));
if(turning)busy=true;
var settlingSlice=cur&&(anim.sliceT!==anim.slice||(cur.served&&(anim.serve<1||(!reduce&&Math.abs(plateSpeed)>.02))));
var interactive=STUDIO&&(turning||settlingSlice||Object.keys(pointers).length>0);
if(interactive&&settlingSlice)busy=true;
var dpr=Math.min(window.devicePixelRatio||1,lite?1.25:2),w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!cur){return}dpr=STUDIO?Math.min(4,960/Math.max(w,h)):Math.min(dpr,Math.sqrt((lite?480000:1350000)/(w*h)));if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
if(STUDIO)portraitDepth();
gl.viewport(0,0,canvas.width,canvas.height);
// Motion state
if(!Object.keys(pointers).length){if(cur.served&&!reduce&&Math.abs(plateSpeed)>.02){plateAngle+=plateSpeed*dt;plateSpeed*=Math.exp(-dt*7.5);busy=true}if(cam.ty!=null){cam.yaw+=(cam.ty-cam.yaw)*(reduce?1:1-Math.exp(-dt*6));cam.pitch+=(cam.tp-cam.pitch)*(reduce?1:1-Math.exp(-dt*6));if(Math.abs(cam.ty-cam.yaw)<.002&&Math.abs(cam.tp-cam.pitch)<.002){cam.ty=null}busy=true}}
if(orbit(now,dt))busy=true;
var inset=controlInset(w,h),target=cameraTarget(w,h);if(!cam.fit||reduce||Object.keys(pointers).length||cur.view==='message'||cur.view==='front')cam.fit={d:target.d,y:target.y,off:target.off};else{var kf=1-Math.exp(-dt*(cur.slice?7:2.4)),moving=false;['d','y','off'].forEach(function(k){var dv=target[k]-cam.fit[k];cam.fit[k]+=dv*kf;if(Math.abs(dv)>.002)moving=true});if(moving)busy=true}
if(tintTarget){var k=reduce?1:1-Math.exp(-dt*8),diff=0;for(var ti=0;ti<3;ti++)for(var i=0;i<3;i++){tints.t[ti][i]+=(tintTarget.t[ti][i]-tints.t[ti][i])*k;diff+=Math.abs(tintTarget.t[ti][i]-tints.t[ti][i])}for(i=0;i<3;i++){tints.acc[i]+=(tintTarget.acc[i]-tints.acc[i])*k;diff+=Math.abs(tintTarget.acc[i]-tints.acc[i])}if(diff>.004)busy=true}
['candle','sprinkle','fruit','drip','flames','deco'].forEach(function(key){if(anim[key]<1){anim[key]=Math.min(1,anim[key]+dt*(key==='drip'?.7:key==='flames'?1.2:1.4));busy=true}});
if(anim.grow<1){anim.grow=reduce?1:Math.min(1,anim.grow+dt/.7);busy=true}
for(i=0;i<3;i++)if(anim.drop[i]<1){anim.drop[i]=reduce?1:Math.min(1,anim.drop[i]+dt/.85);busy=true}
if(anim.pop<1.4){anim.pop+=dt;busy=true}
if(anim.reveal<1){anim.reveal=Math.min(1,anim.reveal+dt/Math.max(.35,Math.min(1.5,(anim.revealTo-anim.revealFrom)*3)));busy=true}
// Apply a single easing curve to the cut instead of easing an already eased offset.
if(anim.sliceT!==anim.slice){
 var step=reduce?1:dt/.52;
 anim.sliceT=anim.slice?Math.min(1,anim.sliceT+step):Math.max(0,anim.sliceT-step);
 if(anim.sliceT!==anim.slice)busy=true;
}
anim.sparks=anim.sparks.filter(function(s){s.t+=dt;return s.t<.9});if(anim.sparks.length)busy=true;
var pt=anim.pop,sq=reduce||pt>=1.4?0:Math.sin(pt*PI*3.2)*Math.exp(-pt*3.6)*.07,squash=[1+sq*.5,1-sq,-.06];
var E=eye(),L=look(E.e,E.t),projection=persp(STUDIO?.36:.52,w/h,.1,90);
projection[8]=inset.x;projection[9]=inset.y;
var VP=mul(projection,L.m);
var cyw=Math.cos(cam.yaw),syw=Math.sin(cam.yaw),right=[cyw,0,-syw],toward=[syw,0,cyw];
var gg=anim.grow<1?easeBack(anim.grow):1,gs=[anim.growFrom[0]+(1-anim.growFrom[0])*gg,anim.growFrom[1]+(1-anim.growFrom[1])*gg];
function dropY(tier){return tier!=null&&anim.drop[tier]<1?(1-bounce(anim.drop[tier]))*1.6:0}
var topDrop=dropY(state.T.length-1);
var plateR=plateRadius();if(cur.guide||cur.served)state.platePos=add(scl(right,(state.Rb||1.2)*(state.sfMax||1)+plateR+.25),[toward[0]*.12,STUDIO?state.floor:-.06,toward[2]*.12]);
// Backdrop
gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);gl.useProgram(SPRITE.p);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(SPRITE.a.aUV);gl.vertexAttribPointer(SPRITE.a.aUV,2,gl.FLOAT,false,0,0);
if(CAMERA_MODE){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}else{
var bg=cur.backdrop;gl.uniform1f(SPRITE.u.uScreen,1);gl.uniform1f(SPRITE.u.uMode,4);gl.uniform1f(SPRITE.u.uAspect,w/h);if(STUDIO)gl.uniform1f(SPRITE.u.uPitch,.42);gl.uniform3fv(SPRITE.u.uCol,lin(bg[0]).map(function(c){return Math.pow(c,1/2.2)}));gl.uniform3fv(SPRITE.u.uCol2,lin(bg[1]).map(function(c){return Math.pow(c,1/2.2)}));gl.drawArrays(gl.TRIANGLES,0,6);
}
gl.uniform1f(SPRITE.u.uScreen,0);gl.uniformMatrix4fv(SPRITE.u.uVP,false,VP);gl.uniform3fv(SPRITE.u.uSquash,squash);
// Contact shadows
gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);if(STUDIO){
 // Broad cast shadow, under-rim shade and contact ring on the tabletop.
 function plateShadow(radius,strength,dx,dz){
  var size=state.platter/state.sfMax;
  gl.uniform1f(SPRITE.u.uMode,SHAPE.sq?2.25:2);gl.uniform1f(SPRITE.u.uA,strength);
  gl.uniform3fv(SPRITE.u.uC,[dx*size,state.floor,dz*size]);
  gl.uniform3fv(SPRITE.u.uAx,[radius*size,0,0]);
  gl.uniform3fv(SPRITE.u.uAy,[0,0,radius*size]);
  gl.drawArrays(gl.TRIANGLES,0,6);
 }
 plateShadow(1.31,.37,.05,-.03);
 plateShadow(1.055,.62,.017,-.008);
 plateShadow(.962,.92,0,0);
}else{
var Rs=(state.Rb||1.3)*(state.sfMax||1)*1.3*gs[0];gl.uniform1f(SPRITE.u.uMode,2);gl.uniform1f(SPRITE.u.uA,.42);gl.uniform3fv(SPRITE.u.uC,[0,-.062,0]);gl.uniform3fv(SPRITE.u.uAx,[Rs,0,0]);gl.uniform3fv(SPRITE.u.uAy,[0,0,Rs]);gl.drawArrays(gl.TRIANGLES,0,6);
}
if((cur.guide||cur.served)&&state.platePos){gl.uniform1f(SPRITE.u.uA,.5);gl.uniform3fv(SPRITE.u.uC,add(state.platePos,[0,-.004,0]));gl.uniform3fv(SPRITE.u.uAx,[1.25*plateR,0,0]);gl.uniform3fv(SPRITE.u.uAy,[0,0,1.25*plateR]);gl.drawArrays(gl.TRIANGLES,0,6)}
gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
// Cake
gl.useProgram(MESH.p);
if(STUDIO){gl.uniform1f(MESH.u.uMood,cur.lighting==="golden"?1:cur.lighting==="soft"?-1:0);gl.uniform1f(MESH.u.uInteractive,interactive?1:0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,lamp.tex);gl.uniform1i(MESH.u.uDepth,1);gl.uniform2fv(MESH.u.uBounds,lamp.bounds);gl.activeTexture(gl.TEXTURE0)}
gl.uniformMatrix4fv(MESH.u.uVP,false,VP);gl.uniform3fv(MESH.u.uEye,E.e);gl.uniform3fv(MESH.u.uSquash,squash);
var st=anim.sliceT*anim.sliceT*(3-2*anim.sliceT),off=[Math.cos(state.wc||0)*.42*(state.R||1)*st,.05*st,Math.sin(state.wc||0)*.42*(state.R||1)*st];
// Lift the actual cut meshes, carry them across, and settle the base on the porcelain.
var turnC=1,turnS=0;
if(cur.served&&state.platePos){
 anim.serve=reduce?1:Math.min(1,anim.serve+dt/.78);if(anim.serve<1)busy=true;
 var carry=anim.serve*anim.serve*(3-2*anim.serve),centre=state.R*.54;
 var turn=sliceTurn(cam.yaw,plateAngle,carry);
 turnC=Math.cos(turn);turnS=Math.sin(turn);
 // Project the plate and the top of the slice in CSS pixels, even after a pinch or resize.
 var base=proj(VP,state.platePos,w,h),cap=proj(VP,add(state.platePos,[0,state.H,0]),w,h);
 var rim=proj(VP,add(state.platePos,scl(right,plateR)),w,h),front=proj(VP,add(state.platePos,scl(toward,plateR)),w,h);
 var radius=Math.max(22,Math.abs(rim[0]-base[0]));
 plateBounds={left:base[0]-radius,right:Math.max(base[0],cap[0])+radius,top:cap[1]-radius*Math.sin(cam.pitch)-6,bottom:Math.max(front[1]+6,base[1]+12)};
 var landing=add(state.platePos,[-turnS*centre,.022,-turnC*centre]);
 off=add(scl(off,1-carry),scl(landing,carry));off[1]+=Math.sin(Math.PI*carry)*.42;
}
meshes.forEach(function(m){if(m.piece==='slice'&&!showWedge())return;var T=m.piece==='slice'?off.slice():[0,0,0],S=[gs[0],gs[1],gs[0]];
 if(m.kind==='plate'){if(!cur.guide&&!cur.served)return;T=state.platePos.slice();S=[plateR,1,plateR]}
 else if(m.kind==='balloon'){if(!reduce){T[1]+=Math.sin(time*1.3+m.seed)*.04;busy=true}}
 T[1]+=dropY(m.tier);
 if(m.kind==='candle'||m.kind==='wire')T[1]+=(1-bounce(anim.candle))*.9;if(m.kind==='sprinkle')T[1]+=(1-ease(anim.sprinkle))*.7;if(m.kind==='fruit')T[1]+=(1-bounce(anim.fruit))*.6;if(m.kind==='flower')T[1]+=(1-bounce(anim.deco))*.7;
 gl.uniform2f(MESH.u.uTurn,m.piece==="slice"?turnC:1,m.piece==="slice"?turnS:0);gl.uniform3fv(MESH.u.uT,T);gl.uniform3fv(MESH.u.uS,S);gl.uniform3fv(MESH.u.uTint,tintFor(m));gl.uniform1f(MESH.u.uGrow,m.kind==='drip'?ease(anim.drip):1);gl.uniform1f(MESH.u.uTop,m.kind==='drip'?state.top.y0+state.top.H-state.top.b:-99);gl.uniform1f(MESH.u.uGloss,m.mat.gloss);gl.uniform1f(MESH.u.uSheen,m.mat.sheen);if(STUDIO)gl.uniform1f(MESH.u.uPiping,m.kind==="rosette"||m.kind==="pipe"?1:0);gl.uniform1f(MESH.u.uMetal,m.mat.metal);useMesh(m);gl.drawArrays(gl.TRIANGLES,0,m.count)});
[MESH.a.aN,MESH.a.aC,MESH.a.aK].forEach(function(a){gl.disableVertexAttribArray(a)});
// Piped message, toppers, flames and sparkles
gl.useProgram(SPRITE.p);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(SPRITE.a.aUV);gl.vertexAttribPointer(SPRITE.a.aUV,2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
// White Cake City marks turn with the original pink board.
if(boardReady){var br=state.R*gs[0],rimW=Math.max(.05,(state.Rb-state.R)*gs[0]),rh=Math.min(.1*br,rimW*.42);var marks=STUDIO&&SHAPE.sq?4:3;for(var bi=0;bi<marks;bi++){var ba=bi*TAU/marks,k2=sf(PI/2-ba),bs=Math.sin(ba),bc=Math.cos(ba),mid=(br+rimW*.5)*k2;sprite(boardTex,[bs*mid,.003,bc*mid],[bc*rh*1.8,0,-bs*rh*1.8],[-bs*rh,0,-bc*rh],1)}}
if(msgReady&&cur.message){var tR=state.top.R*gs[0],mw=tR*.68*(cur.candleStyle||cur.look.fruit?1:1.16)*(cur.shape==='square'?1.08:1);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,msgTex);gl.uniform1i(SPRITE.u.uTex,0);gl.uniform1f(SPRITE.u.uMode,0);gl.uniform1f(SPRITE.u.uA,1);gl.uniform1f(SPRITE.u.uReveal,anim.revealFrom+(anim.revealTo-anim.revealFrom)*ease(anim.reveal)+(anim.reveal>=1?1:0));gl.uniform3fv(SPRITE.u.uWedge,[cur.slice&&(STUDIO||anim.sliceT>.02)?1:0,state.wc||0,(state.wedge||0)/2]);gl.uniform3fv(SPRITE.u.uC,[0,(state.topY||1)*gs[1]+.004+topDrop,(state.msgZ||0)*gs[0]]);gl.uniform3fv(SPRITE.u.uAx,[mw,0,0]);gl.uniform3fv(SPRITE.u.uAy,[0,0,-mw/2]);gl.drawArrays(gl.TRIANGLES,0,6)}
var bill=nrm([right[0],0,right[2]]),dl=(1-bounce(anim.deco))*.8;
if(topperReady&&state.deco.topper){var tp=state.deco.topper,hw=tp.w/2*gs[0],hh=tp.h/2*gs[0];sprite(topperTex,[tp.x*gs[0],tp.y*gs[1]+hh+topDrop+dl,tp.z*gs[0]],scl(bill,hw),[0,hh,0],1)}
if(digitReady&&state.deco.digits){var dg=state.deco.digits,dw=dg.w/2*gs[0],dh=dg.h/2*gs[0];sprite(digitTex,[dg.x*gs[0],dg.y*gs[1]+dh+topDrop+dl,dg.z*gs[0]],scl(bill,dw),[0,dh,0],1)}
gl.blendFunc(gl.ONE,gl.ONE);
function place(p,piece){var q=[p[0]*gs[0],p[1]*gs[1]+topDrop,p[2]*gs[0]];return piece==='slice'?add([turnC*q[0]+turnS*q[2],q[1],turnC*q[2]-turnS*q[0]],off):q}
if(anim.candle>=1||cur.flower){var fa=ease(anim.flames);flames.forEach(function(f){if(f.piece==='slice'&&!showWedge())return;if(f.seed!==9&&anim.candle<1)return;var c=place(f.p,f.piece);if(f.seed===9)c[1]+=(1-bounce(anim.deco))*.7;var sz=.055*(1+(reduce?0:.08*Math.sin(time*11+f.seed*2.1)));gl.uniform1f(SPRITE.u.uMode,1);gl.uniform1f(SPRITE.u.uTime,reduce?0:time);gl.uniform3fv(SPRITE.u.uCol,[f.seed,0,0]);gl.uniform1f(SPRITE.u.uA,f.seed===9?1:fa);gl.uniform3fv(SPRITE.u.uC,c);gl.uniform3fv(SPRITE.u.uAx,scl(L.x,sz*.75));gl.uniform3fv(SPRITE.u.uAy,scl(L.y,sz*1.5));gl.drawArrays(gl.TRIANGLES,0,6)});if(flames.length)busy=busy||!reduce}
// Sparklers fizz with short-lived embers.
if(sparklers.length&&anim.candle>=1){var er=rng((now|0)+7),cap=lite?60:160;sparklers.forEach(function(s){if(s.piece==='slice'&&!showWedge())return;var c=place(s.p,s.piece),glow=.09*(1+(reduce?0:.35*Math.sin(time*23+s.seed*3)));gl.uniform1f(SPRITE.u.uMode,3);gl.uniform1f(SPRITE.u.uA,1);gl.uniform3fv(SPRITE.u.uCol,[1,.82,.45]);gl.uniform3fv(SPRITE.u.uC,c);gl.uniform3fv(SPRITE.u.uAx,scl(L.x,glow));gl.uniform3fv(SPRITE.u.uAy,scl(L.y,glow));gl.drawArrays(gl.TRIANGLES,0,6);
 if(!reduce)for(var n=0;n<(lite?1:3)&&anim.embers.length<cap;n++){var a=er()*TAU,el=er()*.9-.2,sp=.5+er()*.8;anim.embers.push({p:c.slice(),v:[Math.cos(a)*Math.cos(el)*sp,Math.sin(el)*sp+.2,Math.sin(a)*Math.cos(el)*sp],t:0,life:.25+er()*.35})}});
 anim.embers=anim.embers.filter(function(p){p.t+=dt;p.v[1]-=2.6*dt;p.p=add(p.p,scl(p.v,dt));return p.t<p.life});anim.embers.forEach(function(p){var life=1-p.t/p.life,sz=.022*life+.006;gl.uniform1f(SPRITE.u.uA,life);gl.uniform3fv(SPRITE.u.uCol,[1,.75+.2*life,.35]);gl.uniform3fv(SPRITE.u.uC,p.p);gl.uniform3fv(SPRITE.u.uAx,scl(L.x,sz));gl.uniform3fv(SPRITE.u.uAy,scl(L.y,sz));gl.drawArrays(gl.TRIANGLES,0,6)});if(!reduce)busy=true}else anim.embers=[];
anim.sparks.forEach(function(s){if(s.t<0)return;var life=s.t/.9,a=Math.sin(life*PI),sz=.06+.07*life;gl.uniform1f(SPRITE.u.uMode,3);gl.uniform1f(SPRITE.u.uA,a);gl.uniform3fv(SPRITE.u.uCol,s.c);gl.uniform3fv(SPRITE.u.uC,add(s.p,[0,life*.15,0]));gl.uniform3fv(SPRITE.u.uAx,scl(L.x,sz));gl.uniform3fv(SPRITE.u.uAy,scl(L.y,sz));gl.drawArrays(gl.TRIANGLES,0,6)});
gl.depthMask(true);gl.disable(gl.BLEND);
if(cur.guide)drawGuide(VP,w,h,right,toward,gs);
if(STUDIO&&moving)interactive=true;
if(snapshotKey&&!interactive){try{
 var png=canvas.toDataURL('image/png');
 if(STUDIO&&(!png.startsWith("data:image/png;base64,")||png.length>1900000)){
  // Keep detailed scenes under the native bridge's payload ceiling.
  var smaller=document.createElement('canvas');
  smaller.width=smaller.height=580;
  smaller.getContext('2d').drawImage(canvas,0,0,580,580);
  png=smaller.toDataURL('image/png');
 }
 if(STUDIO&&!png.startsWith("data:image/png;base64,"))throw Error("capture");
 var capture={type:'cake-preview',key:snapshotKey,uri:png};if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(capture));else window.parent.postMessage(capture,'*')}catch(captureError){if(STUDIO){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage('cake-capture-failed');else window.parent.postMessage('cake-capture-failed','*')}}snapshotKey=null}
if(busy||(!STUDIO&&Object.keys(pointers).length))frame=requestAnimationFrame(draw)}
window.addEventListener('resize',wake);if(window.ResizeObserver)new ResizeObserver(wake).observe(canvas);document.addEventListener('visibilitychange',function(){
 pauseOrbit(750);
 if(document.hidden){
  if(frame)cancelAnimationFrame(frame);
  portraitTilt=portraitTurn=0;
  frame=null;pointers={};pinch=plateDrag=downAt=null;
 }else wake();
});
apply(INITIAL);
}catch(err){fail('Restoring your design…')}
})();`;
