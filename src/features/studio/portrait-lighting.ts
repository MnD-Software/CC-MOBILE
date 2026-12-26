import { portraitBackground } from "./portrait-background";

// Only the opt-in still portrait uses the second render pass. The WebView
// renders its existing icing, fruit and decorations from the window's angle
// once, then projects that depth map onto the cake from the camera.
const lightSpace = `
uniform vec2 uBounds;
vec3 windowSpace(vec3 p){
  p.y -= uBounds.y;
  vec3 light=normalize(vec3(-.78,.98,.48));
  vec3 side=normalize(vec3(light.z,0.,-light.x));
  return vec3(dot(p,side),dot(p,cross(light,side)),-dot(p,light))/uBounds.x;
}
`;

const surface = `
varying vec3 vN,vC,vW;
varying vec2 vK;
uniform vec3 uEye,uTint;
uniform float uGloss,uMetal,uSheen;
uniform sampler2D uDepth;
float grain(vec3 p){
  p=fract(p*vec3(.1031,.103,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float lightAmount(vec3 n,float random){
  vec3 pos=windowSpace(vW+n*.004)*.5+.5;
  vec2 offset=vec2(cos(random*6.283),sin(random*6.283));
  float visibility=0.;
  for(int j=0;j<16;j++){
    float radius=(float(j)+.5)/16.;
    vec2 sampleAt=pos.xy+offset*(.002+.012*radius)/uBounds.x;
    vec2 z=texture2D(uDepth,sampleAt).rg;
    visibility+=smoothstep(-.001,.001,dot(z,vec2(1.,1./255.))-pos.z+.0008+radius*.004);
    offset=mat2(-.737,.675,-.675,-.737)*offset;
  }
  return visibility/16.;
}
void main(){
  vec3 n=normalize(vN),v=normalize(uEye-vW);
  vec3 base=mix(vC,vC*uTint,vK.x);
  float fleck=grain(floor(vW*294.));
  float crumb=grain(floor(vW*112.));
  float cream=(1.-smoothstep(.19,.45,uGloss))*uSheen;
  float swipe=sin(vW.y*184.+.9*sin(vW.x*13.+vW.z*9.)+.3*sin(vW.z*28.));
  float swirl=sin(length(vW.xz)*92.+sin(vW.x*19.));
  float ridge=mix(swipe,swirl,abs(n.y));
  n=normalize(n+cream*(vec3(fleck-.5,crumb-.5,.5-fleck)*.105+
    mix(vec3(0.,1.,0.),vec3(vW.x,0.,vW.z),abs(n.y))*.058*ridge));
  base*=1.+cream*(.044*ridge+.09*(fleck-.5)-.19*step(.967,crumb));
  base*=mix(1.,.6+.65*crumb,vK.y);
  vec3 key=normalize(vec3(-.78,.98,.48));
  float direct=max(0.,dot(n,key));
  float soft=lightAmount(n,grain(vec3(gl_FragCoord.xy,.7)));
  float bounce=.24+.14*n.y+.15*max(0.,dot(n,normalize(vec3(.9,.1,.4))));
  vec3 col=base*(vec3(1.,.92,.88)*bounce*(.68+.32*soft)+
    vec3(1.04,1.,.96)*direct*soft*.90);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  col+=vec3(1.,.85,.72)*rim*(.035+.18*max(0.,dot(n,vec3(.6,.4,-.7))));
  vec3 reflected=reflect(-v,n);
  float windowLight=max(0.,dot(reflected,key));
  float spec=pow(windowLight,10.+uGloss*48.)*soft;
  col+=mix(vec3(1.),base,uMetal)*spec*(.036+uGloss*uGloss*.65);
  col+=base*.034*max(n.y,0.);
  col=pow(clamp(col/(.94+.13*col),0.,1.),vec3(.45455));
  gl_FragColor=vec4(col+(fleck-.5)*.011,1.);
}
`;

// Soft window light and an out-of-focus blush wall above a honed stone counter.
// Only embedded in the still portrait, never in the rotating editor.
const backdrop = `
else if(uMode>4.5){gl_FragColor=texture2D(uTex,vec2(p.x*.5+.5,.5-p.y*.5));}
else {
  vec2 q=vec2(p.x*uAspect,p.y);
  float edge=smoothstep(.01,.13,q.y);
  float sun=dot(q,vec2(.94,.37));
  float light=1.-smoothstep(-.72,.81,sun);
  float frame=smoothstep(.015,.15,abs(sun+.34))*smoothstep(.015,.13,abs(sun+.95));
  frame*=smoothstep(.012,.1,abs(q.y-.38+.14*q.x));
  vec3 wall=mix(uCol2*.76,uCol,.24+.64*light);
  wall+=vec3(.14,.16,.14)*frame*light;
  // Soft highlights in the distance, kept around the outside of the portrait.
  for(int i=0;i<13;i++){
    float k=float(i);
    vec2 d=q-vec2(.82+.19*sin(k*7.4),.55+.41*cos(k*4.1));
    float r=.042+.038*sin(k*3.6);
    float b=1.-smoothstep(r*.36,r+.066,length(d));
    wall=mix(wall,vec3(1.,.91,.72),b*.43);
  }
  float vein=q.x*.81+q.y*2.4+.11*sin(q.x*8.+q.y*12.)+.027*sin(28.*q.x-9.*q.y);
  float marble=sin(10.*vein+.21*sin(vein*69.+q.x*23.));
  vec3 stone=mix(vec3(.82,.78,.75),vec3(1.,.984,.946),light);
  stone-=.033*smoothstep(.55,1.,marble)+.013*sin(3.*vein);
  stone+=.04*frame-.085*smoothstep(-.6,.18,q.y);
  vec3 c=mix(stone,wall,edge);
  c*=1.-.039*dot(q,q);
  gl_FragColor=vec4(c,1.);
}}
`;

// RG packing works on WebGL 1 without a depth-texture extension.
export const portraitLighting = {
  backdrop,
  photo: portraitBackground,
  vertex:
    lightSpace +
    "attribute vec3 aP;void main(){gl_Position=vec4(windowSpace(aP),1.);}",
  depth:
    "void main(){float z=gl_FragCoord.z*255.;gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);}",
  surface: lightSpace + surface,
};
