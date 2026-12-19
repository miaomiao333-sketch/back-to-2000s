// End-to-end test of the Purikura filter against the REAL production builds (portable file://, hosted root, hosted sub-directory) — not the dev server.
//   npm run test:e2e        builds both flavours, then runs every e2e file
// Representative, not a cartesian product: portrait / landscape / square / 16:5 strip / large picture / a meme-like picture with captions.
// Checks: the FX menu is Original, Flip Phone, Pixelate, Kira Kira, Purikura (no Holographic); Purikura is ONE version (no composition buttons);
// rapid switching ends on the last request; the preview keeps the picture's aspect; the downloaded file has the original's size, is opaque and matches the preview;
// the original file is untouched; the memorial photo (Snapshot) taken with a Purikura picture on the MP3 really contains the filter's pink text and stickers; no console error / failed request.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import {fileURLToPath,pathToFileURL} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function chromePath(){
  const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  const hit=c.find(p=>p&&fs.existsSync(p));if(!hit)throw Error('Chrome not found. Set CHROME=/path/to/chrome');return hit
}
const CRC=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})(),crc32=b=>{let c=0xffffffff;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function png(w,h,pixel){
  const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;for(let x=0;x<w;x++){const [r,g,b]=pixel(x,y);const o=y*(w*3+1)+1+x*3;raw[o]=r;raw[o+1]=g;raw[o+2]=b}}
  const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type),data]);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(td));return Buffer.concat([len,td,crc])}
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
const soft=(x,y,w,h)=>[150+60*Math.sin(x/w*5)|0,130+50*Math.cos(y/h*4)|0,170+40*Math.sin((x+y)/(w+h)*6)|0]
/** [name,w,h,pixel] — smooth gradients (quiet corners); the meme has hard black/white caption bands at the top and bottom */
const PICS=[['portrait',360,540,soft],['landscape',540,360,soft],['square',400,400,soft],['strip',640,200,soft],['large',1600,1000,soft],
  ['meme',540,400,(x,y,w,h)=>{const s=soft(x,y,w,h);return (y<h*.18||y>h*.82)&&((x>>3)+(y>>3))%3===0?[255,255,255]:(y<h*.18||y>h*.82)&&((x>>2)%5===0)?[0,0,0]:s}]]
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex')
function makePictures(dir){return PICS.map(([n,w,h,f])=>{const p=path.join(dir,n+'.png');fs.writeFileSync(p,png(w,h,(x,y)=>f(x,y,w,h)));const file=p,bytes=fs.readFileSync(file);return {name:n,w,h,file,sha:sha256(bytes),size:bytes.length}})}

async function open(browser,url,dl,problems){
  const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:900,height:1000,deviceScaleFactor:1})
  // Chrome reports every download (begin / progress / completed); waitDownload() below waits for THAT event for the download this click started, then reads exactly that file.
  const events=[],cdp=await browser.target().createCDPSession();await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dl,browserContextId:ctx.id,eventsEnabled:true})
  cdp.on('Browser.downloadWillBegin',e=>events.push({t:Date.now(),begin:true,guid:e.guid,name:e.suggestedFilename}));cdp.on('Browser.downloadProgress',e=>events.push({t:Date.now(),guid:e.guid,state:e.state,received:e.receivedBytes,total:e.totalBytes}))
  page.__dl={dir:dl,events}
  page.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))problems.push('HTTP '+r.status()+' '+r.url())})
  page.on('requestfailed',r=>{if(!/favicon/.test(r.url()))problems.push('request failed '+r.url())})
  page.on('pageerror',e=>problems.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))problems.push('console.error '+m.text())})
  await page.goto(url,{waitUntil:'load'});await sleep(1200);return {ctx,page}
}
const clickText=(page,sel,text)=>page.evaluate((sel,text)=>{const e=[...document.querySelectorAll(sel)].find(x=>!text||x.textContent.trim()===text);e?.click();return !!e},sel,text)
async function importAndOpen(page,files){
  await page.click('.coverSide');await sleep(1800)
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')?.click());await sleep(300)
  await clickText(page,'.functionMenu button','Import Photos');await sleep(400)
  await (await page.$('input[type=file]')).uploadFile(...files);await sleep(2500)
  await clickText(page,'button','Done');await sleep(500);await clickText(page,'button','OK');await sleep(1900)
  await clickText(page,'.hub','OK');await sleep(900)            // opens the photo preview of the first picture
}
const setSelect=(page,v)=>page.evaluate(v=>{const s=document.querySelector('.photoPreview select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,String(v));s.dispatchEvent(new Event('change',{bubbles:true}))},v)
const settle=page=>page.waitForFunction(()=>!document.querySelector('.previewImage[aria-busy=true]'),{timeout:90000}).then(()=>sleep(250))
const previewHash=page=>page.evaluate(async()=>{const i=document.querySelector('.previewImage img');const b=await (await fetch(i.src)).blob();const d=await crypto.subtle.digest('SHA-1',await b.arrayBuffer());return {src:i.src.slice(0,5),hash:[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join(''),w:i.naturalWidth,h:i.naturalHeight}})
const pngSize=f=>{const b=fs.readFileSync(f);return [b.readUInt32BE(16),b.readUInt32BE(20)]}
/** The file of the download that a click started: waits for Chrome's own 'completed' event for the first download that began after `after`, then returns its path (its name is Chrome's suggested file name).
 *  Reading "the first .png in the folder" is not safe: after the folder is deleted and recreated, a stale zero-byte file of the PREVIOUS download can reappear there while the new download is still in progress
 *  (seen in a full run: folder = ["square-Purikura.png" (0 B), "square.png.crdownload"]). The integrity assertions below are unchanged. */
async function waitDownload(page,after,ms=60000){const {dir,events}=page.__dl,t0=Date.now()
  while(Date.now()-t0<ms){const b=events.find(e=>e.begin&&e.t>=after);if(b){const d=events.find(e=>e.guid===b.guid&&(e.state==='completed'||e.state==='canceled'));if(d){if(d.state!=='completed')throw Error('download '+d.state+': '+b.name);const f=path.join(dir,b.name);if(!fs.existsSync(f))throw Error('download completed but the file is missing: '+f+' dir: '+JSON.stringify(fs.readdirSync(dir)));return f}}await sleep(50)}
  throw Error('download timeout (no completed event after the click); events: '+JSON.stringify(events.filter(e=>e.t>=after)))}

async function flow(browser,url,pics,problems,{full}){
  const dl=fs.mkdtempSync(path.join(os.tmpdir(),'puri-dl-')),{ctx,page}=await open(browser,url,dl,problems)
  try{
    const results=[]
    for(const pic of full?pics:[pics[0]]){
      await importAndOpen(page,[pic.file])
      await clickText(page,'.photoPreview button','FX');await sleep(300)
      const names=await page.evaluate(()=>[...document.querySelectorAll('.photoPreview select option')].map(o=>o.textContent))
      assert.deepEqual(names,['Original','Flip Phone','Pixelate','Kira Kira','Purikura'],'FX menu')
      await setSelect(page,4);await settle(page)
      assert.equal(await page.evaluate(()=>document.querySelectorAll('.photoPreview .puriStyle,.photoPreview [aria-label="Purikura composition"]').length),0,'no composition buttons: Purikura is a single version')
      const first=await previewHash(page);assert.equal(first.src,'blob:','preview must be the filtered blob')
      assert.ok(Math.abs(first.w/first.h-pic.w/pic.h)<.01,`${pic.name}: aspect changed ${first.w}x${first.h}`)
      assert.ok(Math.max(first.w,first.h)<=960&&Math.max(first.w,first.h)>=Math.min(960,Math.max(pic.w,pic.h))-1,`${pic.name}: preview size ${first.w}x${first.h}`)
      // stable: leaving and coming back (and a burst of quick switches) ends on the same picture; the LAST request wins
      await setSelect(page,3);await settle(page);await setSelect(page,4);await settle(page)
      assert.equal((await previewHash(page)).hash,first.hash,pic.name+': Purikura is not reproducible')
      if(full){await setSelect(page,3);await setSelect(page,1);await setSelect(page,4);await setSelect(page,3);await setSelect(page,4);await settle(page)
        assert.equal((await previewHash(page)).hash,first.hash,pic.name+': stale render after rapid switching')}
      // download at full size
      fs.rmSync(dl,{recursive:true,force:true});fs.mkdirSync(dl)
      const tF=Date.now();await clickText(page,'.photoPreview button','Save Filtered Photo');const out=await waitDownload(page,tF)
      const [dw,dh]=pngSize(out);assert.deepEqual([dw,dh],[pic.w,pic.h],pic.name+': download size')
      const cmp=await page.evaluate(async b64=>{const dlBmp=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob()),i=document.querySelector('.previewImage img'),pw=i.naturalWidth,ph=i.naturalHeight
        const c=(src,w,h)=>{const k=document.createElement('canvas');k.width=w;k.height=h;const g=k.getContext('2d');g.drawImage(src,0,0,w,h);return g.getImageData(0,0,w,h).data}
        const a=c(dlBmp,pw,ph),b=c(i,pw,ph);let s=0,n=0,alphaMin=255;for(let p=0;p<a.length;p+=4){s+=Math.abs(a[p]-b[p])+Math.abs(a[p+1]-b[p+1])+Math.abs(a[p+2]-b[p+2]);n+=3;alphaMin=Math.min(alphaMin,a[p+3])}
        const full=c(dlBmp,dlBmp.width,dlBmp.height);let amin=255;for(let p=3;p<full.length;p+=4)amin=Math.min(amin,full[p]);return {mean:s/n,amin,pw,ph}},fs.readFileSync(out).toString('base64'))
      assert.equal(cmp.amin,255,pic.name+': download is not opaque');assert.ok(cmp.mean<6,`${pic.name}: download differs from preview (mean ${cmp.mean.toFixed(2)})`)
      results.push(`${pic.name} ${pic.w}x${pic.h} preview ${cmp.pw}x${cmp.ph} diff ${cmp.mean.toFixed(2)}`)
      // the original is untouched: "save original" returns the very file that was imported
      fs.rmSync(dl,{recursive:true,force:true});fs.mkdirSync(dl)
      const tO=Date.now();await clickText(page,'.photoPreview button','Save Original');const orig=await waitDownload(page,tO);const got=fs.readFileSync(orig),want=fs.readFileSync(pic.file)
      // the assertion is unchanged (byte-for-byte equality); only the failure message now carries the evidence needed to tell a product bug from a test problem
      assert.ok(got.equals(want),`${pic.name}: original file changed - downloaded "${path.basename(orig)}" ${got.length} B sha256 ${sha256(got)}; imported ${pic.file} ${want.length} B sha256 ${sha256(want)} (fixture sha256 when created: ${pic.sha}, ${pic.size} B); download dir now: ${JSON.stringify(fs.readdirSync(dl))}`)
      await page.evaluate(()=>document.querySelector('.photoPreview button[aria-label="Close picture"]').click());await sleep(700)
      if(full){await page.reload({waitUntil:'load'});await sleep(1500)}   // fresh library for the next picture
    }
    return results
  }finally{await ctx.close()}
}

/** counts the strongly pink pixels (the supplied text/stickers: roughly r>220, 90<g<200, b>140, r-g>50) of a PNG, inside the browser */
const pinkPixels=(page,file)=>page.evaluate(async b64=>{const bm=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob()),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;const g=c.getContext('2d');g.drawImage(bm,0,0)
  const d=g.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>220&&d[i+1]>90&&d[i+1]<200&&d[i+2]>140&&d[i]-d[i+1]>50)n++;return {w:c.width,h:c.height,n}},fs.readFileSync(file).toString('base64'))
async function memorialPhoto(page,dl,ratioIndex){
  fs.rmSync(dl,{recursive:true,force:true});fs.mkdirSync(dl)
  await page.evaluate(()=>{if(!document.querySelector('.snapshotDialog[open]'))document.querySelector('.snapshotTrigger').click()});await sleep(500)
  await page.evaluate(i=>{const s=document.querySelector('.snapshotDialog select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,String(i));s.dispatchEvent(new Event('change',{bubbles:true}))},ratioIndex)
  const tS=Date.now();await clickText(page,'.snapshotDialog button','Save Snapshot');const f=await waitDownload(page,tS)
  await page.evaluate(()=>document.querySelector('.snapshotDialog [aria-label="Close"]')?.click());await sleep(500);return f
}
/** the memorial photo of an MP3 showing a Purikura picture must contain the filter (pink text / stickers), unlike the same MP3 without the filter */
async function memorialFlow(browser,url,pics,problems){
  const dl=fs.mkdtempSync(path.join(os.tmpdir(),'puri-snap-')),{ctx,page}=await open(browser,url,dl,problems)
  try{
    const pic=pics.find(p=>p.name==='landscape')
    await importAndOpen(page,[pic.file])
    const close=async()=>{await page.evaluate(()=>document.querySelector('.photoPreview button[aria-label="Close picture"]').click());await sleep(900)}
    await close();const plain=await pinkPixels(page,await memorialPhoto(page,dl,2))                  // MP3 with the unfiltered picture
    await clickText(page,'.hub','OK');await sleep(900);await clickText(page,'.photoPreview button','FX');await sleep(300)
    await setSelect(page,4);await settle(page);await close()
    const shot=await memorialPhoto(page,dl,2);if(process.env.E2E_KEEP){fs.mkdirSync(process.env.E2E_KEEP,{recursive:true});fs.copyFileSync(shot,path.join(process.env.E2E_KEEP,'memorial-purikura.png'))}
    const filtered=await pinkPixels(page,shot)
    assert.deepEqual([filtered.w,filtered.h],[plain.w,plain.h],'memorial photo size');assert.ok(filtered.w===1080&&filtered.h===1080)
    assert.ok(filtered.n>plain.n+250,`memorial photo does not show the Purikura text/stickers (pink pixels ${plain.n} -> ${filtered.n})`)
    return `memorial photo 1080x1080: pink pixels ${plain.n} -> ${filtered.n} with Purikura`
  }finally{await ctx.close()}
}

test('Purikura in the portable file, the hosted root and a hosted sub-directory',{timeout:25*60*1000},async t=>{
  for(const d of ['dist/index.html','dist-web/index.html'])assert.ok(fs.existsSync(path.join(root,d)),d+' is missing — run "npm run test:e2e"')
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'puri-e2e-')),pics=makePictures(tmp)
  const rootServer=await serve(path.join(root,'dist-web'),'/'),subServer=await serve(path.join(root,'dist-web'),'/back-to-2000s/')
  const browser=await puppeteer.launch({executablePath:chromePath(),headless:true});const problems=[]
  try{
    for(const [name,url,full] of [['hosted, site root',rootServer.url,true],['portable (file://)',pathToFileURL(path.join(root,'dist','index.html')).href,false],['hosted, sub-directory',subServer.url,false]])
      await t.test(name,{timeout:12*60*1000},async()=>{const r=await flow(browser,url,pics,problems,{full});console.log(name+':\n  '+r.join('\n  '))})
    for(const [name,url] of [['hosted, site root',rootServer.url],['portable (file://)',pathToFileURL(path.join(root,'dist','index.html')).href]])
      await t.test('memorial photo with a Purikura picture — '+name,{timeout:6*60*1000},async()=>{console.log(await memorialFlow(browser,url,pics,problems))})
  }finally{await browser.close();await rootServer.close();await subServer.close()}
  assert.deepEqual(problems,[],'console errors / failed requests:\n'+problems.join('\n'))
})
