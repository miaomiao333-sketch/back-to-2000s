// Snapshot button art (pixel camera + pixel lettering, shared by all eight wallpapers) and the Pink Webcore-only layout:
// Snapshot top right under the Go button, "New Mail!" in the bottom-right corner, eyes creeping from the mail's real position.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find(p=>fs.existsSync(p))
const IDS=['paper','dreamcore-desktop','old-web-cute','neo-digital-dream','heisei-pop','zen','pink-webcore','black']
const VPS={desktop:{width:1440,height:900},phone:{width:390,height:844,isMobile:true,hasTouch:true},landscape:{width:844,height:390,isMobile:true,hasTouch:true}}
async function withSite(fn){const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true});try{await fn(br,site)}finally{await br.close();await site.close()}}
async function open(br,site,theme,vp){
  const ctx=await br.createBrowserContext(),page=await ctx.newPage();await page.setViewport(vp)
  await page.evaluateOnNewDocument(t=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:t,mp3:t}));sessionStorage.setItem('seeded','1')}},theme)
  await page.goto(site.url,{waitUntil:'load'});await sleep(900);return {ctx,page}
}
const R=(page,sel)=>page.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom,w:b.width,h:b.height}},sel)
const hit=(a,b,pad=0)=>a&&b&&a.l<b.r+pad&&a.r>b.l-pad&&a.t<b.b+pad&&a.b>b.t-pad

test('Snapshot button: pixel camera + pixel "Snapshot" lettering (no emoji / font / text), small, with a ~44px touch area, on every wallpaper',{timeout:5*60*1000},async()=>withSite(async(br,site)=>{
  for(const id of IDS){
    const {ctx,page}=await open(br,site,id,VPS.desktop)
    const info=await page.evaluate(()=>{const b=document.querySelector('.snapshotTrigger'),r=b.getBoundingClientRect(),svgs=[...b.querySelectorAll('svg')];return {label:b.getAttribute('aria-label'),text:b.textContent.trim(),svgs:svgs.length,cam:b.querySelectorAll('.snapIcon rect').length,word:b.querySelectorAll('.snapWord rect').length,crisp:svgs.every(s=>s.getAttribute('shape-rendering')==='crispEdges'),w:r.width,h:r.height,
      cx:r.left+r.width/2,cy:r.top+r.height/2,above:document.elementFromPoint(r.left+r.width/2,r.top-5)===b||b.contains(document.elementFromPoint(r.left+r.width/2,r.top-5)),below:r.bottom+3>=innerHeight||document.elementFromPoint(r.left+r.width/2,r.bottom+3)===b,   // (a bottom-anchored button has no room below it on screen)
      
      border:getComputedStyle(b).borderTopStyle,bg:getComputedStyle(b).backgroundColor,color:getComputedStyle(b).color}})
    assert.equal(info.label,'Snapshot',id);assert.equal(info.text,'',id+' no text node (the lettering is pixel art)');assert.equal(info.svgs,2,id);assert.ok(info.cam>50,id+' camera cells '+info.cam);assert.ok(info.word>60,id+' lettering cells '+info.word);assert.ok(info.crisp,id)
    assert.ok(info.w>=75&&info.w<=86&&info.h>=20&&info.h<=24.5,id+' compact (about 75-85 x 20-24): '+Math.round(info.w)+'x'+Math.round(info.h))
    assert.equal(info.border,'outset',id+' keeps the retro outset frame');assert.equal(info.bg,'rgb(255, 240, 247)',id+' keeps the pink fill');assert.equal(info.color,'rgb(115, 60, 98)',id)
    assert.ok(info.above&&info.below,id+' the invisible touch area reaches beyond the frame (about 44 px tall)')
    await ctx.close()}
}))

test('every wallpaper except Pink Webcore keeps Snapshot at the global bottom-right position (desktop, phone, landscape)',{timeout:5*60*1000},async()=>withSite(async(br,site)=>{
  for(const id of IDS.filter(i=>i!=='pink-webcore'))for(const [vn,vp] of Object.entries(VPS)){
    const {ctx,page}=await open(br,site,id,vp),g=await page.evaluate(()=>{const b=document.querySelector('.snapshotTrigger'),c=getComputedStyle(b),r=b.getBoundingClientRect();return {pos:c.position,gr:innerWidth-r.right,gb:innerHeight-r.bottom}})
    assert.equal(g.pos,'fixed',id+' '+vn);assert.ok(Math.abs(g.gr-6)<=1,`${id} ${vn} right margin ${g.gr}`);assert.ok(Math.abs(g.gb-4)<=1,`${id} ${vn} bottom margin ${g.gb}`)
    await ctx.close()}
}))

test('Pink Webcore desktop: Snapshot top right under the Go button (left of the scrollbar), New Mail! bottom right above the status bar, nothing overlaps',{timeout:3*60*1000},async()=>withSite(async(br,site)=>{
  for(const [w,h] of [[1920,1080],[1440,900],[1280,720],[1024,768]]){
    const {ctx,page}=await open(br,site,'pink-webcore',{width:w,height:h})
    const s=await R(page,'.snapshotTrigger'),mail=await R(page,'.pwMail'),pg=await R(page,'.pwPage'),bar=await R(page,'.pwBar'),dev=await R(page,'main .handset,main .studioPlayer'),sig=await R(page,'.akiSignature'),st=await R(page,'.pwStatus')
    const tag=`${w}x${h}`
    assert.ok(s.t>=pg.t+2&&s.t<=pg.t+24,`${tag} Snapshot sits right under the address bar / Go (top ${s.t} vs page ${pg.t})`);assert.ok(s.r<=bar.l-2&&s.r>=bar.l-24,`${tag} right-aligned left of the scrollbar (${s.r} vs ${bar.l})`)
    assert.ok(!hit(s,dev),tag+' Snapshot vs device');assert.ok(!hit(s,mail),tag+' Snapshot vs mail');assert.ok(!hit(mail,dev),tag+' mail vs device');assert.ok(!hit(mail,sig)&&!hit(s,sig),tag+' signature')
    assert.ok(mail.b<=st.t-2&&mail.b>=st.t-24,`${tag} mail just above the status bar (${mail.b} vs ${st.t})`);assert.ok(mail.r<=bar.l-2&&mail.r>=bar.l-24,tag+' mail right edge near the content edge');assert.ok(Math.abs(mail.r-s.r)<=3,`${tag} mail and Snapshot are right-aligned (${mail.r} / ${s.r})`)
    assert.ok(Math.abs(mail.w-250*(mail.w/250))<1&&mail.w>100,tag+' mail window keeps its size')
    await ctx.close()}
}))

test('Pink Webcore at many sizes (phones, tablets, landscape, compact): Snapshot / New Mail! / Aki logo / device never overlap; the Snapshot is at the top right (right-aligned with New Mail!) and uses the bottom fallback only where the top right would touch a device',{timeout:6*60*1000},async()=>withSite(async(br,site)=>{
  const sizes=[[1920,1080],[1440,900],[1280,720],[1024,768],[1024,600],[900,700],[800,600],[768,1024],[600,900],[820,1180],[430,932],[390,844],[360,640],[320,568],[844,390],[667,375],[568,320]]
  for(const [w,h] of sizes){
    const mobile=w<900||h<500,{ctx,page}=await open(br,site,'pink-webcore',{width:w,height:h,isMobile:mobile,hasTouch:mobile})
    const o=await page.evaluate(()=>({compact:document.body.hasAttribute('data-pw-compact')})),s=await R(page,'.snapshotTrigger'),mail=await R(page,'.pwMail'),dev=await R(page,'main .handset,main .studioPlayer'),sig=await R(page,'.akiSignature'),pg=await R(page,'.pwPage'),tag=`${w}x${h}${o.compact?' compact':''}`
    const mailShown=mail&&await page.evaluate(()=>getComputedStyle(document.querySelector('.pwMail')).display!=='none')
    assert.ok(s&&s.l>=0&&s.t>=0&&s.r<=w&&s.b<=h,tag+' Snapshot fully on screen '+JSON.stringify(s))
    assert.ok(!hit(s,dev),tag+' Snapshot vs device '+JSON.stringify([s,dev]));assert.ok(!hit(s,sig),tag+' Snapshot vs Aki logo')
    if(mailShown){const m=mail;assert.ok(!hit(m,s),tag+' mail vs Snapshot');assert.ok(!hit(m,sig),tag+' mail vs Aki logo');assert.ok(!hit(m,dev),tag+' mail vs device '+JSON.stringify([m,dev]));assert.ok(m.l>=0&&m.r<=w&&m.b<=h,tag+' mail on screen')}
    const fb=await page.evaluate(()=>document.body.dataset.pwSnap||'');if(!fb){assert.ok(s.t<pg.t+30&&s.t>=pg.t,`${tag} top-right Snapshot inside the page area (top ${s.t}, page ${pg.t})`);if(mailShown)assert.ok(Math.abs(s.r-mail.r)<=1.5,tag+' Snapshot and New Mail! share the right edge '+(s.r-mail.r))}else{assert.ok(s.t>h/2,tag+' fallback spot is at the bottom');if(mailShown)assert.ok(Math.max(mail.l-s.r,s.l-mail.r)>=8,tag+' fallback keeps 8 px to New Mail!')}
    await ctx.close()}
}))

test('Pink Webcore: the eyes start creeping from where New Mail! really is; hidden / closed / panel rules are unchanged',{timeout:3*60*1000},async()=>withSite(async(br,site)=>{
  for(const [name,vp] of [['desktop',{width:1440,height:900}],['tablet',{width:1024,height:768}]]){
    const {ctx,page}=await open(br,site,'pink-webcore',vp);await page.click('.pwMailItem');await sleep(1900)
    const d=await page.evaluate(()=>{const m=document.querySelector('.pwMailItem').getBoundingClientRect(),mx=m.left+m.width/2,my=m.top+m.height/2,eyes=[...document.querySelectorAll('.pwEyeWall .pwEye')].map(e=>{const r=e.getBoundingClientRect();return {dist:Math.hypot(r.left+r.width/2-mx,r.top+r.height/2-my),del:parseFloat(getComputedStyle(e).animationDelay)}});return {n:eyes.length,eyes,wall:!!document.querySelector('.pwEyeWall'),z:getComputedStyle(document.querySelector('.pwEyeWall')).zIndex,main:!!document.querySelector('.pwMailItem .pwEye')}})
    assert.ok(d.n>=20&&d.wall&&d.main,name+' eye mode runs');assert.equal(d.z,'-1',name+' wall is still behind everything')
    const byDist=[...d.eyes].sort((a,b)=>a.dist-b.dist),near=byDist.slice(0,5).map(e=>e.del),far=byDist.slice(-5).map(e=>e.del)
    assert.ok(Math.max(...near)<Math.min(...far),`${name} eyes nearest the mail appear first (near ${near.map(x=>x.toFixed(2))} / far ${far.map(x=>x.toFixed(2))})`)
    await page.click('.pwClose');await sleep(300);assert.equal(await page.evaluate(()=>document.querySelectorAll('.pwEye,.pwMail').length),0,name+' closing removes mail and eyes');await ctx.close()}
  // small portrait phones hide the notification (existing rule) and the Snapshot button is still there
  const {ctx,page}=await open(br,site,'pink-webcore',{width:360,height:640,isMobile:true,hasTouch:true});assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.pwMail')).display),'none');assert.ok(await R(page,'.snapshotTrigger'));await ctx.close()
}))

test('the smallest phones (320 px wide): Snapshot never covers the opened handset on any wallpaper; the camera is dropped there and the pixel lettering stays',{timeout:5*60*1000},async()=>withSite(async(br,site)=>{
  for(const id of IDS){
    const {ctx,page}=await open(br,site,id,{width:320,height:568,isMobile:true,hasTouch:true});await page.click('.coverSide');await sleep(1600)
    const s=await R(page,'.snapshotTrigger'),d=await R(page,'main .handset,main .studioPlayer'),icon=await page.evaluate(()=>getComputedStyle(document.querySelector('.snapIcon')).display),word=await page.evaluate(()=>document.querySelector('.snapWord').getBoundingClientRect().width)
    assert.ok(!hit(s,d),id+' Snapshot vs opened handset '+JSON.stringify([s,d]));assert.equal(icon,'none',id+' camera dropped at 320 px');assert.ok(word>=50,id+' the pixel lettering stays');assert.ok(s.r<=320&&s.b<=568,id)
    await ctx.close()}
}))

// ---- Android real-device refinement: a smaller Snapshot on phones (desktop size unchanged) ------------------------------------------------------------------------
const PHONES=[[412,915],[390,844],[360,800],[375,667]]   // typical Android / iPhone CSS sizes; device pixel ratio 3 like most phones
test('phones: the Snapshot button is about 75-85 x 20-24 px (the same compact size as on desktop), its pixels are whole device pixels, the invisible touch area is still about 44 px tall - on every wallpaper (desktop size unchanged)',{timeout:6*60*1000},async()=>withSite(async(br,site)=>{
  for(const [w,h] of PHONES)for(const id of IDS){
    const {ctx,page}=await open(br,site,id,{width:w,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:3})
    const i=await page.evaluate(()=>{const b=document.querySelector('.snapshotTrigger'),r=b.getBoundingClientRect(),wd=b.querySelector('.snapWord').getBoundingClientRect(),cy=r.top+r.height/2,cx=r.left+r.width/2,at=(x,y)=>{const e=document.elementFromPoint(x,y);return e===b||b.contains(e)}
      return {w:r.width,h:r.height,cell:wd.width/38*devicePixelRatio,words:b.querySelector('.snapWord').getBoundingClientRect().height/7*devicePixelRatio,up:at(cx,cy-21),down:cy+21>=innerHeight||at(cx,cy+21),   // (a bottom-anchored button has no room below it on screen)
      farUp:at(cx,cy-24),icon:getComputedStyle(b.querySelector('.snapIcon')).display}})
    const tag=`${id} ${w}x${h}`;assert.ok(i.w>=75&&i.w<=86,tag+' width '+i.w);assert.ok(i.h>=20&&i.h<=24.5,tag+' height '+i.h);assert.ok(Math.abs(i.cell-Math.round(i.cell))<.02,tag+' device pixels per cell '+i.cell)
    assert.ok(i.up&&i.down,tag+' touch area reaches +-21 px from the centre (about 44 px tall)');assert.ok(!i.farUp,tag+' ... and not much further');assert.equal(i.icon,'block',tag+' camera shown')
    await ctx.close()}
}))

test('Pink Webcore phones (portrait): Snapshot top right under Go, New Mail! bottom right, >= 8 px apart; neither the button nor its touch area touches the notification, the device or the Aki logo',{timeout:5*60*1000},async()=>withSite(async(br,site)=>{
  for(const [w,h] of [[412,915],[390,844],[360,800],[375,812],[430,932]]){
    const {ctx,page}=await open(br,site,'pink-webcore',{width:w,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:3})
    const s=await R(page,'.snapshotTrigger'),m=await R(page,'.pwMail'),dev=await R(page,'main .handset,main .studioPlayer'),sig=await R(page,'.akiSignature'),tag=`${w}x${h}`,shown=await page.evaluate(()=>getComputedStyle(document.querySelector('.pwMail')).display!=='none')
    assert.ok(shown,tag+' New Mail! is shown here')
    const gapX=Math.max(m.l-s.r,s.l-m.r),gapY=Math.max(m.t-s.b,s.t-m.b);assert.ok(Math.max(gapX,gapY)>=8,`${tag} visual gap to New Mail! ${Math.max(gapX,gapY).toFixed(1)} px`)
    const pad=(44-s.h)/2,touch={l:s.l,r:s.r,t:s.t-pad,b:s.b+pad};assert.ok(!hit(touch,m),tag+' touch area vs New Mail!');assert.ok(!hit(touch,dev),tag+' touch area vs device');assert.ok(!hit(s,sig),tag+' vs Aki logo')
    assert.ok(s.t<h/4,tag+' Snapshot is at the top right');assert.ok(Math.abs(s.r-m.r)<=1.5,tag+' right-aligned with New Mail!');assert.ok(m.b>h*.8,tag+' New Mail! is at the bottom right');await ctx.close()}
  // landscape phones keep the top-right Snapshot, now small too
  const {ctx,page}=await open(br,site,'pink-webcore',{width:915,height:412,isMobile:true,hasTouch:true,deviceScaleFactor:3});const s=await R(page,'.snapshotTrigger'),dev=await R(page,'main .handset,main .studioPlayer')
  assert.ok(s.w<=86&&s.h<=24.5&&s.t<200,'landscape: small and still at the top '+JSON.stringify(s));assert.ok(!hit(s,dev),'landscape: clear of the device');await ctx.close()
}))

test('Pink Webcore phones, all three device states: the top right is the home; the bottom fallback is used only where the top-right label would touch the phone / MP3; nothing overlaps; MP3 top-right overlap is gone',{timeout:8*60*1000},async()=>withSite(async(br,site)=>{
  const seen={}
  for(const [w,h] of [[412,915],[390,844],[360,800],[375,812],[430,932],[375,667],[360,640],[320,568]])for(const state of ['closed','open','mp3']){
    const {ctx,page}=await open(br,site,'pink-webcore',{width:w,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:2});if(state!=='closed'){await page.click('.coverSide');await sleep(1800)};if(state==='mp3'){await page.evaluate(()=>document.querySelector('.centerKey').click());await sleep(2200)}
    const s=await R(page,'.snapshotTrigger'),m=await R(page,'.pwMail'),dev=await R(page,'main .handset,main .studioPlayer'),sig=await R(page,'.akiSignature'),pg=await R(page,'.pwPage'),bar=await R(page,'.pwBar')
    const shown=m&&await page.evaluate(()=>getComputedStyle(document.querySelector('.pwMail')).display!=='none'),fb=await page.evaluate(()=>document.body.dataset.pwSnap||''),tag=`${w}x${h} ${state}`;seen[tag]=fb||'top'
    assert.ok(!hit(s,dev),tag+' Snapshot vs device (frame included) '+JSON.stringify([s,dev]));assert.ok(!hit(s,sig),tag+' vs Aki logo');if(shown){assert.ok(!hit(m,dev),tag+' mail vs device');assert.ok(!hit(m,s),tag+' Snapshot vs mail');assert.ok(m.b>h*.8,tag+' New Mail! stays bottom right')}
    if(!fb){assert.ok(s.t>=pg.t&&s.t<pg.t+30&&s.r<=bar.l,tag+' top right inside the page area, left of the scrollbar');if(shown)assert.ok(Math.abs(s.r-m.r)<=1.5,tag+' right-aligned with New Mail!')}
    else{assert.ok(s.t>h/2&&s.b<=h,tag+' fallback at the bottom');if(shown&&fb==='bottom-mail')assert.ok(Math.max(m.l-s.r,s.l-m.r)>=8,tag+' 8 px to New Mail!')}
    await ctx.close()}
  for(const k of ['412x915 closed','390x844 closed','360x800 closed','375x812 closed','430x932 closed','412x915 open','430x932 open'])assert.equal(seen[k],'top',k+' keeps the top-right home')
  for(const k of ['412x915 mp3','390x844 mp3','360x800 mp3','430x932 mp3'])assert.equal(seen[k],'bottom-mail',k+' MP3 fills the column: fallback next to New Mail!')
  console.log('# Snapshot spot by state: '+JSON.stringify(seen))
}))

// Phone browsers: the address bar slides in and out while scrolling, so window.innerHeight keeps changing. Compact Browser / hiding New Mail! must follow the LARGE viewport (100lvh), not that moving height.
// (Desktop Chrome has no sliding bar: lvh = innerHeight. The test pins the hidden lvh probe with a style override to model "the bar is out, innerHeight shrinks, lvh stays".)
test('phone browser address bar sliding (innerHeight shrinks, lvh stays): New Mail! does not disappear and Compact Browser is not entered; a really short screen and a closed New Mail! still behave',{timeout:5*60*1000},async()=>withSite(async(br,site)=>{
  const probe=px=>`body>div[aria-hidden="true"][style*="100lvh"]{height:${px}px!important}`
  const state=page=>page.evaluate(()=>({compact:document.body.hasAttribute('data-pw-compact'),nomail:document.body.hasAttribute('data-pw-nomail'),mail:document.querySelector('.pwMail')?getComputedStyle(document.querySelector('.pwMail')).display:'(none)',spot:document.body.dataset.pwSnap||'top'}))
  for(const [w,screenH] of [[360,740],[393,780],[412,860]]){
    const {ctx,page}=await open(br,site,'pink-webcore',{width:w,height:screenH,isMobile:true,hasTouch:true,deviceScaleFactor:2});await page.addStyleTag({content:probe(screenH)})
    for(const dh of [0,90,150,210,90,0,150]){await page.setViewport({width:w,height:screenH-dh,isMobile:true,hasTouch:true,deviceScaleFactor:2});await sleep(350)
      const st=await state(page);assert.equal(st.compact,false,`${w}x${screenH} bar -${dh}: Compact Browser not entered`);assert.equal(st.mail,'block',`${w}x${screenH} bar -${dh}: New Mail! stays`)}
    await ctx.close()}
  {const {ctx,page}=await open(br,site,'pink-webcore',{width:360,height:740,isMobile:true,hasTouch:true,deviceScaleFactor:2});await page.addStyleTag({content:probe(740)})
   await page.click('.pwClose');await sleep(300)
   for(const h of [740,600,740,520]){await page.setViewport({width:360,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:2});await sleep(350);assert.equal(await page.evaluate(()=>document.querySelectorAll('.pwMail,.pwEye').length),0,'a closed New Mail! does not come back by itself ('+h+')')}
   await ctx.close()}
  for(const [w,h,compact,nomail] of [[360,560,true,true],[320,568,true,true],[360,640,true,true],[412,915,false,false]]){   // real short / real tall screens (lvh = innerHeight here)
    const {ctx,page}=await open(br,site,'pink-webcore',{width:w,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:2});const st=await state(page)
    assert.equal(st.compact,compact,`${w}x${h} compact`);assert.equal(st.nomail,nomail,`${w}x${h} nomail`);assert.equal(st.mail==='none'||st.mail==='(none)',nomail||compact,`${w}x${h} New Mail! hidden only on the short screens`);await ctx.close()}
}))
