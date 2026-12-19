// Phase 4 - Zen hidden "watching eye": four ordinary clicks / taps on the Buddha in the Zen wallpaper cut in ONE still frontal eye on the face (outside the wallpaper layer, behind every device and window).
// Counting rules, hit area, geometry at many window shapes (desktop / tablet / phone, portrait / landscape), still image (no tracking / blink / animation), devices stay usable, reset on leaving Zen / reload,
// other wallpapers inert, Snapshot never contains it, nothing stored. Hosted build (dist-web, or MT_DIST_WEB=<dir>).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const dist=process.env.MT_DIST_WEB?path.resolve(process.env.MT_DIST_WEB):path.join(root,'dist-web')
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw new Error('Chrome not found');return h}
const IDS=['paper','dreamcore-desktop','old-web-cute','neo-digital-dream','heisei-pop','zen','pink-webcore','black']
const VIEWS={desktop:{width:1280,height:800},wide:{width:1920,height:1080},tabletP:{width:768,height:1024,isMobile:true,hasTouch:true},tabletL:{width:1024,height:768,isMobile:true,hasTouch:true},phone:{width:412,height:915,deviceScaleFactor:2,isMobile:true,hasTouch:true},phoneSmall:{width:360,height:640,deviceScaleFactor:3,isMobile:true,hasTouch:true},phoneL:{width:915,height:412,deviceScaleFactor:2,isMobile:true,hasTouch:true}}
const G={d:{w:1586,h:992,face:[1374,160],faceW:95,fig:[[1318,28],[1430,28],[1442,200],[1500,296],[1522,392],[1236,392],[1258,296],[1318,200]]},m:{w:853,h:1844,face:[719,190],faceW:62,fig:[[684,84],[756,84],[770,230],[802,300],[812,392],[640,392],[652,300],[682,230]]}}
async function withSite(fn){const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true});try{await fn(browser,server)}finally{await browser.close();await server.close()}}
async function open(br,server,vp,id='zen',{unlock=false,sync=true}={}){const ctx=await br.createBrowserContext(),page=await ctx.newPage();await page.setViewport(vp)
  await page.evaluateOnNewDocument(t=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:t,mp3:t}));sessionStorage.setItem('seeded','1')}
    window.__snd=[];const OS=window.AudioContext||window.webkitAudioContext;if(OS){const o=OS.prototype.createOscillator;OS.prototype.createOscillator=function(){window.__snd.push('osc');return o.call(this)}};const V=navigator.vibrate?.bind(navigator);navigator.vibrate=(...a)=>{window.__snd.push('vib');return V?V(...a):true}},id)
  await page.goto(server.url,{waitUntil:'load'});await page.waitForSelector('.coverSide');await sleep(700);if(unlock){await page.click('.coverSide');await page.waitForSelector('.handset.open .dialkeys');await sleep(1700)}return {ctx,page}}
// the Buddha, in screen coordinates, from the layer's own box (the wallpaper's cover geometry)
const geo=page=>page.evaluate(g=>{const f=[...document.querySelectorAll('.zenFrame')].find(x=>x.offsetParent!==null);if(!f)return null;const r=f.getBoundingClientRect(),k=f.classList.contains('m')?'m':'d',G=g[k],s=r.width/G.w,P=([x,y])=>[r.left+x*s,r.top+y*s];return {k,face:P(G.face),faceW:G.faceW*s,fig:G.fig.map(P),box:[r.left,r.top,r.width,r.height]}},G)
// a point of the Buddha (nearest to the face) that no device / button covers: a click on a covered part would, rightly, go to the device
const free=(page,g)=>page.evaluate(g=>{const skip='button,a,input,select,textarea,label,summary,dialog,.handset,.studioPlayer,.pocket,.sheet,.decoDrawer,.snapshotTrigger,.akiSignature';const xs=g.fig.map(p=>p[0]),ys=g.fig.map(p=>p[1]);const inP=(p)=>{let c=false;const q=g.fig;for(let i=0,j=q.length-1;i<q.length;j=i++){const [xi,yi]=q[i],[xj,yj]=q[j];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)c=!c}return c}
  const c=[];for(let x=Math.min(...xs);x<=Math.max(...xs);x+=4)for(let y=Math.min(...ys);y<=Math.max(...ys);y+=4){if(x<14||y<40||x>innerWidth-14||y>innerHeight-14||!inP([x,y]))continue;const t=document.elementFromPoint(x,y);if(t&&!t.closest(skip))c.push([x,y,Math.hypot(x-g.face[0],y-g.face[1])])}
  c.sort((a,b)=>a[2]-b[2]);return c[0]?[c[0][0],c[0][1]]:null},g)
const tap=async(page,vp,p)=>{if(vp.hasTouch)await page.touchscreen.tap(p[0],p[1]);else await page.mouse.click(p[0],p[1]);await sleep(120)}
const eyes=page=>page.evaluate(()=>[...document.querySelectorAll('.zenEye')].filter(e=>e.offsetParent!==null).map(e=>{const r=e.getBoundingClientRect();return {cx:r.left+r.width/2,cy:r.top+r.height/2,w:r.width,h:r.height,anims:e.getAnimations().length,tr:getComputedStyle(e).transitionDuration,an:getComputedStyle(e).animationName,pe:getComputedStyle(e).pointerEvents,inWorld:!!e.closest('.world'),z:getComputedStyle(e.closest('.zenEyeLayer')).zIndex}}))
const store=page=>page.evaluate(async()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return JSON.stringify(o)+JSON.stringify((await indexedDB.databases()).map(d=>d.name).sort())})
const shot=async(page,g)=>{const r=g.faceW*1.5,x=Math.max(0,g.face[0]-r),y=Math.max(0,g.face[1]-r),vw=page.viewport().width,vh=page.viewport().height;return page.screenshot({encoding:'base64',clip:{x,y,width:Math.min(g.face[0]+r,vw)-x,height:Math.min(g.face[1]+r,vh)-y}})}   // the face and its surroundings (the rest of the page has idle animation)
const inPoly=(p,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)c=!c}return c}

test('four clicks on the Buddha: nothing for 1-3 (the eye layer does not change), the 4th cuts in one still frontal eye on the face, more clicks change nothing; every window shape; mouse and touch',{timeout:10*60*1000},async()=>withSite(async(br,server)=>{
  for(const [view,vp] of Object.entries(VIEWS)){
    const {ctx,page}=await open(br,server,vp,'zen',{unlock:true});const g=await geo(page);assert.ok(g,view+': Zen layer present');const s0=await store(page);assert.deepEqual(await eyes(page),[],view+': no eye at the start')
    const hp=await free(page,g);assert.ok(hp,view+': some part of the Buddha is free to click');const layer=()=>page.evaluate(()=>document.querySelector('.zenEyeLayer').outerHTML)
    const l0=await layer()
    for(let i=1;i<=3;i++){await tap(page,vp,hp);assert.deepEqual(await eyes(page),[],view+': no eye after click '+i)}
    assert.equal(await layer(),l0,view+': the first three clicks change nothing in the eye layer');
    await tap(page,vp,hp);const e=await eyes(page);assert.equal(e.length,1,view+': exactly one eye after click 4')
    assert.ok(Math.abs(e[0].cx-g.face[0])<1.5&&Math.abs(e[0].cy-g.face[1])<1.5,view+': centred on the face '+JSON.stringify([e[0].cx,e[0].cy,g.face]))
    const ratio=e[0].w/g.faceW;assert.ok(ratio>1.45&&ratio<1.55,view+': eye width = 1.5 x face width ('+ratio.toFixed(2)+')');assert.ok(Math.abs(e[0].w/e[0].h-465/287)<.03,view+': the picture keeps its own proportion (never stretched)')
    assert.equal(e[0].anims,0,view+': no animation running');assert.equal(e[0].an,'none');assert.equal(e[0].pe,'none',view+': never takes a click');assert.ok(!e[0].inWorld,view+': outside the wallpaper layer');assert.equal(e[0].z,'-1',view+': behind every device and window')
        for(let i=0;i<4;i++)await tap(page,vp,hp)
    // not tracking: the pointer moves across the page, the picture does not change
    if(!vp.hasTouch){for(const p of [[100,100],[g.face[0]-200,g.face[1]+100],[g.face[0]+5,g.face[1]+5]]){await page.mouse.move(p[0],p[1]);await sleep(120)}}
    await sleep(700);{const e2=await eyes(page);assert.deepEqual(e2,e,view+': the eye keeps exactly its box and state (no tracking, no blink, no animation)');assert.match(await page.evaluate(()=>getComputedStyle([...document.querySelectorAll('.zenEye')].find(x=>x.offsetParent)).transform),/^matrix\(1, 0, 0, 1, /,view+': pure translation, never rotated or scaled')}
    assert.equal(await store(page),s0,view+': localStorage / IndexedDB untouched');assert.deepEqual(await page.evaluate(()=>window.__snd),[],view+': no sound or vibration');await ctx.close()}
}))

test('what does not count: clicks outside the Buddha, on the devices, drags, keyboard / script made clicks; the phone and the MP3 keep working under the eye',{timeout:8*60*1000},async()=>withSite(async(br,server)=>{
  const vp=VIEWS.desktop;const {ctx,page}=await open(br,server,vp,'zen',{unlock:true});const g=await geo(page)
  // outside the figure (lotus, steps, lake, sky)
  for(const p of [[80,100],[640,60],[g.fig[0][0]-60,g.fig[0][1]+20],[200,600],[1100,700],[g.face[0],g.fig[4][1]+60]])for(let i=0;i<5;i++){assert.ok(!inPoly(p,g.fig));await tap(page,vp,p)}
  assert.deepEqual(await eyes(page),[],'20+ clicks elsewhere: no eye')
  // drag that starts and ends on the Buddha, script-made and keyboard-made clicks
  await page.mouse.move(g.face[0],g.face[1]);await page.mouse.down();await page.mouse.move(g.face[0]-30,g.face[1]+40,{steps:6});await page.mouse.up();await sleep(100)
  for(let i=0;i<6;i++)await page.evaluate(([x,y])=>{document.elementFromPoint(x,y)?.click();document.dispatchEvent(new MouseEvent('click',{clientX:x,clientY:y,bubbles:true,detail:1}));window.dispatchEvent(new MouseEvent('click',{clientX:x,clientY:y,bubbles:true,detail:1}))},g.face)
  await page.keyboard.press('Enter');await page.keyboard.press('Space');await sleep(100)
  assert.deepEqual(await eyes(page),[],'drags and untrusted / keyboard clicks do not count')
  // clicks that land on a device never count, even where the device covers the Buddha's box
  const hand=await page.evaluate(()=>{const r=document.querySelector('.handset').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})
  for(let i=0;i<6;i++)await tap(page,vp,hand);assert.deepEqual(await eyes(page),[],'clicks on the phone do not count')
  // three real hits, then use the phone / MP3, then the fourth: the count survives device work
  for(let i=0;i<3;i++)await tap(page,vp,g.face)
  await page.evaluate(()=>{[...document.querySelectorAll('.handset button')].find(b=>b.textContent.trim().startsWith('OK'))?.click()});await sleep(1500)
  assert.equal(await page.evaluate(()=>!!document.querySelector('.studioPlayer')),true,'the MP3 is showing');assert.deepEqual(await eyes(page),[],'still no eye after device work')
  await tap(page,vp,g.face);let e=await eyes(page);assert.equal(e.length,1,'the fourth hit (after using the phone and the MP3) shows the eye')
  // the eye never blocks anything: keys, MP3 buttons and the wallpaper picker answer; back to the phone, the eye is still there
  await page.evaluate(()=>{[...document.querySelectorAll('.studioPlayer button')].find(b=>/BACK/.test(b.textContent))?.click()});await sleep(1500)
  assert.equal(await page.evaluate(()=>!!document.querySelector('.handset')),true,'back on the phone');e=await eyes(page);assert.equal(e.length,1,'the eye is still showing')
  const hs=async()=>page.evaluate(()=>document.querySelector('.handset').innerHTML.length+':'+document.querySelector('.handset').className)
  const a0=await hs();const mb=await page.evaluate(()=>{const b=[...document.querySelectorAll('.handset .dialkeys button,.handset button')].find(x=>(x.getAttribute('aria-label')||'')==='Menu');const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})
  await tap(page,vp,mb);await sleep(300);assert.notEqual(await hs(),a0,'the phone still answers its MENU key under the eye');await tap(page,vp,mb);await sleep(300);assert.equal((await eyes(page)).length,1,'and the eye is still there');await ctx.close()
}))

test('reset: leaving Zen clears the eye and the count; coming back is the plain wallpaper; reload resets; nothing is stored; other seven wallpapers never trigger',{timeout:10*60*1000},async()=>withSite(async(br,server)=>{
  const vp=VIEWS.desktop;const openWall=async page=>{await page.evaluate(()=>document.querySelector('[aria-label="Open Customize"]').click());await sleep(700);await page.evaluate(()=>[...document.querySelectorAll('.drawerTabs button')].find(b=>b.textContent.trim().endsWith('Wallpapers'))?.click());await sleep(300)}
  const {ctx,page}=await open(br,server,vp,'zen',{unlock:true});let g=await geo(page);const s0=await store(page)
  for(let i=0;i<4;i++)await tap(page,vp,g.face);assert.equal((await eyes(page)).length,1)
  // the stored settings after the eye shows: unchanged
  assert.equal(await store(page),s0)
  await openWall(page);await page.evaluate(()=>document.querySelector('[data-theme="paper"]').click());await sleep(400)
  assert.equal(await page.evaluate(()=>!document.querySelector('.zenEyeLayer')&&!document.querySelector('.zenEye')),true,'leaving Zen removes the eye layer')
  await page.evaluate(()=>document.querySelector('[data-theme="zen"]').click());await sleep(400)
  assert.deepEqual(await eyes(page),[],'back on Zen: plain wallpaper');await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Save')?.click());await sleep(700)
  g=await geo(page);for(let i=0;i<3;i++)await tap(page,vp,g.face);assert.deepEqual(await eyes(page),[],'the count restarted at zero (3 clicks: still nothing)');await tap(page,vp,g.face);assert.equal((await eyes(page)).length,1,'the 4th click after coming back')
  await page.reload({waitUntil:'load'});await sleep(900);assert.deepEqual(await eyes(page),[],'reload: plain wallpaper again');g=await geo(page);for(let i=0;i<3;i++)await tap(page,vp,g.face);assert.deepEqual(await eyes(page),[],'reload zeroed the count');await ctx.close()
  // every other wallpaper: no layer, no eye, however often the same spot is clicked
  for(const id of IDS.filter(i=>i!=='zen')){const {ctx,page}=await open(br,server,vp,id,{unlock:false});for(let i=0;i<8;i++)await tap(page,vp,[1110,130]);assert.equal(await page.evaluate(()=>document.querySelectorAll('.zenEyeLayer,.zenEye').length),0,id+': nothing');await ctx.close()}
}))

test('Snapshot: the picture is the plain Zen wallpaper (no eye), and exporting does not reset the egg; Help, User Guide and New Mail! are unaffected',{timeout:8*60*1000},async()=>withSite(async(br,server)=>{
  const vp=VIEWS.desktop;const {ctx,page}=await open(br,server,vp,'zen',{unlock:true});const g=await geo(page);for(let i=0;i<4;i++)await tap(page,vp,g.face);assert.equal((await eyes(page)).length,1)
  await page.evaluate(()=>{window.__clones=[];const c=Node.prototype.cloneNode;Node.prototype.cloneNode=function(d){const r=c.call(this,d);if(this.classList?.contains('world')||this.classList?.contains('zenEyeLayer')||this.querySelector?.('.zenEye'))window.__clones.push(r);return r}})
  await page.evaluate(()=>document.querySelector('.snapshotTrigger').click());await page.waitForSelector('.snapshotDialog[open]');await sleep(300)
  await page.evaluate(()=>[...document.querySelectorAll('.snapshotDialog button')].find(b=>b.textContent.includes('Save Snapshot')).click());await sleep(3500)
  const r=await page.evaluate(()=>({n:window.__clones.length,eye:window.__clones.some(c=>c.querySelector?.('.zenEye')||c.classList?.contains('zenEyeLayer')||c.classList?.contains('zenEye')),world:window.__clones.some(c=>c.classList?.contains('world'))}))
  assert.ok(r.world,'the export did copy the wallpaper layer');assert.ok(!r.eye,'no eye (or eye layer) in anything the export copied')
  await page.evaluate(()=>{const d=document.querySelector('.snapshotDialog[open]');d?.close?.()});await sleep(300);assert.equal((await eyes(page)).length,1,'exporting a Snapshot did not reset the egg')
  // the guide mentions nothing
  await page.evaluate(()=>[...document.querySelectorAll('.handset .dialkeys button')].find(b=>b.getAttribute('aria-label')==='User Guide')?.click());await page.waitForSelector('dialog.guideDialog[open]');const t=await page.evaluate(()=>document.querySelector('.guideDialog').innerText)
  assert.ok(!/eye|眼睛|佛|Buddha|Zen/i.test(t),'User Guide does not mention it');await page.keyboard.press('Escape');await sleep(300)
  await page.evaluate(()=>document.querySelector('.akiSignature').click());await page.waitForSelector('.creditsDialog[open]');const c=await page.evaluate(()=>document.querySelector('.creditsDialog').innerText);assert.ok(!/eye|眼睛|佛|Buddha/i.test(c),'Credits do not mention it')
  await ctx.close()
}))
