import { CELEBRATION_DURATION, celebrationPieces } from "./celebration-motion";

/** One offline drawing surface rather than thousands of native animated views. */
export function confettiCanvasHtml() {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><style>html,body,canvas{margin:0;width:100%;height:100%;overflow:hidden;background:transparent;pointer-events:none}</style></head><body><canvas id="celebration"></canvas><script>
(() => {
  'use strict';
  const canvas = document.getElementById('celebration'), ctx = canvas.getContext('2d', {alpha:true});
  if (!ctx) return;
  const pieces=${JSON.stringify(celebrationPieces())}.map(p=>{
    const i=p.index, ribbon=i%8===0;
    return {...p, spread:.08+(i*29%83)/100,
      length:p.size*(ribbon?2.65:1.35+(i%4)*.15),
      sway:10+p.depth*7+Math.abs(p.spin),
      shine:i%5===0, opacity:[.62,.82,.98][p.depth],
      ramp:p.drag*(p.shower ? .44 : 1),
      dragX:4.5+p.energy*4};
  });
  for(const p of pieces) p.dropScale=1/(1-p.ramp*(1-Math.exp(-1/p.drag)));
  let w=1,h=1,origin=0,frame=0,started=false;
  function resize(){w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio||1,1.5);canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);}
  resize();addEventListener('resize',resize);
  function draw(now){
    const elapsed=(now-origin)/${CELEBRATION_DURATION};ctx.clearRect(0,0,w,h);
    if(elapsed>=1||document.hidden){frame=0;return;}
    for(const p of pieces){
      const t=(elapsed-p.delay)/(p.end-p.delay);if(t<=0||t>=1)continue;
      const apex=p.shower ? 0 : .18;
      const falling=Math.max(0,(t-apex)/(1-apex));
      const drag=1-Math.exp(-falling/p.drag);
      const drop=(falling-p.ramp*drag)*p.dropScale;
      const rise=p.shower ? 0 : h*.69*p.energy;
      const launch=p.shower ? -24 : h*.69;
      const wave=p.phase+t*p.flutter;
      const flutter=p.shower ? 1 : Math.min(1,t/.19);
      const sway=Math.sin(wave);
      const y=launch-(t<apex ? rise*(1-(1-t/apex)**3) : rise)
        +(h+28-launch+rise)*drop+flutter*(2+p.depth)*Math.sin(wave*2);
      const drift=flutter*p.sway*(sway+.46*Math.sin(.48*wave+p.phase));
      const travel=(1-Math.exp(-p.dragX*t))*w*p.spread;
      const x=(p.shower ? w*((p.index*47)%499)/498 : p.side ? w-5-travel : 5+travel)+drift;
      if(x< -24||x>w+24||y< -24||y>h+24)continue;

      // A rolling foil shows a sliver of its edge, then its darker reverse.
      const roll=wave*1.23+.52*Math.sin(p.phase+7*t);
      const face=Math.cos(roll), flip=.07+.93*Math.abs(face);
      const alpha=p.opacity*Math.min(1,t/.026,(1-t)/.065);
      ctx.save();ctx.translate(x,y);
      ctx.rotate(p.phase+p.spin*(.72*t+.28*(1-Math.exp(-5*t)))+.64*sway);
      ctx.scale(flip,1);
      const left=-p.size*.5, top=-p.length*.5;
      ctx.globalAlpha=alpha;
      ctx.fillStyle=face>0 ? p.color : p.reverse;
      ctx.fillRect(left,top,p.size,p.length);

      // A narrow travelling reflection peaks briefly at the key light angle.
      const incidence=Math.cos(roll-.53);
      if(incidence>.56){
        const light=(incidence-.56)/.44;
        const band=p.size*(.17+.24*light);
        const offset=(.5+.5*Math.sin(roll-.53))*(p.size-band);
        ctx.globalAlpha=alpha*light*light*.94;
        ctx.fillStyle='#FFFFFF';
        ctx.fillRect(left+offset,top,band,p.length);
        if(p.shine && incidence>.978 && p.depth>0){
          const ray=p.size*(incidence-.978)/.022;
          ctx.fillRect(-ray,-.45,ray*2,.9);
          ctx.fillRect(-.45,-ray,.9,ray*2);
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha=1;frame=requestAnimationFrame(draw);
  }
  window.startConfetti=function(progress){
    if(started)return;started=true;origin=performance.now()-Math.max(0,Math.min(1,Number(progress)||0))*${CELEBRATION_DURATION};frame=requestAnimationFrame(draw);
  };
  addEventListener('message',e=>{if(e.source===parent&&e.data&&e.data.type==='celebration-start')window.startConfetti(e.data.progress)});
  addEventListener('pagehide',()=>cancelAnimationFrame(frame));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);ctx.clearRect(0,0,w,h)}});
})();
</script></body></html>`;
}
