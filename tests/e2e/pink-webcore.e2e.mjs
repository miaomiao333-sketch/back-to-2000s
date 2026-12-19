// Eight wallpapers (Zen + Pink Webcore added, Old Web Cute shown as "Kawaii Pixel"), saved-settings compatibility, the Pink Webcore hidden mail, the Compact Browser layout and its landscape scrolling.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find(p=>fs.existsSync(p))
const IDS=['paper','dreamcore-desktop','old-web-cute','neo-digital-dream','heisei-pop','zen','pink-webcore','black']
const NAMES=['Paper White','Dreamcore Desktop','Kawaii Pixel','Neo Digital Dream','Heisei Pop','Zen','Pink Webcore','Black']
async function start(br,{w=1440,h=900,mobile=false,theme,raw,open=false}={}){
  const ctx=await br.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:w,height:h,isMobile:mobile,hasTouch:mobile})
  if(theme||raw)await page.evaluateOnNewDocument((t,r)=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('mt.background.v1',r??JSON.stringify({version:1,sync:true,phone:t,mp3:t}));sessionStorage.setItem('seeded','1')}},theme,raw)
  await page.goto(globalThis.__site.url,{waitUntil:'load'});await sleep(700)
  if(open){await page.click('.coverSide');await sleep(1700)}
  return {ctx,page}
}
async function withSite(fn){const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true});globalThis.__site=site;try{await fn(br)}finally{await br.close();await site.close()}}
const openWallpapers=async page=>{await page.evaluate(()=>document.querySelector('[aria-label="Open Customize"]').click());await sleep(700);await page.evaluate(()=>[...document.querySelectorAll('.drawerTabs button')].find(b=>b.textContent.trim().endsWith('Wallpapers'))?.click());await sleep(300)}
const rect=(page,sel)=>page.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom}},sel)

test('eight wallpapers: names, selection, saving and reload; Kawaii Pixel keeps the old id',{timeout:5*60*1000},async()=>withSite(async br=>{
  const {ctx,page}=await start(br,{open:true});await openWallpapers(page)
  const names=await page.evaluate(()=>[...document.querySelectorAll('.themeChoices button')].map(b=>b.textContent.trim()))
  assert.deepEqual(names,NAMES);assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.themeChoices button')].map(b=>b.dataset.theme)),IDS)
  await ctx.close()
  for(const id of IDS){
    const {ctx,page}=await start(br,{open:true});await openWallpapers(page)
    await page.evaluate(i=>document.querySelector('[data-theme="'+i+'"]').click(),id);await sleep(400)
    assert.equal(await page.evaluate(i=>document.querySelector('.world')?.classList.contains(i),id),true,id+' previews live')
    await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Save')?.click());await sleep(700)
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('mt.background.v1')));assert.equal(saved.phone,id)   // "Sync both devices" is off by default: only the phone's wallpaper changes
    await page.reload({waitUntil:'load'});await sleep(800)
    assert.equal(await page.evaluate(i=>document.querySelector('.world')?.classList.contains(i),id),true,id+' survives a reload')
    await ctx.close()}
}))

test('saved settings written by earlier versions still load (old ids, unknown ids, damaged data)',{timeout:3*60*1000},async()=>withSite(async br=>{
  // an earlier version saved the Old Web Cute wallpaper under its id; it must still be that wallpaper, now called Kawaii Pixel
  let s=await start(br,{theme:'old-web-cute'});assert.equal(await s.page.evaluate(()=>document.querySelector('.world').classList.contains('old-web-cute')),true)
  await s.page.click('.coverSide');await sleep(1700);await openWallpapers(s.page)
  assert.equal(await s.page.evaluate(()=>document.querySelector('[data-theme="old-web-cute"]').textContent.trim()),'Kawaii Pixel');assert.equal(await s.page.evaluate(()=>document.querySelector('[data-theme="old-web-cute"]').getAttribute('aria-pressed')),'true');await s.ctx.close()
  // a phone/MP3 pair that is not synced
  s=await start(br,{raw:JSON.stringify({version:1,sync:false,phone:'heisei-pop',mp3:'black'})});assert.equal(await s.page.evaluate(()=>document.querySelector('.world').classList.contains('heisei-pop')),true);await s.ctx.close()
  // unknown id and damaged JSON fall back to a valid wallpaper instead of breaking the page
  for(const raw of [JSON.stringify({version:1,sync:true,phone:'does-not-exist',mp3:'does-not-exist'}),'{not json']){
    s=await start(br,{raw});const cls=await s.page.evaluate(()=>document.querySelector('.world')?.className||'');assert.ok(IDS.some(i=>cls.includes(i)),'fallback wallpaper for '+raw+': '+cls);await s.ctx.close()}
}))

test('Pink Webcore hidden mail: trigger, restore, close, hide in Compact, reset; absent on every other wallpaper',{timeout:4*60*1000},async()=>withSite(async br=>{
  let {ctx,page}=await start(br,{theme:'pink-webcore',open:true})
  const kind=()=>page.evaluate(()=>{const e=document.querySelector('.pwMailItem');return e?e.className.replace('pwMailItem','').trim():null})
  assert.equal(await kind(),'mail');await page.click('.pwMailItem');await sleep(150);assert.equal(await kind(),'eye')
  // the eye is still: no text, nothing else changes
  assert.equal(await page.evaluate(()=>document.querySelector('.pwMailBody').textContent.trim()),'')
  await page.click('.pwMailItem');await sleep(150);assert.equal(await kind(),'mail')
  await page.click('.pwMailItem');await sleep(150)
  // squeezing into Compact hides the window but keeps its state; going back restores it
  await page.setViewport({width:360,height:640});await sleep(500)
  assert.equal(await page.evaluate(()=>document.body.hasAttribute('data-pw-compact')&&getComputedStyle(document.querySelector('.pwMail')).display==='none'),true)
  await page.setViewport({width:1440,height:900});await sleep(500);assert.equal(await kind(),'eye');assert.equal(await page.evaluate(()=>document.body.hasAttribute('data-pw-compact')),false)
  // the phone still works while the eye is showing (the folder grid answers the OK key)
  assert.equal(await page.evaluate(()=>!!document.querySelector('main .handset .lcd')),true)
  await page.click('.pwClose');await sleep(150);assert.equal(await page.evaluate(()=>!document.querySelector('.pwMail')),true)
  // switch wallpaper away and back: initial state again
  await openWallpapers(page);await page.evaluate(()=>document.querySelector('[data-theme="zen"]').click());await sleep(400)
  assert.equal(await page.evaluate(()=>!document.querySelector('.pwMail')&&!document.querySelector('.pw')),true,'nothing of Pink Webcore is left on another wallpaper')
  await page.evaluate(()=>document.querySelector('[data-theme="pink-webcore"]').click());await sleep(400);assert.equal(await kind(),'mail');await ctx.close()
  for(const id of IDS.filter(i=>i!=='pink-webcore')){({ctx,page}=await start(br,{theme:id}));assert.equal(await page.evaluate(()=>!document.querySelector('.pwMail')&&!document.querySelector('.pw')&&!document.body.hasAttribute('data-pw-compact')),true,id+': no Pink Webcore parts');await ctx.close()}
}))

test('Pink Webcore layout: devices sit inside the page area; Compact Browser when short; landscape scrolls inside the page',{timeout:6*60*1000},async()=>withSite(async br=>{
  const inside=async(page,label)=>{const d=await rect(page,'main .handset,main .studioPlayer'),p=await rect(page,'.pwPage'),st=await rect(page,'.pwStatus'),bottom=st&&st.b-st.t>0?st.t:await page.evaluate(()=>innerHeight)
    assert.ok(d.t>=p.t-1&&d.b<=bottom+1&&d.l>=p.l-1&&d.r<=p.r+1,label+': device inside the page area '+JSON.stringify({d,p,bottom}))}
  // full frame on a normal desktop and phone, for the three device states
  for(const [w,h,mob] of [[1440,900,false],[390,844,true],[820,1180,true]])for(const state of ['closed','open','mp3']){
    const {ctx,page}=await start(br,{w,h,mobile:mob,theme:'pink-webcore'});if(state!=='closed'){await page.click('.coverSide');await sleep(1700)};if(state==='mp3'){await page.evaluate(()=>document.querySelector('.centerKey').click());await sleep(2000)}
    assert.equal(await page.evaluate(()=>document.body.hasAttribute('data-pw-compact')),false,`${w}x${h} stays on the full frame`);await inside(page,`${w}x${h} ${state}`)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),true,'the page itself does not scroll');await ctx.close()}
  // short portrait screens: Compact Browser (menu, toolbar, status bar and mail dropped; strawberry, title and address bar kept)
  for(const [w,h] of [[360,640],[320,568]])for(const state of ['closed','open','mp3']){
    const {ctx,page}=await start(br,{w,h,mobile:true,theme:'pink-webcore'});if(state!=='closed'){await page.click('.coverSide');await sleep(1700)};if(state==='mp3'){await page.evaluate(()=>document.querySelector('.centerKey').click());await sleep(2000)}
    const c=await page.evaluate(()=>({compact:document.body.hasAttribute('data-pw-compact'),menuHidden:getComputedStyle(document.querySelector('.pwRow.b')).display==='none',titleShown:getComputedStyle(document.querySelector('.pwRow.a')).display!=='none',addressShown:getComputedStyle(document.querySelector('.pwRow.c')).display!=='none',statusHidden:getComputedStyle(document.querySelector('.pwStatus')).display==='none'}))
    assert.deepEqual(c,{compact:true,menuHidden:true,titleShown:true,addressShown:true,statusHidden:true},`${w}x${h} ${state}`);await inside(page,`${w}x${h} ${state} compact`)
    // the signature and Snapshot stay clear of the device (Snapshot uses its bottom fallback spot where the top right would touch the device)
    const d=await rect(page,'main .handset,main .studioPlayer');for(const sel of ['.akiSignature','.snapshotTrigger']){const x=await rect(page,sel);assert.ok(x.t>=d.b-1||x.r<=d.l||x.l>=d.r||x.b<=d.t,`${w}x${h} ${state}: ${sel} clear of the device`)}
    assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),true);await ctx.close()}
  // landscape 844x390: the browser frame stays fixed and the page area scrolls, so every key can be reached; nothing is rotated or shrunk below the usual minimum
  {const {ctx,page}=await start(br,{w:844,h:390,mobile:true,theme:'pink-webcore',open:true})
   const m=await page.evaluate(()=>{const e=document.querySelector('main');return {sh:e.scrollHeight,ch:e.clientHeight,compact:document.body.hasAttribute('data-pw-compact'),oy:getComputedStyle(e).overflowY,doc:document.documentElement.scrollHeight,inner:innerHeight}})
   assert.ok(m.compact&&m.oy==='auto'&&m.sh>m.ch,'landscape open phone scrolls inside the page area '+JSON.stringify(m));assert.ok(m.doc<=m.inner,'the document itself does not scroll')
   const frameTop=(await rect(page,'.pwTop')).t;await page.evaluate(()=>{const e=document.querySelector('main');e.scrollTop=e.scrollHeight});await sleep(300)
   assert.equal((await rect(page,'.pwTop')).t,frameTop,'frame stays fixed while scrolling')
   const keys=await page.evaluate(()=>[...document.querySelectorAll('main .handset .keybed button')].map(b=>{const r=b.getBoundingClientRect();return [r.top,r.bottom,r.width,r.height]}))
   const med=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];assert.ok(keys.length>=21&&med(keys.map(k=>k[2]))>=17&&med(keys.map(k=>k[3]))>=17,'the typical key keeps the size it has on a 360 px wide phone (about 18-21 px): '+JSON.stringify(keys.map(k=>k.slice(2).map(Math.round))));assert.ok(Math.max(...keys.map(k=>k[1]))<=390+1,'the lowest key can be scrolled into view')
   await page.evaluate(()=>{document.querySelector('main').scrollTop=0});await sleep(200);const top=await page.evaluate(()=>{const e=document.querySelector('main .handset').getBoundingClientRect();return e.top});assert.ok(top>=frameTop,'scrolled back to the top, the phone starts below the title/address bar');await ctx.close()}
}))

test('other wallpapers keep the ordinary layout (no Pink Webcore rules apply)',{timeout:3*60*1000},async()=>withSite(async br=>{
  const measure=async theme=>{const {ctx,page}=await start(br,{w:360,h:640,mobile:true,theme,open:true});const r=await page.evaluate(()=>{const m=document.querySelector('main'),cs=getComputedStyle(m),d=document.querySelector('main .handset').getBoundingClientRect();return {pos:cs.position,top:cs.top,mt:cs.marginTop,ml:cs.marginLeft,minH:cs.minHeight,pad:cs.paddingBottom,dev:[d.left,d.top,d.right,d.bottom].map(Math.round)}});await ctx.close();return r}
  const base=await measure('paper')
  for(const id of ['zen','heisei-pop','neo-digital-dream','dreamcore-desktop','old-web-cute','black']){const r=await measure(id);assert.deepEqual(r,base,id+' lays out exactly like the plain background')}
  const pink=await measure('pink-webcore');assert.notDeepEqual(pink.dev,base.dev)
}))

test('Pink Webcore memorial photos: all four ratios export, and the photo shows the browser page (no mail or eye)',{timeout:6*60*1000},async()=>withSite(async br=>{
  const ratios=[[1080,1920],[1080,1350],[1080,1080],[1920,1080]]
  for(const [i,[w,h]] of ratios.entries()){
    const ctx=await br.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:1440,height:900})
    const dl=fs.mkdtempSync(path.join(os.tmpdir(),'pwsnap-'));await (await page.createCDPSession()).send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dl,browserContextId:ctx.id})
    await page.evaluateOnNewDocument(()=>localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:'pink-webcore',mp3:'pink-webcore'})))
    await page.goto(globalThis.__site.url,{waitUntil:'load'});await sleep(700);await page.click('.coverSide');await sleep(1700)
    await page.click('.pwMailItem');await sleep(150)   // the eye is showing on the page...
    await page.evaluate(()=>document.querySelector('.snapshotTrigger').click());await sleep(400)
    await page.evaluate(n=>{const s=document.querySelector('.snapshotDialog select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,String(n));s.dispatchEvent(new Event('change',{bubbles:true}))},i)
    await page.evaluate(()=>[...document.querySelectorAll('.snapshotDialog button')].find(b=>/Save Snapshot/.test(b.textContent)).click())
    let f=null;for(let k=0;k<80&&!f;k++){await sleep(400);f=fs.readdirSync(dl).find(x=>x.endsWith('.png'))}
    assert.ok(f,`ratio ${w}x${h} exported`);const png=fs.readFileSync(path.join(dl,f));assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h)
    fs.rmSync(dl,{recursive:true,force:true});await ctx.close()}
}))

// Eye mode (the hidden mail clicked): the envelope becomes one main eye, then single eyes surface across the page area under the address bar BEHIND the device (a wall of DOM eyes next to .world, never inside it); chrome untouched; fully reversible; never in a memorial photo.
test('Pink Webcore eye mode: field of eyes on the page area only, behind the device, reversible, reset on wallpaper change, not in memorial photos',{timeout:8*60*1000},async()=>withSite(async br=>{
  const field=page=>page.evaluate(()=>{const p=document.querySelector('.pwPage').getBoundingClientRect(),w=document.querySelector('.pwEyeWall'),c=w&&getComputedStyle(w),r=w&&w.getBoundingClientRect();return {attr:document.body.hasAttribute('data-pw-eye'),wall:!!w,count:w?w.querySelectorAll('.pwEye').length:0,main:!!document.querySelector('.pwMailItem .pwEye'),inWorld:!!document.querySelector('.world .pwEye,.world .pwEyeWall'),disp:c&&c.display,pe:c&&c.pointerEvents,pos:c&&c.position,rect:r&&[r.left,r.top,r.right,r.bottom],page:[p.left,p.top,p.right,p.bottom]}})
  const kind=page=>page.evaluate(()=>document.querySelector('.pwMailItem')?.className.replace('pwMailItem','').trim()??null)
  const off=async(page,msg)=>{const f=await field(page);assert.equal(f.attr,false,msg+': flag');assert.equal(f.wall,false,msg+': no wall');assert.equal(f.main,false,msg+': no main eye')}
  // desktop, phone closed (so the device can still be operated while the eyes show)
  let {ctx,page}=await start(br,{theme:'pink-webcore'})
  await off(page,'normal');await page.click('.pwMailItem');await sleep(1900)
  let f=await field(page);assert.equal(f.attr,true);assert.equal(f.wall,true);assert.equal(f.main,true,'the envelope became the main eye');assert.ok(f.count>=30&&f.count<=90,'a moderate number of eyes: '+f.count);assert.equal(f.inWorld,false,'eyes are outside .world');assert.equal(f.pe,'none');assert.equal(f.pos,'fixed')
  for(let i=0;i<4;i++)assert.ok(Math.abs(f.rect[i]-f.page[i])<1.5,'the wall is exactly the page box: '+JSON.stringify([f.rect,f.page]))
  // only the page area: the field is the page box; the title bar, menu, toolbar, address bar and status bar are above/below it and not painted over
  const top=await rect(page,'.pwTop'),st=await rect(page,'.pwStatus');assert.ok(f.rect[1]>=top.b-1,'field starts under the address bar');assert.ok(f.rect[3]<=st.t+1,'field ends above the status bar')
  // the device is in front of the eyes and still works
  const hit=await page.evaluate(()=>{const b=document.querySelector('main .handset').getBoundingClientRect();return document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)?.closest('.handset')?!0:!1});assert.equal(hit,true,'the device, not the field, receives the pointer')
  await page.click('.coverSide');await sleep(1800);assert.equal(await page.evaluate(()=>!!document.querySelector('main .handset.open,main .handset.opening')),true,'phone opens while the eyes show')
  // click the eye again: back to the envelope and a clean page
  await page.click('.pwMailItem');await sleep(300);assert.equal(await kind(page),'mail');await off(page,'restored')
  // eye again, then X: window gone and page clean
  await page.click('.pwMailItem');await sleep(500);assert.equal((await field(page)).attr,true)
  await page.click('.pwClose');await sleep(300);assert.equal(await page.evaluate(()=>!document.querySelector('.pwMail')),true);await off(page,'closed with X')
  await ctx.close()
  // switching to another wallpaper and back resets everything
  ;({ctx,page}=await start(br,{theme:'pink-webcore',open:true}));await page.click('.pwMailItem');await sleep(500);assert.equal((await field(page)).attr,true)
  await openWallpapers(page);await page.evaluate(()=>document.querySelector('[data-theme="zen"]').click());await sleep(400);assert.equal(await page.evaluate(()=>document.body.hasAttribute('data-pw-eye')),false,'flag gone on another wallpaper')
  await page.evaluate(()=>document.querySelector('[data-theme="pink-webcore"]').click());await sleep(500);assert.equal(await kind(page),'mail');await off(page,'after switching back')
  await page.evaluate(()=>document.querySelector('.decoDrawer .commit')?.click());await sleep(1500)   // leave the Customize drawer (the mail window steps aside while it is open)
  // squeezed into a layout where the mail window is hidden (the only way out of eye mode), the field steps aside too and returns with it
  await page.click('.pwMailItem');await sleep(400);await page.setViewport({width:360,height:640});await sleep(600)
  f=await field(page);assert.ok(f.disp==='none','field hidden where the mail window is hidden');await page.setViewport({width:1440,height:900});await sleep(600);f=await field(page);assert.notEqual(f.disp,'none');assert.equal(f.attr,true);await ctx.close()
  // portrait phone: the tall sheet; the device still on top
  ;({ctx,page}=await start(br,{w:390,h:844,mobile:true,theme:'pink-webcore'}));await page.click('.pwMailItem');await sleep(1900);f=await field(page);assert.equal(f.wall,true);assert.ok(f.count>=20&&f.count<=90,'phone: '+f.count);assert.notEqual(f.disp,'none')
  await page.click('.pwMailItem');await sleep(300);await off(page,'phone restored');await ctx.close()
  // memorial photo while the eyes show equals the photo without them (the field never enters the export)
  const shot=async mode=>{const c=await br.createBrowserContext(),p=await c.newPage();await p.setViewport({width:1440,height:900});const dl=fs.mkdtempSync(path.join(os.tmpdir(),'pweye-'));await (await p.createCDPSession()).send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dl,browserContextId:c.id})
    await p.evaluateOnNewDocument(()=>localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:'pink-webcore',mp3:'pink-webcore'})));await p.goto(globalThis.__site.url,{waitUntil:'load'});await sleep(700);await p.click('.coverSide');await sleep(1700)
    if(mode==='eye'){await p.click('.pwMailItem');await sleep(1900)}
    await p.evaluate(()=>document.querySelector('.snapshotTrigger').click());await sleep(400)
    await p.evaluate(()=>{const s=document.querySelector('.snapshotDialog select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'1');s.dispatchEvent(new Event('change',{bubbles:true}))})
    await p.evaluate(()=>[...document.querySelectorAll('.snapshotDialog button')].find(b=>/Save Snapshot/.test(b.textContent)).click())
    let name=null;for(let k=0;k<80&&!name;k++){await sleep(400);name=fs.readdirSync(dl).find(x=>x.endsWith('.png'))};assert.ok(name,'exported ('+mode+')');const b64=fs.readFileSync(path.join(dl,name)).toString('base64');fs.rmSync(dl,{recursive:true,force:true});await c.close();return b64}
  const a=await shot('normal'),b=await shot('eye')
  const c=await br.createBrowserContext(),p=await c.newPage();await p.goto('about:blank')
  const diff=await p.evaluate(async(a,b)=>{const load=async s=>{const bm=await createImageBitmap(await (await fetch('data:image/png;base64,'+s)).blob());const cv=new OffscreenCanvas(bm.width,bm.height),g=cv.getContext('2d');g.drawImage(bm,0,0);return g.getImageData(0,0,bm.width,bm.height).data}
    const x=await load(a),y=await load(b);let n=0;for(let i=0;i<x.length;i+=4)if(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2])>40)n++;return n/(x.length/4)},a,b)
  await c.close();assert.ok(diff<.002,'memorial photo with eyes on screen differs from the plain one in '+(diff*100).toFixed(3)+'% of its pixels')
}))

// The eye animation: main eye first, the others one by one (0.2-0.4 s later, finished by about 1.5 s), every iris follows the mouse a little, nothing else moves.
test('Pink Webcore eye animation: main eye first, background eyes surface one by one, irises follow the mouse with restraint, touch ignored, relax on leave',{timeout:4*60*1000},async()=>withSite(async br=>{
  const {ctx,page}=await start(br,{theme:'pink-webcore'});await page.mouse.move(300,300)
  const run=await page.evaluate(()=>new Promise(res=>{
    const t0=performance.now();document.querySelector('.pwMailItem').click();const out=[]
    const tick=()=>{const t=performance.now()-t0,m=document.querySelector('.pwMailItem .pwEye'),eyes=[...document.querySelectorAll('.pwEyeWall .pwEye')]
      const vis=eyes.filter(e=>+getComputedStyle(e).opacity>.02).length,full=eyes.filter(e=>+getComputedStyle(e).opacity>=+e.style.getPropertyValue('--o')-.01).length
      out.push({t,main:m?+getComputedStyle(m).opacity:0,vis,full,n:eyes.length});t<2200?requestAnimationFrame(tick):res(out)};requestAnimationFrame(tick)}))
  // Order is checked on the sampled frames (it holds however slow the machine is); the TIMES are checked on the animations' own specification, because wall-clock frame times stretch when the machine is loaded.
  const firstBg=run.find(x=>x.vis>0),mainStart=run.find(x=>x.main>.02)
  assert.ok(mainStart&&firstBg&&mainStart.t<=firstBg.t,'the main eye starts before the first background eye: '+mainStart?.t+' vs '+firstBg?.t)
  assert.ok(run.some(x=>x.vis>3&&x.vis<x.n-3),'they surface gradually, not all at once')
  assert.ok(run.at(-1).full===run.at(-1).n,'all eyes are in at the end')
  // the timings come from the animations' own settings
  const rules=await page.evaluate(()=>{return {main:getComputedStyle(document.querySelector('.pwMailItem .pwEye')).animationDuration,wall:getComputedStyle(document.querySelector('.pwEyeWall'),'::before').animationDuration}})
  assert.equal(rules.main,'0.4s','main eye opens in 0.4 s');assert.equal(rules.wall,'1s')
  const delays=await page.evaluate(()=>[...document.querySelectorAll('.pwEyeWall .pwEye')].map(e=>({d:parseFloat(getComputedStyle(e).animationDelay),u:parseFloat(getComputedStyle(e).animationDuration)})))
  const first=Math.min(...delays.map(x=>x.d)),last=Math.max(...delays.map(x=>x.d+x.u))
  assert.ok(first>=.2&&first<=.4,'the first background eye starts 0.2-0.4 s in: '+first);assert.ok(last<=1.5&&last>=.8,'the last one is in by 0.8-1.5 s: '+last)
  assert.ok(new Set(delays.map(x=>x.d.toFixed(3))).size>delays.length*.8,'their delays differ (a creeping spread, not a block)')
  // gaze: mouse far left vs far right, at the main eye and the others; small amplitude
  const gaze=()=>page.evaluate(()=>[...document.querySelectorAll('.pwMailItem .pwIris'),...document.querySelectorAll('.pwEyeWall .pwIris')].map(ir=>{const e=ir.closest('.pwEye'),a=ir.getBoundingClientRect(),b=e.getBoundingClientRect();return [+(((a.left+a.width/2)-(b.left+b.width/2))/(b.width)*100).toFixed(2),+(((a.top+a.height/2)-(b.top+b.height/2))/(b.width*.62)*100).toFixed(2)]}))   // where the iris sits, in screen space, as % of the eye's width / height
  await page.mouse.move(40,760,{steps:5});await sleep(250);const L=await gaze()
  await page.mouse.move(1436,760,{steps:5});await sleep(250);const R=await gaze()
  assert.ok(L.length>=30&&L.every(Boolean),'every iris has a gaze')
  assert.ok(L[0][0]<-3&&R[0][0]>2,'the main eye looks left then right: '+L[0]+' / '+R[0])
  const moved=L.filter((g,i)=>R[i]&&R[i][0]-g[0]>2).length;assert.ok(moved>L.length*.7,'most background eyes follow too: '+moved+'/'+L.length)
  for(const g of [...L,...R]){assert.ok(Math.abs(g[0])<=6.6+1.6,'horizontal amplitude is restrained: '+g);assert.ok(Math.abs(g[1])<=5.1+1.1,'vertical amplitude is restrained: '+g)}
  // touch input is ignored: the gaze stays as it was
  await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',clientX:700,clientY:100,bubbles:true})));await sleep(150);assert.deepEqual(await gaze(),R,'touch does not move the gaze')
  // still mouse: the gaze stays; leaving the window: slowly back to the resting gaze
  await sleep(500);assert.deepEqual(await gaze(),R,'a still mouse keeps the gaze')
  await page.evaluate(()=>document.documentElement.dispatchEvent(new MouseEvent('mouseleave',{relatedTarget:null})));await sleep(150)
  assert.equal(await page.evaluate(()=>document.body.dataset.pwGaze),'relax');const Z=await page.evaluate(()=>[...document.querySelectorAll('.pwMailItem .pwIris,.pwEyeWall .pwIris')].map(e=>(/translate\(([-\d.e]+)%, ?([-\d.e]+)%\)/.exec(e.style.transform)||[0,9,9]).slice(1).map(Number)));assert.ok(Z.every(g=>Math.abs(g[0])<=1.6&&Math.abs(g[1])<=1.1),'the target is the resting gaze (the iris then glides there): '+Z[0])
  assert.equal(await page.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('.pwIris')).transitionDuration)),1.6,'the return is slow')
  // the mouse comes back: it follows again
  await page.mouse.move(60,400,{steps:3});await sleep(250);assert.equal(await page.evaluate(()=>document.body.dataset.pwGaze??null),null);assert.ok((await gaze())[0][0]<-3)
  // closing the mail removes every eye and the tracker (no stray gaze data)
  await page.click('.pwClose');await sleep(300);assert.equal(await page.evaluate(()=>document.querySelectorAll('.pwEye').length),0)
  await ctx.close()
}))

// Lifecycle: rapid toggling, closing or switching mid-animation and resizing leave no eyes, animations, flags, pointer listeners or ResizeObservers behind.
test('Pink Webcore eye lifecycle: rapid toggle, close mid-animation, switch wallpaper, resize - nothing is left behind',{timeout:4*60*1000},async()=>withSite(async br=>{
  const watch=page=>page.evaluateOnNewDocument(()=>{
    const live=[],A=EventTarget.prototype.addEventListener,R=EventTarget.prototype.removeEventListener,watched=t=>t==='pointermove'||t==='mouseleave'
    EventTarget.prototype.addEventListener=function(t,f,o){if(watched(t)&&typeof f==='function')live.push([this,t,f]);return A.call(this,t,f,o)}
    EventTarget.prototype.removeEventListener=function(t,f,o){if(watched(t)){const i=live.findIndex(x=>x[0]===this&&x[1]===t&&x[2]===f);if(i>=0)live.splice(i,1)}return R.call(this,t,f,o)}
    let ro=0;const RO=window.ResizeObserver;window.ResizeObserver=class extends RO{constructor(cb){super(cb);ro++;this.__d=false}disconnect(){if(!this.__d){this.__d=true;ro--}super.disconnect()}}
    window.__live=()=>({listeners:live.length,observers:ro})})
  const state=page=>page.evaluate(()=>({...window.__live(),eyes:document.querySelectorAll('.pwEyeWall .pwEye,.pwMailItem .pwEye').length,walls:document.querySelectorAll('.pwEyeWall').length,flag:document.body.hasAttribute('data-pw-eye'),gaze:document.body.hasAttribute('data-pw-gaze'),anims:document.getAnimations().filter(a=>/^pw(Eye|Wall|MainEye)/.test(a.animationName||'')).length}))
  const fresh=async(w=1440,h=900)=>{const ctx=await br.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:w,height:h});await watch(page)
    await page.evaluateOnNewDocument(()=>localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:'pink-webcore',mp3:'pink-webcore'})));await page.goto(globalThis.__site.url,{waitUntil:'load'});await sleep(900);return {ctx,page}}
  const clean=(s,base,msg)=>{assert.equal(s.eyes,0,msg+': DOM eyes');assert.equal(s.walls,0,msg+': wall');assert.equal(s.flag,false,msg+': flag');assert.equal(s.gaze,false,msg+': gaze flag');assert.equal(s.anims,0,msg+': running animations');assert.equal(s.listeners,base.listeners,msg+': pointer listeners');assert.equal(s.observers,base.observers,msg+': observers')}
  // 1) rapid toggling, then closing in the middle of the reveal
  let {ctx,page}=await fresh();const base=await state(page);await page.mouse.move(500,400)
  for(let i=0;i<14;i++){await page.click('.pwMailItem');await sleep(i%3?30:90)}
  await sleep(2000);let s=await state(page);const kind=await page.evaluate(()=>document.querySelector('.pwMailItem').className);assert.ok(/mail/.test(kind)||s.walls===1,'after an even number of clicks it is the envelope again')
  if(/eye/.test(kind))await page.click('.pwMailItem');await sleep(300);s=await state(page);assert.equal(s.eyes,0,'envelope again: no eyes');assert.equal(s.walls,0);assert.equal(s.listeners,base.listeners,'envelope again: listeners');assert.equal(s.observers,base.observers)
  await page.click('.pwMailItem');await sleep(120);assert.ok((await state(page)).eyes>0,'mid-reveal');await page.click('.pwClose');await sleep(300);clean(await state(page),base,'closed mid-animation')
  await ctx.close()
  // 2) switching wallpaper in the middle of the reveal, and back
  ;({ctx,page}=await fresh());const b2=await state(page);await page.click('.coverSide');await sleep(1700);await page.click('.pwMailItem');await sleep(150)
  await openWallpapers(page);await page.evaluate(()=>document.querySelector('[data-theme="zen"]').click());await sleep(500);clean(await state(page),b2,'switched to Zen')
  await page.evaluate(()=>document.querySelector('[data-theme="pink-webcore"]').click());await sleep(500);s=await state(page);assert.equal(s.eyes,0,'back on Pink Webcore: a clean envelope');await ctx.close()
  // 3) resizing while the eyes show: one wall, always exactly the page box, then closing cleans up
  ;({ctx,page}=await fresh());const b3=await state(page);await page.click('.pwMailItem');await sleep(300)
  for(const [w,h] of [[1000,700],[1440,900],[1200,800],[390,844],[1440,900]]){await page.setViewport({width:w,height:h});await sleep(120)}
  await sleep(1600);const f=await page.evaluate(()=>{const p=document.querySelector('.pwPage').getBoundingClientRect(),w=document.querySelector('.pwEyeWall').getBoundingClientRect();return {walls:document.querySelectorAll('.pwEyeWall').length,eyes:document.querySelectorAll('.pwEyeWall .pwEye').length,d:[w.left-p.left,w.top-p.top,w.right-p.right,w.bottom-p.bottom].map(Math.abs)}})
  assert.equal(f.walls,1);assert.ok(f.eyes>=30&&f.eyes<=90,'eyes after resizing: '+f.eyes);assert.ok(f.d.every(x=>x<1.5),'the wall follows the page box: '+f.d)
  const during=await state(page);assert.ok(during.listeners>b3.listeners&&during.observers>b3.observers,'the watcher sees the tracker while the eyes show (so the clean-up checks mean something): '+JSON.stringify([during,b3]))
  await page.click('.pwClose');await sleep(300);clean(await state(page),b3,'closed after resizing');await ctx.close()
}))
