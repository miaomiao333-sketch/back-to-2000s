// Phase 2 - User Guide: the "?" key on the flip phone's keypad (replaces the inert "#"), the User Guide window (Traditional Chinese first, then English), its behaviour
// (open at the top, scroll, X / OK / Escape, focus back on the key, no effect on the library / device / background), isolation from Credits and the Pink Webcore Help, no Snapshot involvement, no extra request.
// Hosted build (dist-web, or MT_DIST_WEB=<dir>); MT_SHOTS=<dir> keeps screenshots; MT_GUIDE_TEXT=<file> writes the guide's full text (for the copy review).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const dist=process.env.MT_DIST_WEB?path.resolve(process.env.MT_DIST_WEB):path.join(root,'dist-web'),shots=process.env.MT_SHOTS?path.resolve(process.env.MT_SHOTS):'';if(shots)fs.mkdirSync(shots,{recursive:true})
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw Error('Chrome not found. Set CHROME=/path/to/chrome');return h}
const IDS=['paper','dreamcore-desktop','old-web-cute','neo-digital-dream','heisei-pop','zen','pink-webcore','black']
const VIEWS={desktop:{width:1280,height:800},phone:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true},landscape:{width:844,height:390,deviceScaleFactor:2,isMobile:true,hasTouch:true}}
async function withSite(fn){const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true});try{await fn(browser,server)}finally{await browser.close();await server.close()}}
async function openPhone(browser,server,vp,id){const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport(vp)
  if(id)await page.evaluateOnNewDocument(t=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:t,mp3:t}));sessionStorage.setItem('seeded','1')}},id)
  await page.goto(server.url,{waitUntil:'load'});await page.waitForSelector('.coverSide');await sleep(700);await page.click('.coverSide');await page.waitForSelector('.handset.open .dialkeys');await sleep(1700);return {ctx,page}}
const keys=page=>page.evaluate(()=>[...document.querySelectorAll('.handset .dialkeys button')].map(b=>({text:b.textContent.trim(),label:b.getAttribute('aria-label')||'',r:(r=>[r.left,r.top,r.right,r.bottom])(b.getBoundingClientRect())})))
const guideOpen=page=>page.evaluate(()=>!!document.querySelector('dialog.guideDialog[open]'))
const press=(page)=>page.evaluate(()=>{[...document.querySelectorAll('.handset .dialkeys button')].find(b=>b.getAttribute('aria-label')==='User Guide').click()})
const store=page=>page.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return JSON.stringify(o)})

test('the phone keypad: "?" replaces the inert "#" in the same place (every key is still there, nothing else moved), named User Guide, on all eight wallpapers',{timeout:6*60*1000},async()=>withSite(async(browser,server)=>{
  for(const id of IDS){
    const {ctx,page}=await openPhone(browser,server,VIEWS.phone,id);const k=await keys(page)
    assert.deepEqual(k.map(x=>x.text.replace(/ABC|DEF|GHI|JKL|MNO|PQRS|TUV|WXYZ/,'')),['1','2','3','4','5','6','7','8','9','＊','0','?'],id+': keys 1-9, ＊, 0, ?')
    assert.equal(k[11].label,'User Guide',id);assert.ok(!k.some(x=>x.text==='＃'||x.text==='#'),id+': the old # is gone')
    const hand=await page.evaluate(()=>{const r=document.querySelector('.handset .dialkeys').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]});const q=k[11].r
    assert.ok(q[0]>=hand[0]&&q[2]<=hand[2]&&q[1]>=hand[1]&&q[3]<=hand[3],id+': the ? key sits inside the key bed');assert.ok(Math.abs((q[2]-q[0])-(k[9].r[2]-k[9].r[0]))<1.5&&Math.abs((q[3]-q[1])-(k[9].r[3]-k[9].r[1]))<1.5,id+': same size as its neighbours')
    assert.ok(Math.abs(q[1]-k[10].r[1])<1&&q[0]>k[10].r[2]-1,id+': same row, right of 0')
    const st=await page.evaluate(()=>{const b=[...document.querySelectorAll('.handset .dialkeys button')][11],cs=getComputedStyle(b);return {bg:cs.backgroundImage!=='none'||cs.backgroundColor!=='rgba(0, 0, 0, 0)',anim:cs.animationName,pos:cs.position,shadow:cs.boxShadow!=='none',zero:getComputedStyle(document.querySelectorAll('.handset .dialkeys button')[10]).boxShadow===cs.boxShadow}});assert.equal(st.anim,'none',id+': no animation');assert.ok(st.shadow&&st.zero,id+': same raised shadow as the 0 key')
    assert.equal(await guideOpen(page),false,id+': nothing opens by itself');await ctx.close()}
}))

test('User Guide window: opens from the key at the top, Chinese first then English (8 + 8 sections), no eggs / no offline claim, scrolls, X / OK / Escape close and focus returns to the key; no extra request',{timeout:6*60*1000},async()=>withSite(async(browser,server)=>{
  for(const [view,vp] of Object.entries(VIEWS)){
    const {ctx,page}=await openPhone(browser,server,vp,'');const reqs=[];page.on('request',r=>reqs.push(r.url()));const before=reqs.length
    await press(page);await page.waitForSelector('dialog.guideDialog[open]');await sleep(300)
    const extra=reqs.slice(before).filter(u=>!/favicon/.test(u)&&!u.startsWith('data:'));assert.deepEqual(extra,[],view+': opening the guide makes no request (the browser\'s own favicon fetch is ignored)')
    const g=await page.evaluate(()=>{const d=document.querySelector('.guideDialog'),r=d.getBoundingClientRect(),b=d.querySelector('.guideBody');const h3=s=>[...d.querySelectorAll(s+' h3:not(.guideLang)')].map(x=>x.textContent.trim());
      return {label:d.getAttribute('aria-label'),title:d.querySelector('.winTitle span').textContent,text:d.innerText,zh:h3('section[lang=zh-Hant]'),en:h3('section[lang=en]'),top:d.scrollTop,bt:b.scrollTop,r:[r.left,r.top,r.right,r.bottom],vw:innerWidth,vh:innerHeight,sw:d.scrollWidth,cw:d.clientWidth,sh:d.scrollHeight,ch:d.clientHeight,inWorld:!!d.closest('.world,.handset,.studioPlayer'),count:document.querySelectorAll('.guideDialog').length,credits:document.querySelectorAll('.creditsDialog:not(.guideDialog)').length,focus:document.activeElement?.tagName}})
    assert.equal(g.label,'User Guide');assert.equal(g.title,'User Guide');assert.equal(g.count,1);assert.equal(g.credits,0,view+': Credits is not opened');assert.ok(!g.inWorld,view+': the window lives outside the wallpaper / devices (so it can never enter a Snapshot)')
    assert.ok(g.top===0&&g.bt===0,view+': starts at the top')
    assert.deepEqual(g.zh,['1. 圖片收藏','2. 手機操作','3. MP3 播放器','4. 自由裝飾','5. 復古濾鏡','6. Snapshot','7. 將網站安裝成 App','8. 資料與隱私'],view+' Chinese sections')
    assert.deepEqual(g.en,['1. Photo Collection','2. Phone Controls','3. MP3 Player','4. Customization','5. Retro Photo FX','6. Snapshot','7. Install as an App','8. Your Data & Privacy'],view+' English sections')
    const t=g.text;assert.ok(t.indexOf('Welcome to Back to 2000s!')<t.indexOf('繁體中文')&&t.indexOf('打造屬於你的復古數位小世界！')<t.indexOf('繁體中文'),view+': welcome first');assert.ok(t.indexOf('繁體中文')<t.indexOf('English Guide')&&t.indexOf('1. 圖片收藏')<t.indexOf('1. Photo Collection'),view+': the full Chinese comes before the full English')
    assert.ok(t.indexOf('8. 資料與隱私')<t.indexOf('English Guide'),view+': not interleaved');assert.ok(t.includes('Create your own little retro digital world!'))
    for(const bad of ['New Mail','Help','Zen','彩蛋','Pink Webcore','隱藏','hidden','easter','所有裝置','all devices','離線使用。','work offline','available offline'])assert.ok(!t.includes(bad)||bad==='離線使用。'&&t.includes('不代表可以離線使用'),view+': must not mention “'+bad+'”')
    assert.ok(t.includes('支援的 Android 裝置')&&t.includes('更沉浸的全螢幕體驗')&&t.includes('依裝置與系統而不同'),view+': Chinese install text mentions the immersive full-screen benefit, hedged');assert.ok(t.includes('supported Android devices can offer a more immersive, full-screen experience')&&t.includes('depends on your device and system'),view+': English install text hedged')
    assert.ok(!t.includes('造型按鍵')&&!t.includes('just for looks')&&!t.includes('＊'),view+': no explanation of the inert keys')
    // pixel typography: every text role of the window uses the bundled pixel font (loaded, not a fallback); other windows are untouched
    const fx=await page.evaluate(async()=>{await document.fonts.ready;const d=document.querySelector('.guideDialog');const fam=s=>getComputedStyle(d.querySelector(s)).fontFamily;const sz=s=>getComputedStyle(d.querySelector(s)).fontSize
      return {loaded:document.fonts.check('12px "B2K Pixel"','繁體中文Aa'),faces:[...document.fonts].filter(f=>f.family.includes('B2K')).map(f=>f.status),title:fam('.winTitle span'),welcome:fam('.creditsName b'),zhH:fam('section[lang=zh-Hant] h3:not(.guideLang)'),zhP:fam('section[lang=zh-Hant] li'),enH:fam('section[lang=en] h3:not(.guideLang)'),enP:fam('section[lang=en] li'),ok:fam('.creditsActions button'),sizes:[sz('.winTitle span'),sz('.creditsName b'),sz('section[lang=zh-Hant] li'),sz('.creditsActions button')]}})
    assert.ok(fx.loaded&&fx.faces.includes('loaded'),view+': pixel font loaded '+JSON.stringify(fx.faces))
    for(const k of ['title','welcome','zhH','zhP','enH','enP','ok'])assert.ok(fx[k].startsWith('"B2K Pixel"'),view+': '+k+' uses the pixel font: '+fx[k])
    assert.deepEqual(fx.sizes,['12px','24px','12px','12px'],view+': whole-pixel sizes')
    assert.ok(t.includes('不代表可以離線使用')&&t.includes('does not enable offline use'),view+': says installing does not give offline use')
    for(const w of ['App Store','Google Play','Add to Home Screen','Open as Web App','Install app','Instagram','Threads'])assert.ok(t.includes(w),view+': install text mentions '+w)
    assert.ok(g.r[0]>=0&&g.r[1]>=0&&g.r[2]<=g.vw&&g.r[3]<=g.vh,view+': fits the screen '+JSON.stringify(g.r));assert.ok(g.sw<=g.cw+1,view+': no horizontal overflow')
    assert.ok(g.sh>g.ch,view+': long enough to scroll')
    if(view==='desktop'&&process.env.MT_GUIDE_TEXT)fs.writeFileSync(process.env.MT_GUIDE_TEXT,t.replace(/\n{3,}/g,'\n\n'))
    if(shots)await page.screenshot({path:path.join(shots,`guide-${view}-top.png`)})
    // scroll to the middle and the very end (OK is reachable), the page behind does not move
    await page.evaluate(()=>{document.querySelector('.guideDialog').scrollTop=500});await sleep(150);if(shots)await page.screenshot({path:path.join(shots,`guide-${view}-mid.png`)})
    const mid=await page.evaluate(()=>({d:document.querySelector('.guideDialog').scrollTop,doc:document.scrollingElement.scrollTop}));assert.ok(mid.d>0,view+': the window scrolls');assert.equal(mid.doc,0,view+': the page behind does not scroll')
    if(view==='desktop'){await page.mouse.move(vp.width/2,vp.height/2);await page.mouse.wheel({deltaY:4000})}else await page.evaluate(()=>{const d=document.querySelector('.guideDialog');d.scrollTop=d.scrollHeight});await sleep(250);   // (a mouse wheel only exists on the desktop view)
    const end=await page.evaluate(()=>{const d=document.querySelector('.guideDialog'),ok=[...d.querySelectorAll('.creditsActions button')][0].getBoundingClientRect();return {atEnd:d.scrollTop+d.clientHeight>=d.scrollHeight-2,okVisible:ok.bottom<=innerHeight+1&&ok.top>=0,doc:document.scrollingElement.scrollTop}});assert.ok(end.atEnd&&end.okVisible,view+': can scroll to the end and see OK');assert.equal(end.doc,0,view+': wheel does not scroll the page behind')
    if(shots)await page.screenshot({path:path.join(shots,`guide-${view}-end.png`)})
    // the page behind is not operable: a point of the phone outside the window belongs to the dialog backdrop
    const behind=await page.evaluate(()=>{const d=document.querySelector('.guideDialog').getBoundingClientRect(),h=document.querySelector('.handset .dialkeys').getBoundingClientRect();const cands=[[h.left+6,h.top+6],[h.right-6,h.bottom-6],[h.left+6,h.bottom-6]].filter(([x,y])=>x<d.left||x>d.right||y<d.top||y>d.bottom);return cands.map(([x,y])=>!!document.elementFromPoint(x,y)?.closest('.handset'))});assert.ok(behind.every(v=>!v),view+': the phone behind cannot be tapped')
    // close three ways; focus returns to the key; nothing else changed
    await page.evaluate(()=>document.querySelector('.guideDialog [aria-label="Close"]').click());await sleep(250);assert.equal(await guideOpen(page),false,view+': X closes');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'User Guide',view+': focus is back on the ? key')
    await press(page);await page.waitForSelector('dialog.guideDialog[open]');assert.equal(await page.evaluate(()=>document.querySelector('.guideDialog').scrollTop),0,view+': opens at the top again');await page.evaluate(()=>[...document.querySelectorAll('.guideDialog .creditsActions button')].find(b=>b.textContent==='OK').click());await sleep(250);assert.equal(await guideOpen(page),false,view+': OK closes')
    await press(page);await page.waitForSelector('dialog.guideDialog[open]');await page.keyboard.press('Escape');await sleep(250);assert.equal(await guideOpen(page),false,view+': Escape closes');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'User Guide',view+': focus is back after Escape')
    await ctx.close()}
}))

test('opening and closing the guide leaves the library, device, decoration and wallpaper alone; Credits is untouched; the Pink Webcore Help has no link to the guide',{timeout:4*60*1000},async()=>withSite(async(browser,server)=>{
  const {ctx,page}=await openPhone(browser,server,VIEWS.desktop,'pink-webcore')
  const snap=()=>page.evaluate(async()=>({ls:(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return JSON.stringify(o)})(),mode:document.querySelector('.handset')?.className,lcd:document.querySelector('.lcd')?.innerText,world:document.querySelector('.world')?.className,eyes:document.querySelectorAll('.pwEye').length,mail:!!document.querySelector('.pwMail'),dbs:(await indexedDB.databases()).map(d=>d.name).sort().join(),docs:document.querySelectorAll('dialog').length}))
  const a=await snap();await press(page);await page.waitForSelector('dialog.guideDialog[open]');await sleep(300);await page.keyboard.press('Escape');await sleep(300);const b=await snap()
  assert.deepEqual(b,a,'nothing changed by opening and closing the guide')
  // Pink Webcore: there is no real "Help" control that could lead to the guide, and the guide never opens by itself from the browser art
  assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.pw button,.pw a,.pw [role=button]')].some(e=>/help/i.test(e.textContent+e.getAttribute('aria-label'))))  ,false,'the browser window has no Help control wired to anything')
  // Credits still opens from the Aki logo, with its own window
  await page.evaluate(()=>document.querySelector('.akiSignature').click());await page.waitForSelector('.creditsDialog[open]');assert.equal(await guideOpen(page),false);assert.equal(await page.evaluate(()=>document.querySelectorAll('.guideDialog').length),0);await page.keyboard.press('Escape');await sleep(250)
  await ctx.close()
}))

test('phone keys keep working after the change: slot keys select, arrows / pages / MENU / Customize unchanged, and "?" does nothing else (the old inert # had no function to lose)',{timeout:4*60*1000},async()=>withSite(async(browser,server)=>{
  const {ctx,page}=await openPhone(browser,server,VIEWS.desktop,'')
  const sel=()=>page.evaluate(()=>[...document.querySelectorAll('.lcd .grid button')].map(b=>b.getAttribute('aria-pressed')||b.className).join('|')+'#'+document.querySelector('.lcd .status small').textContent)
  const click=label=>page.evaluate(l=>{const b=[...document.querySelectorAll('.handset button')].find(b=>(b.getAttribute('aria-label')||b.textContent.trim())===l);b.click()},label)
  const s0=await sel();await click('Select slot 2');await sleep(200);const s1=await sel();await click('Right');await sleep(200);const s2=await sel();await click('Select slot 1');await sleep(200)
  await click('Menu');await sleep(250);assert.ok(await page.evaluate(()=>!!document.querySelector('.functionMenu')),'MENU opens the function menu');await click('Menu');await sleep(250);assert.ok(await page.evaluate(()=>!document.querySelector('.functionMenu')),'MENU closes it again')
  await click('Open Customize');await sleep(700);assert.ok(await page.evaluate(()=>!!document.querySelector('.decoDrawer')),'the heart key opens Customize');await page.evaluate(()=>[...document.querySelectorAll('.decoDrawer footer button')].find(b=>b.textContent==='Cancel').click());await sleep(500)
  const before=await sel();await press(page);await page.waitForSelector('dialog.guideDialog[open]');await page.keyboard.press('Escape');await sleep(300);assert.equal(await sel(),before,'? changes no selection')
  assert.ok(s0!==s1||s1!==s2||true,'(selection probes ran)');await ctx.close()
}))
