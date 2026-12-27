// Only the opt-in portrait uses the second render pass. The WebView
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
uniform float uGloss,uMetal,uSheen,uPiping,uMood;
uniform sampler2D uDepth;
float grain(vec3 p){
  p=fract(p*vec3(.1031,.103,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float lightAmount(vec3 n){
  vec3 pos=windowSpace(vW+n*.004)*.5+.5;
  // A fixed spiral in light space keeps the filter attached to the icing.
  vec2 offset=vec2(1.,0.);
  float visibility=0.;
  const int samples=8;
  for(int j=0;j<samples;j++){
    float radius=(float(j)+.5)/float(samples);
    vec2 sampleAt=pos.xy+offset*(.002+.021*radius)/uBounds.x;
    vec2 z=texture2D(uDepth,sampleAt).rg;
    visibility+=smoothstep(-.001,.001,dot(z,vec2(1.,1./255.))-pos.z+.0008+radius*.004);
    offset=mat2(-.737,.675,-.675,-.737)*offset;
  }
  return mix(.35,1.,visibility/float(samples));
}
void main(){
  vec3 n=normalize(vN),v=normalize(uEye-vW);
  vec3 base=mix(vC,vC*uTint,vK.x);
  float fleck=grain(floor(vW*294.));
  float crumb=grain(floor(vW*112.));
  float cream=(1.-smoothstep(.19,.45,uGloss))*uSheen*smoothstep(.05,.15,uGloss);
  // Uneven turns of a palette knife, with the fine pores of buttercream.
  float stroke=vW.y*158.+1.4*sin(4.7*vW.x+2.4*vW.z)+.7*sin(vW.y*12.+vW.x*7.);
  float swipe=sin(stroke)+.32*sin(2.7*stroke+6.*vW.z);
  float swirl=sin(length(vW.xz)*50.+sin(vW.x*8.+vW.z*4.));
  float ridge=mix(swipe,swirl,abs(n.y));
  ridge*=.48+.3*sin(vW.x*5.2-vW.z*4.8+vW.y*9.)+.2*sin(vW.y*25.+vW.z*14.);
  float pore=smoothstep(.892,1.,crumb);
  // Long, shallow strokes over a fine porous surface.
  float patchiness=sin(vW.x*21.+sin(vW.y*13.))*cos(17.*vW.z-vW.y*9.);
  ridge=.57*ridge+.23*patchiness+.24*sin(vW.y*291.+vW.z*12.);
  float swipeNoise=grain(floor(vW*vec3(34.,295.,35.)))-.5;
  n=normalize(n+cream*(vec3(fleck-.5,crumb-.5,.5-fleck)* .12+
    mix(vec3(0.,1.,0.),vec3(vW.x,0.,vW.z),abs(n.y))*.12*(ridge+.26*swipeNoise)));
  base*=1.+cream*(.052*ridge+.095*(fleck-.5)-.27*pore+.041*swipeNoise);
  if(vK.y>0.&&uGloss<.05)base=cutSurface(base,vK.y);
  vec3 key=normalize(vec3(-.78,.98,.48));
  float direct=max(0.,dot(n,key));
  // The camera can move without changing the exposure or shadow pass.
  float soft=lightAmount(n);
  float bounce=.294+.13*n.y+.15*max(0.,dot(n,normalize(vec3(.9,.1,.4))));
  vec3 col=base*(vec3(1.,.92,.88)*bounce*(.68+.32*soft)+
    vec3(1.04,1.,.96)*direct*soft*.84);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  col+=vec3(1.,.85,.72)*rim*(.035+.18*max(0.,dot(n,vec3(.6,.4,-.7))));
  vec3 reflected=reflect(-v,n);
  float windowLight=max(0.,dot(reflected,key));
  float spec=pow(windowLight,10.+uGloss*32.)*soft;
  col+=mix(vec3(1.),base,uMetal)*spec*(.032+uGloss*uGloss*.40);
  // Broad studio reflections wrap the glaze and fruit. Icing has a diffuse rim.
  float strip=exp(-14.*pow(abs(reflected.x+.67),2.)-6.*pow(abs(reflected.y-.58),2.));
  col+=vec3(1.,.953,.902)*strip*soft*(.016+.12*uGloss*uGloss);
  if(uGloss>.94&&uMetal<.1){
    float pool=sin(27.*length(vW.xz)+sin(vW.z*8.+vW.x*7.)+2.*sin(vW.x*4.));
    float pane=exp(-11.*pow(abs(reflected.x-.38),2.)-32.*pow(abs(reflected.y-.39),2.));
    col+=vec3(.31,.27,.225)*pane+.012*vec3(.96,.75,.65)*(.5+.5*pool)*max(0.,n.y);
    col+=vec3(.12,.105,.092)*pow(max(0.,dot(reflected,normalize(vec3(-.55,.1,-.84)))),14.);
  }
  // Preserve the editor's Cake City pink all the way around the board.
  if(uMetal>.88&&uMetal<.92){
    float bevel=1.-smoothstep(.08,.92,n.y);
    float gloss=.5+.5*sin(4.8*reflected.x+3.7*reflected.z);
    float grainFoil=.005*(fleck-.5);
    vec3 pinkBoard=base*(.48+.51*soft+.13*gloss);
    col=pinkBoard*(1.-.34*bevel)+vec3(1.,.71,.82)*(.096*strip+.013*gloss+grainFoil);
    col+=vec3(.13,.04,.07)*bevel*gloss;
  }
  // Porcelain gets soft reflected colour from the aqua table. vK.y runs
  // across the narrow raised lip so the inlaid band follows even square cakes.
  if(vW.y<-.015&&uMetal<.1&&uGloss>.91){
    float shine=pow(max(0.,dot(reflected,normalize(vec3(.72,.17,.65)))),36.);
    float along=.5+.5*sin(5.*reflected.x+3.7*reflected.z);
    float gilding=smoothstep(.27,.72,vK.y);
    vec3 ivory=vec3(1.,.948,.837)*(.48+.17*n.y+.26*direct*soft+.13*soft-.094*n.x);
    ivory+=vec3(.045,.116,.123)*max(0.,-n.y)+vec3(.17,.145,.11)*strip;
    vec3 gold=mix(vec3(.265,.105,.019),vec3(1.,.646,.187),along)*(.67+.49*soft);
    col=mix(ivory,gold,gilding)+vec3(.29,.26,.23)*shine;
  }
  if(uMetal<.88)col+=base*(.034*max(n.y,0.)+.085*cream*pow(1.-direct,2.));
  col+=cream*vec3(.029,.016,.009)*max(0.,dot(n,-key))*(.5+.5*soft);
  if(uGloss>.68&&uGloss<.76&&uMetal<.1){
    col+=base*(.08*crumb+.16*max(n.y,0.))+.034*vec3(1.,.33,.17)*rim;
  }
  // Soft fill on piped cream keeps the customer accent consistent around
  // the cake. A narrow occlusion range leaves the folds visible in shade.
  if(uPiping>.5){
    float light=.55+.275*direct+.145*soft+.105*max(n.y,0.);
    float fold=.03*rim+.013*(fleck-.5);
    col=uTint*vC*vec3(1.,.986,.944)*(light+fold);
  }
  // Preserve folds in white piping instead of clipping sunlit ridges to white.
  // Window colour and fill vary in linear light. Keep the foil board on brand.
if(uMetal<.88){
 float warmth=max(uMood,0.);
 float skylight=max(-uMood,0.);
 col*=mix(vec3(1.),vec3(1.12,.946,.79),warmth);
 col+=warmth*vec3(.10,.055,.014)*(direct*soft+.36*rim);
 col+=skylight*(.16*base*(1.-direct)+vec3(.022,.027,.039)*rim);
}
vec3 shoulder=max(col-vec3(.68),vec3(0.));
  col=min(col,vec3(.68))+shoulder/(1.+1.62*shoulder);
  col=pow(clamp(col/(.94+.13*col),0.,1.),vec3(.45455));
  gl_FragColor=vec4(col+(fleck-.5)*.011,1.);
}
`;

// Match the pink paper and aqua tabletop in the Cake City signature photos.
const backdrop = `
else {
  // Keep the paper and tabletop stationary across camera presets.
  float horizon=-.025+1.68*(uPitch-.435);
  vec2 q=vec2(p.x*uAspect,p.y-horizon);
  float sideLight=smoothstep(-1.5,1.65,q.x+.26*q.y);
  float wash=sin(3.7*q.x+.65*q.y)*cos(3.1*q.y-.4*q.x);
  float tooth=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  vec3 pink=mix(vec3(.941,.73,.809),vec3(.855,.646,.742),sideLight);
  pink+=.012*wash+.014*q.y+.007*sin(8.*q.x-3.*q.y+.53*wash);
  vec3 aqua=mix(vec3(.555,.817,.846),vec3(.72,.868,.909),smoothstep(-1.45,.1,q.y));
  aqua+=.007*wash-.019*sideLight+vec3(.035,.006,.015)*exp(-4.*abs(q.y));
  vec3 paper=mix(aqua,pink,smoothstep(-.028,.023,q.y));
  gl_FragColor=vec4(paper+.009*tooth,1.);
}}
`;

// RG packing works on WebGL 1 without a depth-texture extension.
export const portraitLighting = {
  backdrop,
  vertex:
    lightSpace +
    "attribute vec3 aP;void main(){gl_Position=vec4(windowSpace(aP),1.);}",
  depth:
    "void main(){float z=gl_FragCoord.z*255.;gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);}",
  surface: lightSpace + surface,
};
