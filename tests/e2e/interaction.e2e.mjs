// MP3 dial detent (desktop pseudo-haptic) and the violet drop-down highlight, against the REAL hosted production build.
//  - mouse spin with >=2 pictures: the dial face jitters by at most 2 px for ~80 ms while the device, screen and key positions stay put; the keys are displaced by exactly the opposite amount;
//    touch input, a single picture and prefers-reduced-motion never animate; the dial returns to rest.
//  - the drop-down: on browsers with customisable selects the hovered option is #B58AD4 with #382044 text and normal options keep the system colours;
//    other browsers keep their native drop-down (the test then only checks the select still works).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p))
const CRC=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})(),crc32=b=>{let c=0xffffffff;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function png(w,h,f){const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;for(let x=0;x<w;x++){const [r,g,b]=f(x,y),o=y*(w*3+1)+1+x*3;raw[o]=r;raw[o+1]=g;raw[o+2]=b}}
  const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t),d]),c=Buffer.alloc(4);c.writeUInt32BE(crc32(td));return Buffer.concat([l,td,c])}
  const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0))])}
const clickText=(page,sel,t)=>page.evaluate((sel,t)=>{const e=[...document.querySelectorAll(sel)].find(x=>!t||x.textContent.trim()===t);e?.click();return !!e},sel,t)
async function toPlayer(browser,url,files,{reduced=false}={}){
  const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:1000,height:1000});if(reduced)await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  await page.goto(url,{waitUntil:'load'});await sleep(1300);await page.click('.coverSide');await sleep(1900)
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')?.click());await sleep(300);await clickText(page,'.functionMenu button','Import Photos');await sleep(400)
  if(files.length){await (await page.$('input[type=file]')).uploadFile(...files);await sleep(2500)}
  await clickText(page,'button','Done');await sleep(500);await clickText(page,'button','OK');await sleep(1900);return {ctx,page}}
const boxes=page=>page.evaluate(()=>{const q=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10).join(',')};return [q('.studioPlayer'),q('.photoWell'),q('.hub'),q('.backKey'),q('.nextKey')].join('|')})
async function spin(page,{touch=false}={}){
  await page.evaluate(()=>{window.__max=0;window.__btn=[];const ring=document.querySelector('.scrollRing');const s=()=>{const tr=v=>{const m=String(v).match(/-?[\d.]+/g);return m?[+m[0],+(m[1]??0)]:[0,0]};const [x,y]=tr(getComputedStyle(ring).translate),r=Math.hypot(x,y);if(r>window.__max){window.__max=r;window.__btn=[...ring.querySelectorAll(':scope > button')].map(b=>tr(getComputedStyle(b).translate));window.__ringRot=[x,y]}requestAnimationFrame(s)};s()})
  const bb=await (await page.$('.scrollRing')).boundingBox(),cx=bb.x+bb.width/2,cy=bb.y+bb.height/2,R=bb.width*.4,before=await boxes(page);let mid
  if(touch){
    const t0=await page.evaluate(()=>document.querySelector('.playerStatus span').textContent);await page.touchscreen.touchStart(cx+R,cy);for(let k=0;k<60;k++){const a=k*.12;await page.touchscreen.touchMove(cx+R*Math.cos(a),cy+R*Math.sin(a))};await sleep(200);const t1=await page.evaluate(()=>document.querySelector('.playerStatus span').textContent);await page.touchscreen.touchEnd();await sleep(250);if(t0===t1)throw Error('the touch spin did not change the picture ('+t0+')')
  }else{
    await page.mouse.move(cx+R,cy);await page.mouse.down();for(let k=0;k<200;k++){const a=k*.12;await page.mouse.move(cx+R*Math.cos(a),cy+R*Math.sin(a));if(k===60)mid=await boxes(page)}await page.mouse.up();await sleep(300)}
  const r=await page.evaluate(()=>({max:window.__max,btn:window.__btn,ringRot:window.__ringRot,rest:getComputedStyle(document.querySelector('.scrollRing')).translate}));return {...r,before,mid}}
test('MP3 dial detent and violet drop-down',{timeout:6*60*1000},async()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'int-')),pics=[0,1,2,3].map(i=>{const p=path.join(tmp,`p${i}.png`);fs.writeFileSync(p,png(300,200,(x,y)=>[(x+i*60)%255,(y*2+i*40)%255,120]));return p})
  const srv=await serve(path.join(root,'dist-web'),'/'),b=await puppeteer.launch({executablePath:chrome,headless:true});const problems=[]
  try{
    {const {ctx,page}=await toPlayer(b,srv.url,pics);page.on('pageerror',e=>problems.push(String(e)))
      const r=await spin(page);assert.ok(r.max>.5&&r.max<=2,'dial face jitters 0.5-2 px on a mouse spin: '+r.max);assert.ok(r.btn.every(v=>Math.abs(v[0]+r.ringRot[0])<.02&&Math.abs(v[1]+r.ringRot[1])<.02),'keys are displaced by exactly the opposite amount')
      assert.ok(r.rest==='none'||r.rest==='0px 0px'||r.rest==='0px','dial back at rest: '+r.rest);assert.equal(r.before,r.mid,'device / screen / keys do not move')
      const t=await spin(page,{touch:true});assert.equal(t.max,0,'touch input does not add any visual detent (it vibrates instead)')
      await ctx.close()}
    {const {ctx,page}=await toPlayer(b,srv.url,pics,{reduced:true});const r=await spin(page);assert.equal(r.max,0,'prefers-reduced-motion: no detent');await ctx.close()}
    {const {ctx,page}=await toPlayer(b,srv.url,[pics[0]]);const r=await spin(page);assert.equal(r.max,0,'single picture: no detent');await ctx.close()}
    {const ctx=await b.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:1000,height:1000});await page.goto(srv.url,{waitUntil:'load'});await sleep(1200);await page.click('.coverSide');await sleep(1900)
      await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')?.click());await sleep(300);await clickText(page,'.functionMenu button','Import Photos');await sleep(500)
      const custom=await page.evaluate(()=>CSS.supports('appearance','base-select'));const box=await page.evaluate(()=>{const r=document.querySelector('.sheet.utility select').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})
      await page.mouse.click(box.x+box.w/2,box.y+box.h/2);await sleep(500)
      if(custom){
        await page.mouse.move(box.x+box.w/2,box.y+box.h+30,{steps:4});await page.mouse.move(box.x+box.w/2,box.y+box.h+55,{steps:6});await sleep(400)
        const cs=await page.evaluate(()=>[...document.querySelectorAll('.sheet.utility select option')].map(o=>({hover:o.matches(':hover'),bg:getComputedStyle(o).backgroundColor,color:getComputedStyle(o).color})))
        const hov=cs.find(c=>c.hover);assert.ok(hov,'an option is hovered');assert.equal(hov.bg,'rgb(181, 138, 212)');assert.equal(hov.color,'rgb(56, 32, 68)')
        const normal=cs.filter(c=>!c.hover&&c.bg!=='rgb(181, 138, 212)');assert.ok(normal.length>=1&&normal.every(c=>c.bg==='rgb(255, 255, 255)'),'normal options keep the system background')}
      await page.keyboard.press('Escape');assert.ok(await page.evaluate(()=>!!document.querySelector('.sheet.utility select')),'select still works');await ctx.close()}
  }finally{await b.close();await srv.close()}
  assert.deepEqual(problems,[])
})

test('leaving the filters releases the decoded preview bitmap, and filtering again still works',{timeout:3*60*1000},async()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rel-')),pic=path.join(tmp,'p.png');fs.writeFileSync(pic,png(300,200,(x,y)=>[x%255,y%255,90]))
  const srv=await serve(path.join(root,'dist-web'),'/'),b=await puppeteer.launch({executablePath:chrome,headless:true})
  try{
    const ctx=await b.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:1000,height:1000})
    await page.evaluateOnNewDocument(()=>{window.__closed=0;const c=ImageBitmap.prototype.close;ImageBitmap.prototype.close=function(){window.__closed++;return c.call(this)}})
    await page.goto(srv.url,{waitUntil:'load'});await sleep(1300);await page.click('.coverSide');await sleep(1900)
    await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')?.click());await sleep(300);await clickText(page,'.functionMenu button','Import Photos');await sleep(400)
    await (await page.$('input[type=file]')).uploadFile(pic);await sleep(2500);await clickText(page,'button','Done');await sleep(500);await clickText(page,'button','OK');await sleep(1900);await clickText(page,'.hub','OK');await sleep(900);await clickText(page,'.photoPreview button','FX');await sleep(300)
    const sel=v=>page.evaluate(v=>{const s=document.querySelector('.photoPreview select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,String(v));s.dispatchEvent(new Event('change',{bubbles:true}))},v)
    const settle=()=>page.waitForFunction(()=>!document.querySelector('.previewImage[aria-busy=true]'),{timeout:60000}).then(()=>sleep(300))
    await sel(3);await settle();const c0=await page.evaluate(()=>window.__closed)
    await sel(0);await sleep(600);const c1=await page.evaluate(()=>window.__closed);assert.ok(c1>c0,`the decoded preview bitmap was not released when leaving the filters (${c0} -> ${c1})`)
    await sel(4);await settle();assert.ok(await page.evaluate(()=>!!document.querySelector('.previewImage img')&&document.querySelector('.previewImage img').src.startsWith('blob:')),'filtering again works after the release')
    await sel(0);await sel(3);await sel(0);await sel(4);await settle();assert.ok(await page.evaluate(()=>document.querySelector('.previewImage img').src.startsWith('blob:')),'quick leave/enter ends on a rendered preview')
    await ctx.close()
  }finally{await b.close();await srv.close()}
})
