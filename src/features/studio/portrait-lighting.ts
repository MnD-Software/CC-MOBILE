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
  // Uneven turns of a palette knife, with the fine pores of buttercream.
  float stroke=vW.y*83.+1.4*sin(4.7*vW.x+2.4*vW.z)+.7*sin(vW.y*12.+vW.x*7.);
  float swipe=sin(stroke)+.32*sin(2.7*stroke+6.*vW.z);
  float swirl=sin(length(vW.xz)*50.+sin(vW.x*8.+vW.z*4.));
  float ridge=mix(swipe,swirl,abs(n.y));
  float pore=smoothstep(.955,1.,crumb);
  n=normalize(n+cream*(vec3(fleck-.5,crumb-.5,.5-fleck)*.071+
    mix(vec3(0.,1.,0.),vec3(vW.x,0.,vW.z),abs(n.y))*.084*ridge));
  base*=1.+cream*(.031*ridge+.07*(fleck-.5)-.24*pore);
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
  // Broad studio reflections wrap the glaze and fruit. Icing has a diffuse rim.
  float strip=exp(-14.*pow(abs(reflected.x+.67),2.)-6.*pow(abs(reflected.y-.58),2.));
  col+=vec3(1.,.953,.902)*strip*soft*(.016+.12*uGloss*uGloss);
  col+=base*(.034*max(n.y,0.)+.085*cream*pow(1.-direct,2.));
  col+=cream*vec3(.029,.016,.009)*max(0.,dot(n,-key))*(.5+.5*soft);
  col=pow(clamp(col/(.94+.13*col),0.,1.),vec3(.45455));
  gl_FragColor=vec4(col+(fleck-.5)*.011,1.);
}
`;

// Seamless warm ivory paper, with a broad falloff behind the board.
const backdrop = `
else {
  vec2 q=vec2(p.x*uAspect,p.y);
  vec2 fromKey=q-vec2(-.64,.47);
  float softbox=exp(-.78*dot(fromKey,fromKey));
  vec3 paper=mix(vec3(.83,.78,.76),vec3(1.,.99,.965),softbox);
  paper+=vec3(.106,.11,.118)*(1.-smoothstep(-.8,.04,q.y));
  paper-=.055*exp(-6.*dot(q-vec2(.31,-.12),q-vec2(.31,-.12)));
  gl_FragColor=vec4(paper,1.);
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
