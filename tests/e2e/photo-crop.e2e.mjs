// MP3 picture framing + the white opening screen, against the REAL hosted build (dist-web, or MT_DIST_WEB=<dir> to test another build without touching dist-web).
// MT_SHOTS=<dir> additionally writes acceptance screenshots there.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const dist=process.env.MT_DIST_WEB?path.resolve(process.env.MT_DIST_WEB):path.join(root,'dist-web'),shots=process.env.MT_SHOTS?path.resolve(process.env.MT_SHOTS):'';if(shots)fs.mkdirSync(shots,{recursive:true})
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw Error('Chrome not found');return h}
// item 0: WIDE 1600x600 (left third red, middle green, right third blue); item 1: TALL 600x1600 (top red, middle green, bottom blue); item 2: the same shape as the screen
const seed=page=>page.evaluate(async()=>{
  const mk=async(w,h,vertical)=>{const c=new OffscreenCanvas(w,h),g=c.getContext('2d'),n=vertical?h:w;['#e0302c','#2ca83c','#2c58e0'].forEach((col,i)=>{g.fillStyle=col;vertical?g.fillRect(0,i*n/3,w,n/3+1):g.fillRect(i*n/3,0,n/3+1,h)});return c.convertToBlob({type:'image/png'})}
  const items=[{id:'wide',name:'wide.png',blob:await mk(1600,600,false)},{id:'tall',name:'tall.png',blob:await mk(600,1600,true)}]
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('mt-personal-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
  await new Promise((ok,no)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put([{id:'f0',name:'F1',items},{id:'f1',name:'F2',items:[]},{id:'f2',name:'F3',items:[]}],'albums');tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});db.close()
})
const click=(page,sel)=>page.evaluate(s=>{const e=document.querySelector(s);e?.click();return !!e},sel)
const crop=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('mt.photoCrop.v1')??'null'))
const activePos=page=>page.evaluate(()=>[...document.querySelectorAll('.orbitSlot.active .orbitPhoto img')].map(i=>getComputedStyle(i).objectPosition))
const wellPos=page=>page.evaluate(()=>[...document.querySelectorAll('.photoWell img')].map(i=>getComputedStyle(i).objectPosition))
// mean red / blue of the pixels shown inside the MP3 screen (a real screenshot of the real page)
async function tint(page){
  const el=await page.$('.photoWell'),png=await el.screenshot({encoding:'base64'})
  return page.evaluate(async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0)
    const d=g.getImageData(Math.round(img.width*.1),Math.round(img.height*.1),Math.round(img.width*.8),Math.round(img.height*.8)).data;let r=0,gr=0,b=0,n=0;for(let i=0;i<d.length;i+=4){r+=d[i];gr+=d[i+1];b+=d[i+2];n++}return {r:r/n,g:gr/n,b:b/n}},png)
}
async function openPlayer(page,url){
  await page.goto(url,{waitUntil:'load'});await seed(page);await page.reload({waitUntil:'load'});await sleep(900)
  await page.click('.coverSide');await sleep(1800);await click(page,'.keybed .centerKey');await page.waitForSelector('.studioPlayer',{timeout:8000});await sleep(1000)
}
async function openAdjust(page){
  await click(page,'.studioPlayer .hub');await page.waitForSelector('.photoPreview[open]');await sleep(300)
  const b=await page.evaluateHandle(()=>[...document.querySelectorAll('.photoPreview .previewActions button')].find(x=>x.textContent==='Adjust'));assert.ok(b.asElement(),'Adjust button exists');await b.asElement().click()
  await page.waitForSelector('.cropFrame .cropLive',{timeout:5000});await sleep(500)
}
const frameBox=page=>page.evaluate(()=>{const r=document.querySelector('.cropFrame').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})
const cropOf=page=>page.evaluate(()=>document.querySelector('.cropLive').dataset.crop.split(' ').map(Number))
const closeDialog=async page=>{await click(page,'.photoPreview [aria-label="Close picture"]');await sleep(400)}
const doneAdjust=async page=>{await page.evaluate(()=>[...document.querySelectorAll('.photoPreview .previewActions button')].find(x=>x.textContent==='Done').click());await sleep(300)}

test('MP3 framing: drag with a mouse; the frame stays fixed; the MP3 shows the result; it is remembered',{timeout:3*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),problems=[]
  try{
    const page=await (await browser.createBrowserContext()).newPage();await page.setViewport({width:900,height:1000})
    page.on('pageerror',e=>problems.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))problems.push('console.error '+m.text())})
    await openPlayer(page,server.url)
    // legacy: nothing saved -> every picture is centred, exactly as before the feature
    assert.equal(await crop(page),null);assert.ok((await wellPos(page)).every(p=>p==='50% 50%'),'default is centred')
    const before=await tint(page);if(shots)await page.screenshot({path:path.join(shots,'01-mp3-default-centered.png')})
    await openAdjust(page)
    const f0=await frameBox(page),ratio=await page.evaluate(()=>{const r=document.querySelector('.photoWell').getBoundingClientRect();return r.width/r.height})
    assert.ok(Math.abs(f0.w/f0.h-ratio)/ratio<.03,'the frame has the shape of the MP3 screen ('+(f0.w/f0.h).toFixed(3)+' vs '+ratio.toFixed(3)+')')
    assert.deepEqual(await cropOf(page),[50,50]);if(shots)await page.screenshot({path:path.join(shots,'02-adjust-before-drag.png')})
    const cx=f0.x+f0.w/2,cy=f0.y+f0.h/2
    await page.mouse.move(cx,cy);await page.mouse.down();for(let i=1;i<=12;i++){await page.mouse.move(cx-i*25,cy+i*3);await sleep(16)};await page.mouse.up();await sleep(200)
    const [x1,y1]=await cropOf(page);assert.ok(x1>70,'dragging the wide picture left reveals its right side (x='+x1+')');assert.equal(y1,50,'a wide picture cannot move vertically')
    const f1=await frameBox(page);assert.deepEqual(f1,f0,'the frame itself never moves or resizes')
    if(shots)await page.screenshot({path:path.join(shots,'03-adjust-after-drag.png')})
    // clamping: a huge drag stops at the edge
    await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx-900,cy,{steps:6});await page.mouse.up();await sleep(150)
    assert.equal((await cropOf(page))[0],100,'clamped at the edge')
    // keyboard
    await page.focus('.cropStage');await page.keyboard.press('ArrowLeft');await sleep(100);assert.ok((await cropOf(page))[0]<100,'arrow key moves the window')
    await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx-300,cy,{steps:4});await page.mouse.up();await sleep(150)
    await doneAdjust(page);await closeDialog(page);await sleep(500)
    const saved=await crop(page);assert.ok(saved&&saved.wide&&saved.wide[0]>=99&&saved.wide[1]===50,'saved for this picture only: '+JSON.stringify(saved));assert.equal(Object.keys(saved).length,1)
    const pos=await wellPos(page);assert.ok(pos.includes('100% 50%'),'the MP3 screen shows the adjusted position: '+pos)
    const after=await tint(page);assert.ok(after.b>before.b+100&&after.g<before.g-50,'real pixels: the MP3 screen now shows the blue (right) end instead of the middle; before '+JSON.stringify(before)+' after '+JSON.stringify(after))
    if(shots)await page.screenshot({path:path.join(shots,'04-mp3-after-adjust.png')})
    // the other picture is untouched
    await click(page,'.nextKey');await sleep(800);assert.deepEqual(await activePos(page),['50% 50%'],'the other picture keeps its own (centred) position');if(shots)await page.screenshot({path:path.join(shots,'05-other-picture-unchanged.png')})
    // persistence: reload -> MP3 -> still adjusted
    await page.reload({waitUntil:'load'});await sleep(900);await page.click('.coverSide');await sleep(1800);await click(page,'.keybed .centerKey');await page.waitForSelector('.studioPlayer');await sleep(1000)
    const saved2=await page.evaluate(()=>JSON.parse(localStorage.getItem('mt.lastImages')??'{}'))
    const pos2=await wellPos(page);assert.ok(pos2.some(p=>p==='100% 50%')||pos2.some(p=>p==='50% 50%'),'renders after reload');
    for(let i=0;i<2&&!(await activePos(page)).includes('100% 50%');i++){await click(page,'.nextKey');await sleep(800)}
    assert.ok((await activePos(page)).includes('100% 50%'),'after a reload the adjusted position is still there ('+JSON.stringify(saved2)+')')
    // normal Picture View flow is untouched: opens, shows the whole picture, FX/Save Original present
    await click(page,'.studioPlayer .hub');await page.waitForSelector('.photoPreview[open] .previewImage img');const names=await page.evaluate(()=>[...document.querySelectorAll('.photoPreview .previewActions button')].map(b=>b.textContent));assert.ok(['FX','Adjust','Save Original','×'].every(n=>names.includes(n)),String(names))
    // Center resets, and the entry disappears
    await openAdjustFromOpenDialog(page);await page.evaluate(()=>[...document.querySelectorAll('.photoPreview .previewActions button')].find(x=>x.textContent==='Center').click());await sleep(300)
    assert.deepEqual(await cropOf(page),[50,50]);await doneAdjust(page);await closeDialog(page);await sleep(300);assert.equal(JSON.stringify(await crop(page)),'{}')
    assert.deepEqual(problems,[])
  }finally{await browser.close();await server.close()}
})
async function openAdjustFromOpenDialog(page){const b=await page.evaluateHandle(()=>[...document.querySelectorAll('.photoPreview .previewActions button')].find(x=>x.textContent==='Adjust'));await b.asElement().click();await page.waitForSelector('.cropFrame .cropLive');await sleep(400)}

test('MP3 framing on a phone: touch drag on a tall picture; old / corrupt saved data is harmless',{timeout:3*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),problems=[]
  try{
    const page=await (await browser.createBrowserContext()).newPage();await page.setViewport({width:390,height:844,deviceScaleFactor:2,hasTouch:true,isMobile:true})
    page.on('pageerror',e=>problems.push('pageerror '+e.message))
    await page.goto(server.url,{waitUntil:'load'});await seed(page)
    await page.evaluate(()=>localStorage.setItem('mt.photoCrop.v1','{"wide":"garbage","tall":[null,"x"],"gone":[10,10]'))   // truncated JSON on purpose
    await page.reload({waitUntil:'load'});await sleep(900);await page.click('.coverSide');await sleep(1800);await click(page,'.keybed .centerKey');await page.waitForSelector('.studioPlayer',{timeout:8000});await sleep(1000)
    assert.ok((await wellPos(page)).every(p=>p==='50% 50%'),'corrupt saved data falls back to centred without crashing')
    await click(page,'.nextKey');await sleep(900)                       // the tall picture
    const t0=await tint(page);if(shots)await page.screenshot({path:path.join(shots,'10-phone-mp3-tall-default.png')})
    await openAdjust(page);const f=await frameBox(page);if(shots)await page.screenshot({path:path.join(shots,'11-phone-adjust.png')})
    assert.ok(f.w<=390&&f.x>=0&&f.y>=0,'the frame fits the phone screen')
    const cx=f.x+f.w/2,cy=f.y+f.h/2
    await page.touchscreen.touchStart(cx,cy);for(let i=1;i<=10;i++){await page.touchscreen.touchMove(cx,cy-i*14);await sleep(16)};await page.touchscreen.touchEnd();await sleep(250)
    const [x,y]=await cropOf(page);assert.equal(x,50,'a tall picture cannot move sideways');assert.ok(y>60,'touch-dragging the tall picture up reveals its lower part (y='+y+')')
    assert.deepEqual(await frameBox(page),f,'the frame stays put under the finger')
    await doneAdjust(page);await closeDialog(page);await sleep(500)
    const s=await crop(page);assert.ok(s.tall&&s.tall[1]>60&&Object.keys(s).length===1,JSON.stringify(s))
    const t1=await tint(page);assert.ok(t1.b>t0.b+30,'real pixels: more of the blue (bottom) part is visible');if(shots)await page.screenshot({path:path.join(shots,'12-phone-mp3-after-touch.png')})
    assert.deepEqual(problems,[])
  }finally{await browser.close();await server.close()}
})

test('start-up: only the splash background changed (white); no custom opening screen; icon and theme colour untouched',{timeout:2*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true})
  try{
    const manifest=JSON.parse(fs.readFileSync(path.join(dist,'manifest.webmanifest'),'utf8'))
    assert.equal(manifest.background_color.toLowerCase(),'#ffffff','splash background is white');assert.equal(manifest.theme_color,'#ea83b9','theme_color is unchanged')
    assert.ok(manifest.icons.length>=2&&manifest.icons.every(i=>/^icons\//.test(i.src)),'the app icons are still served from icons/')
    const html=fs.readFileSync(path.join(dist,'index.html'),'utf8');assert.ok(!/id="boot"|bootTwinkle|class="pearl"/.test(html),'no custom opening screen in the page')
    const page=await (await browser.createBrowserContext()).newPage();await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
    const reqs=[];page.on('request',r=>reqs.push(r.url()))
    await page.goto(server.url,{waitUntil:'load'});await sleep(1200)
    assert.equal(await page.evaluate(()=>document.getElementById('boot')),null,'nothing is overlaid on the app while it starts')
    assert.ok(await page.$('.coverSide'),'the phone is there');assert.ok(!reqs.some(u=>/icon-192/.test(u)),'the page itself no longer requests the icon (only the install/splash machinery does)')
    if(shots)await page.screenshot({path:path.join(shots,'20-app-start-phone.png')})
  }finally{await browser.close();await server.close()}
})
