// Phase 3 - Pink Webcore hidden "Help": clicking the word Help in the drawn menu bar cuts to a silent black screen with one line of text for about 3.2 s, then everything is exactly as before.
// Entry (invisible hit area, only where the menu bar is shown, only on Pink Webcore), the black screen (covers everything, hard cut in and out), the text (font, size, blur, centred, fade-in timing), 
// repeat / fast clicks / Escape, state restored, silence (no sound or vibration calls), isolation from the phone's ? User Guide / Credits / Snapshot, regression of the New Mail! hidden mail.
// Hosted build (dist-web, or MT_DIST_WEB=<dir>); MT_SHOTS=<dir> keeps screenshots.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const dist=process.env.MT_DIST_WEB?path.resolve(process.env.MT_DIST_WEB):path.join(root,'dist-web'),shots=process.env.MT_SHOTS?path.resolve(process.env.MT_SHOTS):'';if(shots)fs.mkdirSync(shots,{recursive:true})
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw new Error('Chrome not found');return h}
const IDS=['paper','dreamcore-desktop','old-web-cute','neo-digital-dream','heisei-pop','zen','pink-webcore','black']
const VIEWS={desktop:{width:1280,height:800},phone:{width:412,height:915,deviceScaleFactor:2,isMobile:true,hasTouch:true},phoneSmall:{width:360,height:740,deviceScaleFactor:3,isMobile:true,hasTouch:true},landscape:{width:915,height:412,deviceScaleFactor:2,isMobile:true,hasTouch:true}}
async function withSite(fn){const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true});try{await fn(browser,server)}finally{await browser.close();await server.close()}}
async function open(browser,server,vp,id='pink-webcore',{unlock=true}={}){const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport(vp)
  await page.evaluateOnNewDocument(t=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:t,mp3:t}));sessionStorage.setItem('seeded','1')}
    // record sound / vibration calls (the Help screen must be silent)
    window.__sound=[];const V=navigator.vibrate?.bind(navigator);navigator.vibrate=(...a)=>{window.__sound.push(['vibrate',a[0]]);return V?V(...a):true}
    const OS=window.AudioContext||window.webkitAudioContext;if(OS){const o=OS.prototype.createOscillator;OS.prototype.createOscillator=function(){window.__sound.push(['osc',performance.now()]);return o.call(this)}}
    const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.__sound.push(['play',performance.now()]);return P.call(this)}},id)
  await page.goto(server.url,{waitUntil:'load'});await page.waitForSelector('.coverSide');await sleep(700);if(unlock){await page.click('.coverSide');await page.waitForSelector('.handset.open .dialkeys');await sleep(1700)}return {ctx,page}}
const helpPoint=page=>page.evaluate(()=>{const h=document.querySelector('.pwHelp');if(!h)return null;const r=h.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,l:r.left,t:r.top,top:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===h}})
const voidInfo=page=>page.evaluate(()=>{const v=document.querySelector('.pwVoid');if(!v)return null;const s=v.querySelector('span'),r=v.getBoundingClientRect(),t=s.getBoundingClientRect(),cs=getComputedStyle(s);return {el:performance.now()-(window.__t?.on||performance.now()),count:document.querySelectorAll('.pwVoid').length,bg:getComputedStyle(v).backgroundColor,box:[r.left,r.top,r.right,r.bottom],vw:innerWidth,vh:innerHeight,text:s.textContent,op:+cs.opacity,size:cs.fontSize,weight:cs.fontWeight,family:cs.fontFamily,filter:cs.filter,shadow:cs.textShadow,color:cs.color,nowrap:cs.whiteSpace,cx:(t.left+t.right)/2,cy:(t.top+t.bottom)/2,tw:t.width,th:t.height,inWorld:!!v.closest('.world'),hits:[[5,5],[innerWidth-5,5],[5,innerHeight-5],[innerWidth-5,innerHeight-5],[innerWidth/2,innerHeight/2]].map(([x,y])=>document.elementFromPoint(x,y)===v||v.contains(document.elementFromPoint(x,y)))}})
const store=page=>page.evaluate(async()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return JSON.stringify(o)+JSON.stringify((await indexedDB.databases()).map(d=>d.name).sort())})
const appState=page=>page.evaluate(()=>JSON.stringify({href:location.href,hist:history.length,hs:document.querySelector('.handset')?.className,sel:[...document.querySelectorAll('.handset .selected,.handset [aria-pressed=true],.handset [aria-selected=true]')].map(e=>e.textContent.trim().slice(0,20)),mail:document.querySelector('.pwMailItem')?.className,body:document.body.className,world:document.querySelector('.world')?.className,sx:scrollX,sy:scrollY,dialogs:document.querySelectorAll('dialog[open]').length,theme:localStorage.getItem('mt.background.v1')}))
const click=async(page,p)=>{await page.mouse.click(p.x,p.y)}

test('entry: an invisible Help hit area only on Pink Webcore, where the menu bar is shown, on top of the artwork; nothing about it can be seen',{timeout:5*60*1000},async()=>withSite(async(br,server)=>{
  for(const id of IDS){const {ctx,page}=await open(br,server,VIEWS.desktop,id,{unlock:false});const n=await page.evaluate(()=>[document.querySelectorAll('.pwHelp').length,document.querySelectorAll('.pwVoid').length]);assert.deepEqual(n,id==='pink-webcore'?[1,0]:[0,0],id+': Help hit area only on Pink Webcore');await ctx.close()}
  for(const [view,vp] of Object.entries(VIEWS)){const {ctx,page}=await open(br,server,vp,'pink-webcore',{unlock:false});const p=await helpPoint(page),compact=await page.evaluate(()=>document.body.hasAttribute('data-pw-compact'))
    if(compact){assert.ok(!p||p.w===0||await page.evaluate(()=>getComputedStyle(document.querySelector('.pwRow.b')).display==='none'),view+': Compact Browser drops the menu bar, so Help is gone with it');await ctx.close();continue}
    assert.ok(p&&p.top,view+': the hit area is the topmost thing at its centre '+JSON.stringify(p));assert.ok(p.w>=30&&p.h>=28,view+': a usable touch size '+p.w+'x'+p.h)
    const look=await page.evaluate(()=>{const h=document.querySelector('.pwHelp'),cs=getComputedStyle(h),r=h.getBoundingClientRect(),m=document.querySelector('.pwRow.b').getBoundingClientRect();return {bg:cs.backgroundColor,bi:cs.backgroundImage,border:cs.borderTopWidth,out:cs.outlineStyle,sh:cs.boxShadow,an:cs.animationName,tr:cs.transitionDuration,cur:cs.cursor,op:cs.opacity,inBand:r.top>=m.top-1&&r.bottom<=m.bottom+20,text:h.textContent,tab:h.tabIndex}})
    assert.deepEqual([look.bg,look.bi,look.border,look.sh,look.an,look.cur,look.op,look.text],['rgba(0, 0, 0, 0)','none','0px','none','none','default','1',''],view+': no look, no glow, no pointer hint '+JSON.stringify(look))
    // File / Edit / View / Favorites / Tools are plain artwork: nothing sits over them, and the hit area stays clear of "Tools" (right edge about 503 of 1200)
    const u=await page.evaluate(()=>{const l=document.querySelector('.pwRow.b b').getBoundingClientRect(),u=l.width/985;return {l:l.left,u,toolsRight:l.left+503*u}});assert.ok(p.l>u.toolsRight+2,view+': clear of Tools '+JSON.stringify({u,l:p.l}))
    assert.equal(await page.evaluate(()=>document.querySelectorAll('.pwRow.b > *:not(b):not(.pwHelp)').length),0,view+': no other added element in the menu bar')
    await ctx.close()}
}))

test('the black screen: hard cut in, covers everything, one line of plain text fades in, hard cut out at about 3.2 s; mouse and touch; silent',{timeout:8*60*1000},async()=>withSite(async(br,server)=>{
  for(const view of ['desktop','phone','phoneSmall']){
    const vp=VIEWS[view],touch=!!vp.hasTouch;const {ctx,page}=await open(br,server,vp);const p=await helpPoint(page);assert.ok(p&&p.top,view+': Help reachable')
    await page.evaluate(()=>{window.__t={};const mo=new MutationObserver(()=>{const v=document.querySelector('.pwVoid');if(v&&!window.__t.on)window.__t.on=performance.now();if(!v&&window.__t.on&&!window.__t.off)window.__t.off=performance.now()});mo.observe(document.body,{childList:true,subtree:true});window.__sound=[]})
    const before=await appState(page),t0=Date.now()
    if(touch)await page.touchscreen.tap(p.x,p.y);else await click(page,p)
    await sleep(60);let v=await voidInfo(page);assert.ok(v,view+': the black screen is up right after the click');assert.equal(v.count,1)
    assert.equal(v.bg,'rgb(0, 0, 0)',view+': #000000');assert.ok(v.box[0]<=0&&v.box[1]<=0&&v.box[2]>=v.vw&&v.box[3]>=v.vh,view+': covers the whole visible area '+JSON.stringify(v.box));assert.ok(v.hits.every(Boolean),view+': above everything (corners and centre)');assert.ok(!v.inWorld,view+': outside the wallpaper layer, so a Snapshot can never contain it')
    assert.equal(v.op,0,view+': no text at the start (silent black beat)');if(shots)await page.screenshot({path:path.join(shots,`help-${view}-1-black.png`)})
    // opacity follows the timeline measured inside the page (0-450 ms black only, 450-1200 ms linear fade, then still), whatever the screenshots cost
    const fit=(x,label)=>{const exp=Math.min(1,Math.max(0,(x.el-450)/750));assert.ok(Math.abs(x.op-exp)<.15,view+': '+label+' opacity '+x.op.toFixed(2)+' expected about '+exp.toFixed(2)+' at '+Math.round(x.el)+' ms')}
    fit(v,'start');await sleep(180);v=await voidInfo(page);fit(v,'early');if(v.el<420)assert.equal(v.op,0,view+': only black before 0.45 s')
    await sleep(350);v=await voidInfo(page);fit(v,'fading');await sleep(Math.max(0,1450-v.el));v=await voidInfo(page);assert.equal(v.op,1,view+': fully in by 1.45 s (at '+Math.round(v.el)+' ms)')
    assert.equal(v.text,'nothing means anything.');assert.equal(v.nowrap,'nowrap');assert.ok(v.th<=26,view+': one line');assert.ok(v.tw<v.vw*.9,view+': fits the screen')
    assert.equal(v.size,'20px');assert.equal(v.weight,'400');assert.match(v.family,/^system-ui/,'plain system sans-serif');assert.ok(!/pixel|fusion|press start|pixelify|B2K/i.test(v.family),view+': no pixel font');assert.equal(v.filter,'blur(0.8px)');assert.equal(v.shadow,'none');assert.match(v.color,/^rgb\((24[0-9]|25[0-5]), (24[0-9]|25[0-5]), (24[0-9]|25[0-5])\)$/,view+': near white')
    assert.ok(Math.abs(v.cx-v.vw/2)<2&&Math.abs(v.cy-v.vh/2)<2,view+': centred '+[v.cx,v.cy,v.vw/2,v.vh/2]);if(shots)await page.screenshot({path:path.join(shots,`help-${view}-2-text.png`)})
    // nothing moves while it is still: the same opacity 1 s later, then it is gone at about 3.2 s with no fade
    const wait=3200-(Date.now()-t0);await sleep(Math.max(0,wait-120));v=await voidInfo(page);assert.ok(v&&v.op===1,view+': still showing just before the end');await sleep(260)
    assert.equal(await voidInfo(page),null,view+': gone at about 3.2 s')
    const tm=await page.evaluate(()=>window.__t);const dur=tm.off-tm.on;assert.ok(dur>3150&&dur<3400,view+': total length '+Math.round(dur)+' ms')
    assert.deepEqual(await page.evaluate(()=>window.__sound),[],view+': no sound or vibration during the Help screen');assert.equal(await appState(page),before,view+': everything as before')
    await ctx.close()}
}))

test('repeat, fast clicks, Escape, keyboard and pointer blocked underneath, state restored, no leftover timer',{timeout:6*60*1000},async()=>withSite(async(br,server)=>{
  const {ctx,page}=await open(br,server,VIEWS.desktop);const p=await helpPoint(page);const s0=await store(page),st0=await appState(page)
  // fast clicks: one cover, one timer
  for(let i=0;i<6;i++)await page.evaluate(()=>window.dispatchEvent(new Event('pw-help-void')));await click(page,p).catch(()=>{});await sleep(100)
  assert.equal((await voidInfo(page)).count,1,'six quick triggers still make one black screen')
  // keyboard and pointer underneath do nothing
  for(const k of ['ArrowRight','ArrowDown','Enter','Space','5','Tab','m'])await page.keyboard.press(k);await page.mouse.click(300,300);await page.mouse.wheel({deltaY:600});await sleep(100)
  assert.ok(await voidInfo(page),'still up after keys / clicks / wheel');assert.equal(await appState(page),st0,'the page behind did not react')
  await page.keyboard.press('Escape');await sleep(60);assert.equal(await voidInfo(page),null,'Escape ends it at once (no fade)');assert.equal(await appState(page),st0);assert.equal(await store(page),s0,'localStorage / IndexedDB untouched')
  // the first timer must be gone: a second run started shortly after Escape lasts its own full length
  await click(page,p);await sleep(80);assert.ok(await voidInfo(page),'can be triggered again after Escape');await page.keyboard.press('Escape');await sleep(50)
  await click(page,p);const t1=Date.now();await sleep(1200);assert.ok(await voidInfo(page),'running');await sleep(3200-(Date.now()-t1)-200);assert.ok(await voidInfo(page),'the earlier run left no timer behind (still up 200 ms before its own end)');await sleep(450);assert.equal(await voidInfo(page),null)
  // after a normal end: triggerable again and again
  for(let i=0;i<2;i++){await click(page,p);await sleep(80);assert.ok(await voidInfo(page),'run '+i);await page.keyboard.press('Escape');await sleep(40)}
  assert.equal(await appState(page),st0);assert.equal(await store(page),s0);await ctx.close()
  // reduced motion: no fade, the line is simply there once the black beat is over
  {const c2=await br.createBrowserContext(),pg=await c2.newPage();await pg.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);await pg.setViewport(VIEWS.desktop)
   await pg.evaluateOnNewDocument(()=>{localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:'pink-webcore',mp3:'pink-webcore'}))});await pg.goto(server.url,{waitUntil:'load'});await sleep(800)
   const q=await helpPoint(pg);await pg.mouse.click(q.x,q.y);await sleep(200);let a=await voidInfo(pg);assert.equal(a.op,0,'reduced motion: black beat first');await sleep(450);a=await voidInfo(pg);assert.equal(a.op,1,'reduced motion: the text is simply there (no fade)');await pg.keyboard.press('Escape');await c2.close()}
}))

test('state after Help: closed / open phone, MP3 photo and folder, New Mail! (closed, mail, eye) exactly as before; the page is not reloaded and no history entry is added',{timeout:6*60*1000},async()=>withSite(async(br,server)=>{
  for(const mailClicks of [0,1]){
    const {ctx,page}=await open(br,server,VIEWS.desktop);await page.evaluate(()=>{window.__marker=Math.random()});const marker=await page.evaluate(()=>window.__marker)
    for(let i=0;i<mailClicks;i++){await page.click('.pwMailItem');await sleep(200)}
    const a=await appState(page);const eyes0=await page.evaluate(()=>document.querySelectorAll('.pwEye').length);const p=await helpPoint(page);await click(page,p);await sleep(3500)
    assert.equal(await voidInfo(page),null);assert.equal(await appState(page),a,'mail clicks '+mailClicks+': same state');assert.equal(await page.evaluate(()=>window.__marker),marker,'not reloaded');assert.equal(await page.evaluate(()=>document.querySelectorAll('.pwEye').length),eyes0,'eye animation state unchanged')
    await ctx.close()}
  // closed phone too, and the MP3 (open a folder first)
  {const {ctx,page}=await open(br,server,VIEWS.desktop,'pink-webcore',{unlock:false});const a=await appState(page),p=await helpPoint(page);await click(page,p);await sleep(3500);assert.equal(await appState(page),a,'closed phone unchanged');await ctx.close()}
  {const {ctx,page}=await open(br,server,VIEWS.desktop);await page.evaluate(()=>{[...document.querySelectorAll('.handset .dialkeys button')].find(b=>b.textContent.trim().startsWith('5'))?.click()});await sleep(900)
   const a=await appState(page),p=await helpPoint(page);await click(page,p);await sleep(3500);assert.equal(await appState(page),a,'after a device switch the same state');await ctx.close()}
}))

test('isolation: the phone ? is the real User Guide, Help is separate; the egg is nowhere in the guide, Credits or any dialog; Snapshot never carries it',{timeout:6*60*1000},async()=>withSite(async(br,server)=>{
  const {ctx,page}=await open(br,server,VIEWS.desktop);await page.evaluate(()=>{[...document.querySelectorAll('.handset .dialkeys button')].find(b=>b.getAttribute('aria-label')==='User Guide').click()});await page.waitForSelector('dialog.guideDialog[open]')
  const g=await page.evaluate(()=>document.querySelector('.guideDialog').innerText);assert.ok(!/nothing means anything/i.test(g)&&!g.includes('Help'),'the guide does not mention it');assert.equal(await page.evaluate(()=>!!document.querySelector('.pwVoid')),false,'? does not trigger Help')
  await page.evaluate(()=>document.querySelector('.guideDialog .creditsActions button').click());await sleep(300)
  const p=await helpPoint(page);await click(page,p);await sleep(300);assert.equal(await page.evaluate(()=>!!document.querySelector('dialog[open]')),false,'Help opens no guide');await page.keyboard.press('Escape');await sleep(100)
  await page.evaluate(()=>document.querySelector('.akiSignature').click());await page.waitForSelector('.creditsDialog[open]');const c=await page.evaluate(()=>document.querySelector('.creditsDialog').innerText);assert.ok(!/nothing means anything/i.test(c),'Credits do not mention it');await page.keyboard.press('Escape');await sleep(200)
  // the visible page text (everything the user can read without triggering it) never contains the line
  assert.equal(await page.evaluate(()=>/nothing means anything/i.test(document.body.innerText)),false,'not in the page text')
  // Snapshot: record every clone of the wallpaper layer taken during an export; none contains the Help area, and the cover is never part of it
  await page.evaluate(()=>{window.__clones=[];const c=Node.prototype.cloneNode;Node.prototype.cloneNode=function(d){const r=c.call(this,d);if(this.classList?.contains('world'))window.__clones.push({help:!!r.querySelector('.pwHelp'),void:!!r.querySelector('.pwVoid')});return r}})
  await page.evaluate(()=>document.querySelector('.snapshotTrigger').click());await page.waitForSelector('.snapshotDialog[open]');await sleep(300)
  await page.evaluate(()=>[...document.querySelectorAll('.snapshotDialog button')].find(b=>b.textContent.includes('Save Snapshot')).click());await sleep(3500)
  const cl=await page.evaluate(()=>window.__clones);assert.ok(cl.length>=1,'the export did clone the wallpaper');assert.ok(cl.every(x=>!x.help&&!x.void),'no Help area or cover in the export: '+JSON.stringify(cl))
  await ctx.close()
}))

test('regression: New Mail! still opens (mail -> eye -> mail -> closed) and Help is independent of its eye animation; other wallpapers have no Help',{timeout:4*60*1000},async()=>withSite(async(br,server)=>{
  const {ctx,page}=await open(br,server,VIEWS.desktop);const kind=()=>page.evaluate(()=>{const e=document.querySelector('.pwMailItem');return e?e.className.replace('pwMailItem','').trim():null})
  assert.equal(await kind(),'mail');await page.click('.pwMailItem');await sleep(200);assert.equal(await kind(),'eye');assert.ok(await page.evaluate(()=>document.querySelectorAll('.pwEye').length)>0,'eyes show')
  const p=await helpPoint(page);await click(page,p);await sleep(200);const v=await voidInfo(page);assert.ok(v&&v.text==='nothing means anything.'&&!await page.evaluate(()=>!!document.querySelector('.pwVoid .pwEye')),'Help screen has no eye');await page.keyboard.press('Escape');await sleep(100)
  assert.equal(await kind(),'eye','the eye state is exactly as it was');await page.click('.pwMailItem');await sleep(200);assert.equal(await kind(),'mail');await ctx.close()
}))
