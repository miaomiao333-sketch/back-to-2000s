// MP3 framing: does it stay out of the way of everything else? Against the REAL hosted build (dist-web, or MT_DIST_WEB=<dir>). MT_SHOTS=<dir> also keeps the Snapshot PNGs.
//   1. the framing follows a photo when it moves folder / reloads, and is cleaned up when a photo or a whole folder is deleted (other photos keep theirs)
//   2. Snapshot shows the adjusted MP3 picture; Save Original is byte-identical to the stored file; Save Filtered is the same with or without a framing; the stored blob never changes
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const dist=process.env.MT_DIST_WEB?path.resolve(process.env.MT_DIST_WEB):path.join(root,'dist-web'),shots=process.env.MT_SHOTS?path.resolve(process.env.MT_SHOTS):'';if(shots)fs.mkdirSync(shots,{recursive:true})
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw Error('Chrome not found. Set CHROME=/path/to/chrome');return h}
const click=(page,sel)=>page.evaluate(s=>{const e=document.querySelector(s);e?.click();return !!e},sel)
const clickText=(page,sel,text)=>page.evaluate((s,t)=>{const e=[...document.querySelectorAll(s)].find(x=>x.textContent.trim()===t);e?.click();return !!e},sel,text)
const lsCrops=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('mt.photoCrop.v1')??'null'))
const keys=o=>Object.keys(o??{}).sort()
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const readDb=page=>page.evaluate(async()=>{
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('mt-personal-library',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
  const albums=await new Promise((ok,no)=>{const r=db.transaction('library').objectStore('library').get('albums');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});db.close()
  const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('')
  const out=[];for(const a of albums??[])out.push({id:a.id,ids:a.items.map(i=>i.id),hashes:await Promise.all(a.items.map(i=>i.blob?hex(i.blob):''))});return out
})
const seedFolders=(page,folders)=>page.evaluate(async folders=>{   // folders: [{id,n}] small coloured pictures, ids "<folder>-<i>"
  const mk=async i=>{const c=new OffscreenCanvas(48,48),g=c.getContext('2d');g.fillStyle='hsl('+(i*37%360)+',70%,60%)';g.fillRect(0,0,48,48);return c.convertToBlob({type:'image/png'})}
  const albums=[];for(const f of folders){const items=[];for(let i=0;i<f.n;i++)items.push({id:f.id+'-'+i,name:f.id+'-'+i+'.png',blob:await mk(i)});albums.push({id:f.id,name:f.id.toUpperCase(),items})}
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('mt-personal-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
  await new Promise((ok,no)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(albums,'albums');tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});db.close()
},folders)
async function openLibrary(page){
  await page.click('.coverSide');await sleep(1800)
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')?.click());await sleep(300)
  await clickText(page,'.functionMenu button','Library');await sleep(500);await page.waitForSelector('.sheet.utility',{timeout:10000})
}
const confirmDelete=async page=>{await clickText(page,'dialog button','Delete');await sleep(900)}

test('framing follows the photo: moving folders, reload; deleting a photo / a folder cleans only its own entry',{timeout:3*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),problems=[]
  try{
    const page=await (await browser.createBrowserContext()).newPage();await page.setViewport({width:900,height:1000})
    page.on('pageerror',e=>problems.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))problems.push('console.error '+m.text())})
    await page.goto(server.url,{waitUntil:'load'});await seedFolders(page,[{id:'f0',n:3},{id:'f1',n:1},{id:'f2',n:0}])
    // f0-0 will move, f0-1 will be deleted, f0-2 stays; f1-0 lives in the folder that gets deleted; "ghost" belongs to nothing (e.g. left over from before this clean-up existed)
    await page.evaluate(()=>localStorage.setItem('mt.photoCrop.v1',JSON.stringify({'f0-0':[100,50],'f0-1':[20,50],'f0-2':[50,90],'f1-0':[0,50],ghost:[10,10]})))
    await page.reload({waitUntil:'load'});await sleep(1500)
    assert.deepEqual(keys(await lsCrops(page)),['f0-0','f0-1','f0-2','f1-0'],'after the library has loaded, the orphan is forgotten and every real photo keeps its framing')
    await openLibrary(page)
    // 1. move f0-0 to folder F1 (same photo id): its framing travels with it, nothing else changes
    await page.select('.utility select[aria-label="Move photo"]','f1');await sleep(900)
    let db=await readDb(page);assert.deepEqual(db.find(a=>a.id==='f1').ids,['f1-0','f0-0'],'photo really moved')
    assert.deepEqual(await lsCrops(page),{'f0-0':[100,50],'f0-1':[20,50],'f0-2':[50,90],'f1-0':[0,50]},'moving kept every framing as it was')
    await page.reload({waitUntil:'load'});await sleep(1500);assert.deepEqual(keys(await lsCrops(page)),['f0-0','f0-1','f0-2','f1-0'],'still there after a reload')
    // 2. delete one photo (f0-1)
    await openLibrary(page);await page.evaluate(()=>document.querySelector('.utility [aria-label="Delete photo"]').click());await sleep(300);await confirmDelete(page)
    db=await readDb(page);assert.deepEqual(db.find(a=>a.id==='f0').ids,['f0-2']);assert.deepEqual(await lsCrops(page),{'f0-0':[100,50],'f0-2':[50,90],'f1-0':[0,50]},'only the deleted photo lost its framing')
    // 3. delete the whole folder F1 (holds f0-0 and f1-0)
    await page.select('.utility label select','f1');await sleep(300);await clickText(page,'.utility button','Delete Folder');await sleep(300);await confirmDelete(page)
    db=await readDb(page);assert.deepEqual(db.map(a=>a.id),['f0','f2'])
    assert.deepEqual(await lsCrops(page),{'f0-2':[50,90]},'a deleted folder takes its photos\' framings with it; the surviving photo keeps its own')
    await page.reload({waitUntil:'load'});await sleep(1500);assert.deepEqual(await lsCrops(page),{'f0-2':[50,90]},'and it is stable after a reload')
    assert.deepEqual(problems,[])
  }finally{await browser.close();await server.close()}
})

test('Snapshot shows the framing; Save Original / Save Filtered are unaffected by it',{timeout:6*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),problems=[]
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'b2000-crop-')),dl=n=>path.join(tmp,n)
  try{
    const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:900,height:1000})
    page.on('pageerror',e=>problems.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))problems.push('console.error '+m.text())})
    const cdp=await page.createCDPSession()
    async function download(dir,act){fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir,browserContextId:ctx.id});await act()
      for(let i=0;i<240;i++){const f=fs.readdirSync(dir).filter(n=>!/\.crdownload$/.test(n));if(f.length){const p=path.join(dir,f[0]),s1=fs.statSync(p).size;await sleep(300);if(s1>0&&fs.statSync(p).size===s1)return p}await sleep(250)}throw Error('download timeout')}
    await page.goto(server.url,{waitUntil:'load'})
    await page.evaluate(async()=>{   // WIDE 1600x600: left third red, middle green, right third blue
      const c=new OffscreenCanvas(1600,600),g=c.getContext('2d');['#e0302c','#2ca83c','#2c58e0'].forEach((col,i)=>{g.fillStyle=col;g.fillRect(i*1600/3,0,1600/3+1,600)})
      const blob=await c.convertToBlob({type:'image/png'}),db=await new Promise((ok,no)=>{const r=indexedDB.open('mt-personal-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
      await new Promise((ok,no)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put([{id:'f0',name:'F1',items:[{id:'wide',name:'wide.png',blob}]},{id:'f1',name:'F2',items:[]},{id:'f2',name:'F3',items:[]}],'albums');tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});db.close()})
    await page.reload({waitUntil:'load'});await sleep(900)
    await page.click('.coverSide');await sleep(1800);await click(page,'.keybed .centerKey');await page.waitForSelector('.studioPlayer',{timeout:8000});await sleep(1000)
    const stored=(await readDb(page))[0].hashes[0];assert.ok(stored)
    // colour census of a downloaded PNG, decoded in the page (the app's own file, not a screenshot)
    const census=async file=>page.evaluate(async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0)
      const d=g.getImageData(0,0,c.width,c.height).data;let blue=0,green=0,red=0;for(let i=0;i<d.length;i+=4){const [r,gr,b]=[d[i],d[i+1],d[i+2]];if(b>r+80&&b>gr+50)blue++;else if(gr>r+60&&gr>b+60)green++;else if(r>gr+90&&r>b+90)red++}return {w:c.width,h:c.height,blue,green,red}},fs.readFileSync(file).toString('base64'))
    const snap=async name=>{const f=await download(dl('snap-'+name),async()=>{await click(page,'.snapshotTrigger');await page.waitForSelector('.snapshotDialog[open]');await sleep(500);await clickText(page,'.snapshotDialog button','Save Snapshot')})
      await page.evaluate(()=>document.querySelector('.snapshotDialog [aria-label="Close"]')?.click());await sleep(400);if(shots)fs.copyFileSync(f,path.join(shots,'30-snapshot-'+name+'.png'));return f}
    const openPreview=async()=>{await click(page,'.studioPlayer .hub');await page.waitForSelector('.photoPreview[open]');await sleep(300)}
    const closePreview=async()=>{await click(page,'.photoPreview [aria-label="Close picture"]');await sleep(400)}
    const saveFiltered=async name=>{await openPreview();await clickText(page,'.photoPreview .previewActions button','FX');await sleep(300);await page.select('.photoPreview select[aria-label="Filter"]','2')
      await page.waitForFunction(()=>{const b=[...document.querySelectorAll('.photoPreview .previewActions button')].find(x=>/Save Filtered/.test(x.textContent));return b&&!b.disabled},{timeout:60000})
      const f=await download(dl('fx-'+name),()=>clickText(page,'.photoPreview .previewActions button','Save Filtered Photo'));await clickText(page,'.photoPreview .previewActions button','Exit FX');await closePreview();return f}

    // A. no framing yet: Snapshot + Save Filtered baseline
    const snapA=await census(await snap('default'));assert.ok(snapA.w===1080&&snapA.h===1920,JSON.stringify(snapA))
    const fxNone=await saveFiltered('none')
    // B. frame the picture with the real UI (drag the wide picture to its right end), then Save Original
    await openPreview();await clickText(page,'.photoPreview .previewActions button','Adjust');await page.waitForSelector('.cropFrame .cropLive');await sleep(500)
    const f0=await page.evaluate(()=>{const r=document.querySelector('.cropFrame').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}),cx=f0.x+f0.w/2,cy=f0.y+f0.h/2
    await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx-f0.w,cy,{steps:10});await page.mouse.up();await sleep(200)
    await clickText(page,'.photoPreview .previewActions button','Done');await sleep(300)
    assert.equal((await lsCrops(page)).wide?.[0],100,'framed to the far right')
    const original=await download(dl('orig'),()=>clickText(page,'.photoPreview .previewActions button','Save Original'))
    assert.equal(sha(fs.readFileSync(original)),stored,'Save Original is byte-for-byte the stored file even though the MP3 shows a different part');assert.equal(path.basename(original),'wide.png')
    await closePreview()
    // C. Save Filtered with a framing == without one
    const fxFramed=await saveFiltered('framed')
    const a=await census(fxNone),b=await census(fxFramed);assert.deepEqual(b,a,'Save Filtered has the same size and the same colours with or without a framing')
    assert.equal(sha(fs.readFileSync(fxFramed)),sha(fs.readFileSync(fxNone)),'Save Filtered output is byte-identical with or without a framing')
    // D. Snapshot now shows the framed part of the MP3 picture
    const snapB=await census(await snap('adjusted'))
    console.log('snapshot colour census  default:',JSON.stringify(snapA),' adjusted:',JSON.stringify(snapB))
    assert.ok(snapB.blue>snapA.blue+1500,'Snapshot: the MP3 screen now shows the blue end');assert.ok(snapB.green<snapA.green-1500,'Snapshot: and less of the green middle')
    // E. nothing ever touched the stored picture
    assert.equal((await readDb(page))[0].hashes[0],stored,'the stored picture is unchanged by framing / saving')
    assert.deepEqual(problems,[])
  }finally{await browser.close();await server.close();fs.rmSync(tmp,{recursive:true,force:true})}
})

test('a failed save of the framing (storage full) neither crashes nor touches the stored photos',{timeout:3*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),problems=[]
  try{
    const page=await (await browser.createBrowserContext()).newPage();await page.setViewport({width:900,height:1000})
    page.on('pageerror',e=>problems.push('pageerror '+e.message))
    await page.goto(server.url,{waitUntil:'load'});await seedFolders(page,[{id:'f0',n:2},{id:'f1',n:0},{id:'f2',n:0}]);const before=await readDb(page)
    // from now on the browser refuses to write the framing (what a full / locked-down localStorage does)
    await page.evaluateOnNewDocument(()=>{const s=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='mt.photoCrop.v1')throw new DOMException('full','QuotaExceededError');return s.call(this,k,v)}})
    await page.reload({waitUntil:'load'});await sleep(900);await page.click('.coverSide');await sleep(1800);await click(page,'.keybed .centerKey');await page.waitForSelector('.studioPlayer',{timeout:8000});await sleep(800)
    await click(page,'.studioPlayer .hub');await page.waitForSelector('.photoPreview[open]');await clickText(page,'.photoPreview .previewActions button','Adjust');await page.waitForSelector('.cropFrame .cropLive');await sleep(400)
    await page.keyboard.press('Tab');await page.focus('.cropStage');await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');await sleep(300)
    await clickText(page,'.photoPreview .previewActions button','Done');await sleep(300);await click(page,'.photoPreview [aria-label="Close picture"]');await sleep(500)
    assert.equal(await lsCrops(page),null,'nothing was written (the browser refused)')
    assert.deepEqual(await readDb(page),before,'the stored photos are exactly as before (same ids, same bytes)')
    assert.ok(await page.$('.studioPlayer'),'the player keeps working')
    assert.deepEqual(problems,[])
  }finally{await browser.close();await server.close()}
})
