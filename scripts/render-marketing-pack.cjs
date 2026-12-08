// Native-size PNG exports of local HTML artwork. Never starts an app server.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),folder=path.join(root,'downloads','CakeCity-Marketing-Pack-2026-12-02');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 const port=9442,pending=new Map();let socket,send;
 const browser=spawn(path.join(process.env['PROGRAMFILES(X86)'],'Microsoft/Edge/Application/msedge.exe'),['--headless=new',`--remote-debugging-port=${port}`,'--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'cakecity-marketing-')),'--no-first-run','about:blank'],{windowsHide:true,stdio:'ignore'});
 try{
  let tab;for(let i=0;i<60;i++){try{tab=(await(await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page')}catch{}if(tab)break;await pause(250)}
  if(!tab)throw Error('Edge did not start');socket=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>socket.addEventListener('open',r,{once:true}));let next=0;
  socket.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}});
  send=(method,params={})=>new Promise((resolve,reject)=>{const id=++next,timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'))},10000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}))});
  const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
  await send('Page.enable');const results=[];
  for(const item of JSON.parse(fs.readFileSync(path.join(folder,'planning/ARTWORK-MANIFEST.json'),'utf8'))){
   await send('Emulation.setDeviceMetricsOverride',{width:item.width,height:item.height,deviceScaleFactor:1,mobile:false});
   await send('Page.navigate',{url:pathToFileURL(path.join(folder,item.file)).href});await pause(180);
   const review=await evaluate(`({width:innerWidth,height:innerHeight,brokenImages:Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).length,contentBottom:document.querySelector('.terms').getBoundingClientRect().bottom,contentRight:Math.max(...Array.from(document.querySelectorAll('.kicker,h1,.glass,.cta,.terms')).map(e=>e.getBoundingClientRect().right))})`);
   if(review.brokenImages||review.contentBottom>item.height-30||review.contentRight>item.width-30)throw Error(item.id+' clips or has missing images: '+JSON.stringify(review));
   const screenshot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(folder,'artwork',item.id+'.png'),Buffer.from(screenshot.data,'base64'));
   results.push({id:item.id,...review});
  }
  // A contact sheet built from the actual exported PNGs, rather than cropped HTML frames.
  let review=fs.readFileSync(path.join(folder,'REVIEW.html'),'utf8');
  review=review.replace(/<iframe title="([^"]+) preview" src="artwork\/([^".]+)\.html" loading="lazy"><\/iframe>/g,'<img alt="$1 preview" src="artwork/$2.png" style="width:100%;height:100%;object-fit:contain">');
  fs.writeFileSync(path.join(folder,'REVIEW.html'),review);
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:1050,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:pathToFileURL(path.join(folder,'REVIEW.html')).href});await pause(300);
  const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(folder,'CONTACT-SHEET.png'),Buffer.from(shot.data,'base64'));
  for(const width of [320,430]){await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await send('Page.reload');await pause(150);const overflow=await evaluate('document.documentElement.scrollWidth>innerWidth');if(overflow)throw Error('Review page overflow at '+width)}
  fs.writeFileSync(path.join(folder,'planning/RENDER-VALIDATION.json'),JSON.stringify({method:'Local Edge, native-size PNGs; no remote publishing',artwork:results,galleryWidths:[320,430,1200]},null,2));console.log('Exported and checked '+results.length+' PNGs; gallery checked at 320/430/1200px');
 }finally{if(send)try{await Promise.race([send('Browser.close'),pause(300)])}catch{}for(const p of pending.values())clearTimeout(p.timer);socket?.close();browser.kill()}
}
main().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
