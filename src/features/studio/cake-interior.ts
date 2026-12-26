// Visual references are Cake City's catalogue cutaways. These are display
// colours and proportions, never ingredient, allergen or production data.
export type CakeBand = [weight: number, colour: string, texture: number];

const vanilla = "#EDCA8C",
  cream = "#FFF1DA",
  cocoa = "#47241D",
  truffle = "#703C2A";
const solid = (colour: string, texture = 1): CakeBand[] => [
  [1, colour, texture],
];
function layers(
  sponge: string,
  filling: string,
  seam?: string,
  count = 3,
  texture = 1,
): CakeBand[] {
  const bands: CakeBand[] = [];
  for (let i = 0; i < count; i++) {
    if (i) {
      if (seam) bands.push([0.12, seam, 0.2]);
      bands.push([seam ? 0.205 : 0.28, filling, 0.1]);
    }
    bands.push([1, sponge, texture]);
  }
  return bands;
}

// Keep the specific matches before broad flavour families. A different size
// or egg selection on the catalogue title doesn't change the cutaway.
export function cakeInterior(name?: string | null): CakeBand[] {
  const cake = (name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (/cheese ?cake/.test(cake))
    return [
      [0.12, "#B57839", 1],
      [0.88, "#FFEAC3", 0.1],
    ];
  if (/checker ?board/.test(cake))
    return [1, 2, 1, 2].map((t) => [1, vanilla, t === 1 ? 3 : 4]);
  if (/rainbow magic soothe/.test(cake)) {
    const rainbow: CakeBand[] = [];
    for (const colour of [
      "#75177E",
      "#EA8B12",
      "#1363D6",
      "#E79915",
      "#CD1421",
    ]) {
      if (rainbow.length) rainbow.push([0.14, cream, 0.1]);
      rainbow.push([1, colour, 1]);
    }
    return rainbow;
  }
  if (/rainbow.*swirl/.test(cake))
    return layers(vanilla, cream, undefined, 3, 5);
  if (/choc(o(late)?)? orange seville/.test(cake))
    return layers(cocoa, "#F6A62D", "#D96B15");
  if (/marble|chocolate orange/.test(cake)) return solid("#DCA751", 2);
  if (/blueberry pound/.test(cake)) return solid(vanilla, 6);
  if (/(italian|american) fruit/.test(cake))
    return solid(cake.includes("italian") ? "#D09A44" : "#98582C", 7);
  if (/pound|passion dream|tres leches/.test(cake))
    return solid(cake.includes("tres") ? "#F4D798" : vanilla);
  if (/choco velvet/.test(cake))
    return [
      [1, "#831421", 1],
      [0.16, truffle, 0.1],
      [1, cocoa, 1],
      [0.16, truffle, 0.1],
      [1, "#831421", 1],
    ];
  if (/red velvet/.test(cake))
    return cake.includes("supreme")
      ? layers("#881123", cream)
      : solid("#A11D26");
  if (/blue ?berry velvet/.test(cake))
    return layers("#56235E", "#F6DBE1", "#461442");
  if (/lemon berry/.test(cake)) return layers("#239640", "#DDBDCD", "#622648");
  if (/lemon gateau/.test(cake))
    return layers("#E9B74D", "#FFF5CF", undefined, 2);
  if (/strawberry gateau|frais(i)?er/.test(cake))
    return layers(vanilla, cream, "#BB1630", cake.includes("gateau") ? 3 : 2);
  if (/black forest/.test(cake)) return layers("#391816", cream, "#A3202A");
  if (/white forest|pina ?colada|simple strawberry|^strawberry/.test(cake))
    return layers(
      "#F2D294",
      cake.includes("strawberry") ? "#FFE1DF" : cream,
      "#CF2031",
    );
  if (/blue ?berry delight|fruits of the forest/.test(cake))
    return layers("#EFD298", cream, "#502044");
  if (/caramel|butterscotch|biscoff/.test(cake))
    return layers(vanilla, "#F6D69B", "#B45D17");
  if (/mango|passion/.test(cake))
    return layers("#F1CE7B", "#FFEDC1", "#EFA721");
  if (/after 7|mint/.test(cake)) return layers(cocoa, "#4CBD73");
  if (/tiramisu/.test(cake)) return layers(vanilla, "#C39871", "#75472F");
  if (/opera/.test(cake)) return layers(cocoa, "#BC8462", "#4D2315", 5);
  if (/mocha|espresso/.test(cake)) return layers(cocoa, "#C49578", "#583025");
  if (/oreo/.test(cake)) return layers("#381B14", "#EEDFD8", "#53372A");
  if (/dubai/.test(cake)) return layers(cocoa, "#9EA642", "#76641E");
  if (/choco chip|cone truffle/.test(cake))
    return layers(cocoa, cream, undefined, 3, 8);
  if (
    /choc|midnight fantasy|malteser|nutty professor|truffle|fudge|cocoa/.test(
      cake,
    )
  )
    return layers(
      cocoa,
      /milk|gateau|malteser/.test(cake) ? "#9D6046" : truffle,
    );
  if (/honey almond|rasmalai|fresh fruit|vanilla/.test(cake))
    return layers(vanilla, cream);
  // No reference for an unrecognised product. Don't invent a filling.
  return solid(vanilla);
}

// Evaluate crumb in untransformed cake coordinates, so it stays on the same
// spot when the wedge slides onto a plate or spins independently.
export const crumbShader = `
varying vec3 vCake;
float crumbHash(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
vec3 cutSurface(vec3 base,float kind){
 vec2 p=vec2(length(vCake.xz),vCake.y);
 float fine=crumbHash(floor(p*347.));
 if(kind<.5){
   float ripple=sin(p.x*92.+sin(p.y*62.)*2.)*.65+.55*crumbHash(floor(p*118.));
   return base*(.88+.16*fine+(kind>.15?.19:.076)*ripple);
 }
 float r=crumbHash(floor(p*107.));
 vec2 grain=p*vec2(66.,82.)+.16*vec2(sin(p.x*47.+p.y*124.),cos(p.y*152.+p.x*61.));
 grain+=.19*(fine-.5);
 float cell=crumbHash(floor(grain));
 vec2 cavity=fract(grain)-vec2(.5+.18*sin(51.*cell),.5+.09*cos(37.*cell));
 float pores=length(cavity);
 float shade=.62+.38*fine+.21*r+.13*cell+.10*crumbHash(floor(p*35.));
 shade-=(.24+.39*cell)*(1.-smoothstep(.02,.13+.28*cell,pores))*step(.44,cell);
 shade+=.14*(1.-smoothstep(.02,.12,abs(pores-.34)))*step(.5,cell);
 vec3 chocolate=vec3(.071,.024,.012);
 if(kind>1.5&&kind<2.5){
   float marble=sin(7.*p.x+2.3*sin(p.y*6.+p.x*2.))+sin(9.*p.y+1.2*sin(8.*p.x));
   base=mix(base,chocolate,smoothstep(.08,.19,marble));
 }else if(kind>2.5&&kind<4.5){
   base=mix(base,chocolate,mod(floor(p.x*4.)+kind,2.));
 }else if(kind>4.5&&kind<5.5){
   base=.39+.35*cos(vec3(0.,2.1,4.2)+p.x*14.+sin(p.y*18.)*3.);
 }else if(kind>5.5){
   vec2 q=p*vec2(13.,16.);
   float pick=crumbHash(floor(q));
   vec2 center=vec2(.28+.44*pick,.5+.18*sin(pick*67.));
   float dotSize=kind<6.5?.36:.245;
   float chunk=step(.78,pick)*(1.-smoothstep(dotSize-.08,dotSize,length(fract(q)-center)));
   vec3 fruit=kind<6.5?vec3(.049,.021,.118):mix(vec3(.14,.068,.012),vec3(.29,.022,.013),step(.87,pick));
   base=mix(base,kind>7.5?chocolate*.52:fruit,chunk);
 }
 return base*shade;
}
`;
