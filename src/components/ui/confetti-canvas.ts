import { CELEBRATION_DURATION, celebrationPieces } from "./celebration-motion";

/** One offline drawing surface rather than thousands of native animated views. */
export function confettiCanvasHtml() {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><style>html,body,canvas{margin:0;width:100%;height:100%;overflow:hidden;background:transparent;pointer-events:none}</style></head><body><canvas id="celebration"></canvas><script>
(() => {
  'use strict';
  const canvas = document.getElementById('celebration'), ctx = canvas.getContext('2d', {alpha:true});
  if (!ctx) return;
  const pieces=Array.from({length:${celebrationPieces().length}},(_,i)=>({
    color:['#EF358F','#FAB83E','#42BCE5','#A87AE5','#FF8581','#50C49E'][Math.floor(i/2)%6],
    side:i%2, delay:((i*37)%100)/1040, energy:.56+((i*17)%49)/100,
    spread:.13+((i*29)%82)/100, phase:i*2.399963, drift:((i*13)%57)-28,
    size:3.2+(i%6)*.54, ribbon:i%9===0
  }));
  let w=1,h=1,origin=0,frame=0,started=false;
  function resize(){w=innerWidth;h=innerHeight;const d=Math.min(devicePixelRatio||1,1.5);canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);}
  resize();addEventListener('resize',resize);
  function draw(now){
    const elapsed=(now-origin)/${CELEBRATION_DURATION};ctx.clearRect(0,0,w,h);
    if(elapsed>=1||document.hidden){frame=0;return;}
    for(const p of pieces){
      const t=(elapsed-p.delay)/(1-p.delay);if(t<=0||t>=1)continue;
      const apex=.19+.10*p.energy;
      const rise=h*.76*p.energy;
      const u=Math.max(0,(t-apex)/(1-apex));
      const height=t<apex ? rise*(1-Math.pow(1-t/apex,2)) : rise-(rise+h*.46)*u*u*(2-u);
      const flutter=Math.sin(17*t+p.phase)*(4+12*u)+p.drift*u*u;
      const travel=(1-Math.exp(-5*t))*w*p.spread;
      const x=(p.side?w-7:7)+(p.side?-travel:travel)+flutter;
      const y=h*.68-height+Math.sin(p.phase+14*t)*6*u;
      if(x< -30||x>w+30||y< -40||y>h+40)continue;
      const flip=.22+Math.abs(Math.cos(t*(12+p.size)+p.phase))*.78;
      ctx.globalAlpha=Math.min(1,t/.035,(1-t)/.17)*.92;
      ctx.fillStyle=p.color;
      ctx.save();ctx.translate(x,y);ctx.rotate(p.phase+t*(p.side?-1:1)*(3+p.size)+.3*Math.sin(t*13+p.phase));ctx.scale(flip,1);
      ctx.fillRect(-p.size/2,-p.size,p.size,p.ribbon?p.size*2.9:p.size*1.65);
      if(p.ribbon){ctx.globalAlpha*=.3;ctx.fillStyle='#FFF8ED';ctx.fillRect(-p.size/2,-p.size,p.size*.25,p.size*2.9);}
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
