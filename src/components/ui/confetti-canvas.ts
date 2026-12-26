import {
  CELEBRATION_DURATION,
  celebrationPieces,
  GIFT_DURATION,
  giftPieces,
} from "./celebration-motion";

/** One offline drawing surface rather than thousands of native animated views. */
export function confettiCanvasHtml(gift = false) {
  const duration = gift ? GIFT_DURATION : CELEBRATION_DURATION;
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><style>html,body,canvas{margin:0;width:100%;height:100%;overflow:hidden;background:transparent;pointer-events:none}</style></head><body><canvas id="celebration"></canvas><script>
(() => {
  'use strict';
  const canvas = document.getElementById('celebration'), ctx = canvas.getContext('2d', {alpha:true});
  if (!ctx) return;
  // Reuse foil finishes at discrete light angles across all three depth layers.
  const finishes=new Map();
  function foil(color,reverse){
    if(finishes.has(color))return finishes.get(color);
    const shades=Array.from({length:13},(_,i)=>{
      const u=i/12, center=.22+.56*u;
      const g=ctx.createLinearGradient(-.5,-.26,.5,.26);
      g.addColorStop(0,reverse);
      g.addColorStop(center-.19,color);
      g.addColorStop(center-.042,color);
      g.addColorStop(center,'rgba(255,255,255,.98)');
      g.addColorStop(center+.09,color);
      g.addColorStop(.94,color);
      g.addColorStop(1,reverse);
      return g;
    });
    finishes.set(color,shades);
    return shades;
  }
  const pieces=${JSON.stringify(gift ? giftPieces() : celebrationPieces())}.map(p=>{
    const i=p.index, ribbon=i%9===0;
    return {...p, spread:.08+(i*29%83)/100,
      length:p.size*(ribbon?2.65:1.35+(i%4)*.15),
      front:foil(p.color,p.reverse),back:foil(p.reverse,p.color),
      sway:12+p.depth*7+Math.abs(p.spin),
      shine:i%3===0, opacity:[.6,.84,.98][p.depth],
      apex:p.shower?0:.145+p.energy*.072+(i%13)*.003,
      wind:(i%2?1:-1)*(.028+.036*p.energy),
      across:(i*.61803398875)%1,
      ramp:p.drag*(p.shower ? .44 : 1),
      dragX:4.5+p.energy*4};
  });
  for(const p of pieces) p.dropScale=1/(1-p.ramp*(1-Math.exp(-1/p.drag)));
  let w=1,h=1,origin=0,frame=0,started=false;
  function resize(){w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio||1,1.5);canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);}
  resize();addEventListener('resize',resize);
  function draw(now){
    const elapsed=(now-origin)/${duration};ctx.clearRect(0,0,w,h);
    if(elapsed>=1||document.hidden){frame=0;return;}
    for(const p of pieces){
      const t=(elapsed-p.delay)/(p.end-p.delay);if(t<=0||t>=1)continue;
      const apex=p.apex;
      const falling=Math.max(0,(t-apex)/(1-apex));
      const drag=1-Math.exp(-falling/p.drag);
      const drop=(falling-p.ramp*drag)*p.dropScale;
      const rise=p.shower ? 0 : h*.69*p.energy;
      const launch=p.shower ? -24 : h*.69;
      const wave=p.phase+t*p.flutter+.32*Math.sin(p.phase+8*t);
      const flutter=p.shower ? 1 : 1-Math.exp(-12*t);
      const sway=Math.sin(wave);
      // Broadside foils hang briefly, then dip as they tip onto an edge.
      const roll=wave*1.14+.5*Math.sin(p.phase+6*t);
      const face=Math.cos(roll), flip=.085+.915*Math.abs(face);
      const dip=Math.sin(Math.PI*falling)*((3+p.depth)*Math.sin(2*roll)+6*Math.sin(wave*.73));
      const y=launch-(t<apex ? rise*(1-(1-t/apex)**3) : rise)
        +(h+28-launch+rise)*drop+dip;
      const drift=flutter*p.sway*(sway+.46*Math.sin(.48*wave+p.phase))
        +falling*p.wind*w+Math.sin(elapsed*8+falling*2)*11*flutter;
      const travel=(1-Math.exp(-p.dragX*t))*w*p.spread;
      const x=(p.shower ? w*p.across : p.side ? w-5-travel : 5+travel)+drift;
      if(x< -24||x>w+24||y< -24||y>h+24)continue;

      // A rolling foil shows a sliver of its edge, then its darker reverse.
      // Keep the gift message legible as pieces drift behind it.
      const clearCenter=${gift} ? .17+.83*Math.min(1,Math.pow(Math.abs(x/w-.5)*2.4,3)) : 1;
      const alpha=clearCenter*p.opacity*Math.min(1,t/.026,(1-t)/.065);
      ctx.save();ctx.translate(x,y);
      ctx.rotate(p.phase+p.spin*(.72*t+.28*(1-Math.exp(-5*t)))+.64*sway);
      ctx.scale(p.size*flip,p.length*(.84+.16*Math.cos(wave*.68)));
      ctx.globalAlpha=alpha;
      const angle=Math.round(6+6*Math.sin(roll));
      ctx.fillStyle=(face>0?p.front:p.back)[angle];
      ctx.fillRect(-.5,-.5,1,1);
      ctx.restore();

      // A narrow travelling reflection peaks briefly at the key light angle.
      const incidence=Math.cos(roll-.53);
      if(p.shine && incidence>.948 && p.depth>0){
        const light=(incidence-.948)/.052;
        const ray=p.size*light*1.35;
        ctx.globalAlpha=alpha*light*light*.94;
        ctx.fillStyle='#FFFFFF';
        ctx.fillRect(x-ray,y-.45,ray*2,.9);
        ctx.fillRect(x-.45,y-ray,.9,ray*2);
      }
    }
    ctx.globalAlpha=1;frame=requestAnimationFrame(draw);
  }
  window.startConfetti=function(progress){
    if(started)return;started=true;origin=performance.now()-Math.max(0,Math.min(1,Number(progress)||0))*${duration};frame=requestAnimationFrame(draw);
  };
  addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.type==='celebration-start')window.startConfetti(e.data.progress)});
  addEventListener('pagehide',()=>cancelAnimationFrame(frame));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);ctx.clearRect(0,0,w,h)}});
})();
</script></body></html>`;
}
