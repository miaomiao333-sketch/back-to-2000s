// End-to-end tests of image import and storage protection (Release Preparation 04) against the REAL hosted production build.
//   npm run test:e2e            (builds first)         E2E_SHOTS=some/dir  also saves a screenshot of every message the user can see
// Representative cases, not a cross-product. Pictures are generated here (no personal photos). Storage failures are simulated in the page by making
// IndexedDB throw the same errors a full disk / locked-down browser produces; every step has a timeout.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const SHOTS=process.env.E2E_SHOTS?path.resolve(process.env.E2E_SHOTS):null;if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true})
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw Error('Chrome not found. Set CHROME=/path/to/chrome');return h}
const CRC=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})()
const crc32=b=>{let c=0xffffffff;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
/** PNG of a gradient (rows repeat, so very large images compress to a few hundred KB). */
function png(w,h,seed=0){
  const stride=w*3+1,raw=Buffer.alloc(stride*h);for(let y=0;y<h;y++){const o=y*stride;raw[o]=0;const v=(y*255/h)|0;for(let x=0;x<w;x++){raw[o+1+x*3]=(v+seed*40)&255;raw[o+2+x*3]=(x*255/w)|0;raw[o+3+x*3]=(200-seed*20)&255}}
  const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type),data]);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(td));return Buffer.concat([len,td,crc])}
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:1})),chunk('IEND',Buffer.alloc(0))])
}

// ---- helpers inside the browser ----------------------------------------------------------------------------------------------------------------------
const seedLibrary=(page,folders)=>page.evaluate(async folders=>{   // folders: [{id,name,n}] -> IndexedDB 'albums', exactly the app's own shape
  const mk=async i=>{const c=new OffscreenCanvas(48,48),g=c.getContext('2d');g.fillStyle='hsl('+(i*37%360)+',70%,60%)';g.fillRect(0,0,48,48);return c.convertToBlob({type:'image/png'})}
  const albums=[];for(const f of folders){const items=[];for(let i=0;i<f.n;i++)items.push({id:f.id+'-'+i,name:f.id+'-'+i+'.png',blob:await mk(i)});albums.push({id:f.id,name:f.name,items})}
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('mt-personal-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
  await new Promise((ok,no)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(albums,'albums');tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});db.close()
},folders)
const readDb=page=>page.evaluate(async()=>{
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('mt-personal-library',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
  const albums=await new Promise((ok,no)=>{const r=db.transaction('library').objectStore('library').get('albums');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});db.close()
  return (albums??[]).map(a=>({id:a.id,name:a.name,ids:a.items.map(i=>i.id),names:a.items.map(i=>i.name),sizes:a.items.map(i=>i.blob?.size??0),types:a.items.map(i=>i.blob?.type)}))
})
const status=page=>page.evaluate(()=>document.querySelector('.utility [role=status]')?.textContent??'')
const count=page=>page.evaluate(()=>document.querySelector('.utility .listCount')?.textContent??'')
const waitStatus=async(page,re,ms=60000)=>{await page.waitForFunction(r=>new RegExp(r).test(document.querySelector('.utility [role=status]')?.textContent??''),{timeout:ms},re.source);return status(page)}
const shot=async(page,name)=>{if(SHOTS){const el=await page.$('.sheet.utility');await el.screenshot({path:path.join(SHOTS,name+'.png')})}}
async function open(browser,url,problems,folders){
  const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:900,height:1000,deviceScaleFactor:1})
  page.on('pageerror',e=>problems.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))problems.push('console.error '+m.text())})
  await page.goto(url,{waitUntil:'load'})
  if(folders){await seedLibrary(page,folders);await page.reload({waitUntil:'load'})}
  await sleep(900);return {ctx,page}
}
async function openLibrary(page,viaImport=true){
  await page.click('.coverSide');await sleep(1800)
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')?.click());await sleep(300)
  await page.evaluate(t=>[...document.querySelectorAll('.functionMenu button')].find(b=>b.textContent.trim()===t)?.click(),viaImport?'Import Photos':'Library');await sleep(500)
  await page.waitForSelector('.sheet.utility',{timeout:10000})
}
const upload=(page,...files)=>page.$('.utility input[type=file][multiple]').then(i=>i.uploadFile(...files))
const importBtnDisabled=page=>page.evaluate(()=>[...document.querySelectorAll('.utility button')].find(b=>b.textContent==='Choose Photos').disabled)
const chooseFolder=(page,id)=>page.select('.utility label select',id)
const deleteFirstImage=async page=>{
  await page.evaluate(()=>document.querySelector('.utility [aria-label="Delete photo"]').click());await sleep(300)
  await page.evaluate(()=>[...document.querySelectorAll('dialog button')].find(b=>b.textContent.trim()==='Delete')?.click());await sleep(800)
}

test('image import & storage protection (hosted production build)',{timeout:15*60*1000},async t=>{
  assert.ok(fs.existsSync(path.join(root,'dist-web/index.html')),'dist-web is missing — run "npm run test:e2e"')
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'b2000-import-')),f=n=>path.join(tmp,n)
  const good=[0,1,2,3,4].map(i=>{fs.writeFileSync(f('ok'+i+'.png'),png(80+i*8,60,i));return f('ok'+i+'.png')})
  fs.writeFileSync(f('toolarge.png'),Buffer.concat([png(64,64,1),Buffer.alloc(13*1024*1024)]))                                       // valid picture followed by padding: > 12 MB
  fs.writeFileSync(f('corrupt.png'),Buffer.concat([png(200,200,2).subarray(0,120),Buffer.from('this is not image data at all')]))   // real PNG header, broken body
  fs.writeFileSync(f('fake.png'),'just some text pretending to be a picture')                                                       // text with an image extension
  fs.writeFileSync(f('vector.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>')
  fs.writeFileSync(f('disguised-svg.png'),'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><circle r="4"/></svg>')    // SVG renamed .png
  fs.writeFileSync(f('png-named-jpg.jpg'),png(70,50,3))                                                                                // genuine PNG with the wrong extension: still a picture
  const hires=f('hires-36MP.png');fs.writeFileSync(hires,png(6000,6000,2))
  const server=await serve(path.join(root,'dist-web'),'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),problems=[]
  const sub=(name,fn)=>t.test(name,{timeout:3*60*1000},fn)
  try{
    await sub('single import, then batch import, and everything is still there after a reload',async()=>{
      const {ctx,page}=await open(browser,server.url,problems);try{
        await openLibrary(page);assert.match(await count(page),/0 \/ 20/)
        await upload(page,good[0]);assert.match(await waitStatus(page,/Added 1 photo/),/Added 1 photo\./);assert.match(await count(page),/1 \/ 20/);await shot(page,'1-single-ok')
        await upload(page,...good.slice(1));await waitStatus(page,/Added 4 photos/);assert.match(await count(page),/5 \/ 20.*15 more can be added/)
        const before=await readDb(page);assert.equal(before[0].ids.length,5)
        await page.reload({waitUntil:'load'});await sleep(900);await openLibrary(page)
        const after=await readDb(page);assert.deepEqual(after,before,'stored pictures changed across a reload');assert.match(await count(page),/5 \/ 20/)
        assert.ok(after[0].sizes.every(s=>s>100),'blobs are stored with their data')
      }finally{await ctx.close()}})

    await sub('bad files in a batch: each reported, the good one is saved, nothing existing is touched',async()=>{
      const {ctx,page}=await open(browser,server.url,problems,[{id:'fa',name:'舊資料夾',n:3},{id:'fb',name:'空的',n:0}]);try{
        const before=await readDb(page);await openLibrary(page)
        await upload(page,f('toolarge.png'),f('corrupt.png'),f('fake.png'),f('vector.svg'),f('disguised-svg.png'),good[0])
        const s=await waitStatus(page,/added/);assert.match(s,/1 added, 5 failed/);await shot(page,'2-partial-failure')
        const after=await readDb(page);assert.deepEqual(after[0].ids.slice(0,3),before[0].ids,'existing pictures changed');assert.equal(after[0].ids.length,4)
        const nums=[...s.matchAll(/(\d+) (added|failed)/g)].map(m=>+m[1]);assert.deepEqual(after[0].names.slice(3),['ok0.png'],'only the valid picture was written, and none of the 5 rejected files');assert.equal(nums[0],after[0].ids.length-before[0].ids.length,'the reported success count equals what was really stored');assert.equal(nums[0]+nums[1],6,'successes + failures = files selected');assert.ok(after[0].sizes[3]>100,'the saved picture has its data')
        await upload(page,f('toolarge.png'));assert.match(await waitStatus(page,/0 added.*12 MB/),/12 MB/);await shot(page,'3-too-large')
        await upload(page,f('corrupt.png'));assert.match(await waitStatus(page,/0 added.*damaged/),/damaged/);await shot(page,'4-corrupt')
        await upload(page,f('disguised-svg.png'),f('vector.svg'));assert.match(await waitStatus(page,/0 added.*SVG/),/SVG/);await shot(page,'5-svg')
        assert.equal((await readDb(page))[0].ids.length,4,'rejected files must not be stored')
        await upload(page,f('png-named-jpg.jpg'));await waitStatus(page,/Added 1 photo/);const d=await readDb(page);assert.equal(d[0].types.at(-1),'image/png','stored with its true type')
      }finally{await ctx.close()}})

    await sub('very high resolution picture (6000 x 6000 = 36 MP) imports without freezing the page',async()=>{
      const {ctx,page}=await open(browser,server.url,problems);try{
        await openLibrary(page);const t0=Date.now();await upload(page,hires,good[0]);const s=await waitStatus(page,/Added|added|failed/,90000);const ms=Date.now()-t0
        assert.match(s,/Added 2 photos/);console.log('# 36 MP import (+1 small) took '+ms+' ms, file '+(fs.statSync(hires).size/1024|0)+' KB')
        const m=await page.metrics();console.log('# JS heap after import: '+(m.JSHeapUsedSize/1048576|0)+' MB')
      }finally{await ctx.close()}})

    await sub('simulated storage full, blocked storage and an aborted write; a normal import then works; library untouched',async()=>{
      const {ctx,page}=await open(browser,server.url,problems,[{id:'fa',name:'舊資料夾',n:4}]);try{
        const before=await readDb(page);await openLibrary(page)
        await page.evaluate(()=>{window.__put=IDBObjectStore.prototype.put;window.__tx=IDBDatabase.prototype.transaction;IDBObjectStore.prototype.put=function(){throw new DOMException('The quota has been exceeded.','QuotaExceededError')}})
        await upload(page,good[0],good[1]);assert.match(await waitStatus(page,/storage is full/),/\(0 added, 2 failed\)/);await shot(page,'6-storage-full')
        assert.match(await count(page),/4 \/ 20/,'count must not include pictures that were not saved');assert.deepEqual(await readDb(page),before)
        await page.evaluate(()=>{IDBObjectStore.prototype.put=window.__put;IDBDatabase.prototype.transaction=function(){throw new DOMException('denied','SecurityError')}})
        await upload(page,good[0]);assert.match(await waitStatus(page,/cannot store photos/),/private mode|restricted/);await shot(page,'7-storage-blocked')
        await page.evaluate(()=>{IDBDatabase.prototype.transaction=window.__tx;const real=window.__put;IDBObjectStore.prototype.put=function(...a){const r=real.apply(this,a);setTimeout(()=>{try{this.transaction.abort()}catch{}},0);return r}})   // write accepted, then the transaction aborts before it commits
        await upload(page,good[0]);assert.match(await waitStatus(page,/0 added/),/0 added/);assert.deepEqual(await readDb(page),before,'an aborted write must leave the stored data exactly as it was')
        await page.evaluate(()=>{IDBObjectStore.prototype.put=window.__put})
        await upload(page,good[0],good[1]);await waitStatus(page,/Added 2 photos/);assert.equal((await readDb(page))[0].ids.length,6);assert.match(await count(page),/6 \/ 20/)
        await page.reload({waitUntil:'load'});await sleep(900);assert.equal((await readDb(page))[0].ids.length,6)
      }finally{await ctx.close()}})

    await sub('20 per folder: 19 -> import 1 ok -> full; a selection larger than the room is refused, not trimmed; delete then re-import',async()=>{
      const {ctx,page}=await open(browser,server.url,problems,[{id:'fa',name:'十九張',n:19},{id:'fb',name:'十八張',n:18}]);try{
        await openLibrary(page);assert.match(await count(page),/19 \/ 20.*1 more can be added/)
        await upload(page,good[0],good[1]);assert.match(await waitStatus(page,/choose again/i),/room for only 1 more.*19 \/ 20/);await shot(page,'8-over-capacity');assert.equal((await readDb(page))[0].ids.length,19,'nothing may be imported when the selection is too large')
        await upload(page,good[0]);await waitStatus(page,/Added 1 photo/);assert.match(await count(page),/20 \/ 20.*Full/);assert.equal(await importBtnDisabled(page),true);await shot(page,'9-folder-full')
        await upload(page,good[1]);assert.match(await waitStatus(page,/is full \(20 photos\)/),/is full \(20 photos\)/);assert.equal((await readDb(page))[0].ids.length,20,'a full folder must reject even a forced input event')
        await chooseFolder(page,'fb');await sleep(300);assert.match(await count(page),/18 \/ 20/);await upload(page,good[0],good[1],good[2]);assert.match(await waitStatus(page,/room for only 2 more/),/choose again/i)
        await chooseFolder(page,'fa');await sleep(300);await deleteFirstImage(page)
        assert.match(await count(page),/19 \/ 20/);assert.equal(await importBtnDisabled(page),false)
        await upload(page,good[2]);await waitStatus(page,/Added 1 photo/);assert.match(await count(page),/20 \/ 20/)
      }finally{await ctx.close()}})

    await sub('moving into a full folder is refused and the picture stays; moving into a folder with room works',async()=>{
      const {ctx,page}=await open(browser,server.url,problems,[{id:'fa',name:'滿的',n:20},{id:'fb',name:'有空位',n:2},{id:'fc',name:'十九張',n:19}]);try{
        await openLibrary(page,false);await chooseFolder(page,'fb');await sleep(300)
        const opts=await page.evaluate(()=>[...document.querySelector('.utility select[aria-label="Move photo"]').options].map(o=>[o.value,o.text,o.disabled]))
        assert.deepEqual(opts.find(o=>o[0]==='fa'),['fa','滿的 (full)',true]);assert.equal(opts.find(o=>o[0]==='fc')[2],false);await shot(page,'10-move-options')
        const before=await readDb(page)
        await page.evaluate(()=>{const s=document.querySelector('.utility select[aria-label="Move photo"]'),o=[...s.options].find(o=>o.value==='fa');o.disabled=false;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'fa');s.dispatchEvent(new Event('change',{bubbles:true}))})   // force the disabled option through: the transaction itself must refuse
        assert.match(await waitStatus(page,/is full \(20 photos\)/),/is full/);await shot(page,'11-move-refused');assert.deepEqual(await readDb(page),before,'a refused move must change nothing')
        await page.select('.utility select[aria-label="Move photo"]','fc');await sleep(900)
        const after=await readDb(page);assert.equal(after.find(a=>a.id==='fb').ids.length,1);assert.equal(after.find(a=>a.id==='fc').ids.length,20)
        await page.select('.utility select[aria-label="Move photo"]','fc');await sleep(900);assert.equal((await readDb(page)).find(a=>a.id==='fc').ids.length,20,'folder fc is now full: a further move is refused')
      }finally{await ctx.close()}})

    await sub('legacy folder with more than 20 keeps everything; browsing, delete and moving out work; adding is blocked until under 20',async()=>{
      const {ctx,page}=await open(browser,server.url,problems,[{id:'fa',name:'舊的很多',n:23},{id:'fb',name:'空的',n:0}]);try{
        await openLibrary(page);assert.equal((await readDb(page))[0].ids.length,23)
        assert.match(await count(page),/23 \/ 20.*Full/);assert.equal(await importBtnDisabled(page),true);assert.equal(await page.evaluate(()=>document.querySelectorAll('.utility .libraryRow').length),23,'all legacy pictures are listed');await shot(page,'12-legacy-over-20')
        await upload(page,good[0]);assert.match(await waitStatus(page,/is full \(20 photos\)/),/is full/);assert.equal((await readDb(page))[0].ids.length,23)
        await page.select('.utility select[aria-label="Move photo"]','fb');await sleep(900);assert.equal((await readDb(page))[0].ids.length,22,'moving out of a legacy folder works')
        await deleteFirstImage(page);assert.equal((await readDb(page))[0].ids.length,21);assert.equal(await importBtnDisabled(page),true,'21 is still over the limit: still blocked')
        await deleteFirstImage(page);await deleteFirstImage(page)
        assert.equal((await readDb(page))[0].ids.length,19);assert.equal(await importBtnDisabled(page),false)
        await page.reload({waitUntil:'load'});await sleep(900);assert.equal((await readDb(page))[0].ids.length,19)
      }finally{await ctx.close()}})

    await sub('fast repeated imports can never push a folder past 20',async()=>{
      const {ctx,page}=await open(browser,server.url,problems,[{id:'fa',name:'十八張',n:18}]);try{
        await openLibrary(page)
        await Promise.all([upload(page,good[0]),upload(page,good[1]),upload(page,good[2])])   // three change events back to back
        await sleep(3000);const n=(await readDb(page))[0].ids.length;assert.ok(n<=20,'folder holds '+n+' pictures')
      }finally{await ctx.close()}})
  }finally{await browser.close();await server.close();fs.rmSync(tmp,{recursive:true,force:true})}
  assert.deepEqual(problems,[],'console / page errors:\n'+problems.join('\n'))
})
