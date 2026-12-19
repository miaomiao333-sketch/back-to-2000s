// End-to-end test of the snapshot (Snapshot) feature against the REAL production builds — not the Vite dev server.
//
//   npm run test:e2e            builds both flavours, then runs this file (about 4-6 minutes)
//   CHROME=/path/to/chrome ...  if Chrome is not in a standard location
//   E2E_KEEP=some/dir ...       also keep every downloaded snapshot PNG there (for looking at failures)
//
// A representative set, deliberately NOT a cartesian product:
//   1. hosted build at the site root ......... 3 device states x 4 ratios (9:16, 4:5, 1:1, 16:9)
//   2. portable single file (file://) ........ 3 device states, 1:1
//   3. hosted build in /back-to-2000s/ ....... 3 device states, 16:9
//   4. the other five backgrounds + a custom body colour ... once each (open phone, 1:1, hosted root); two more closed phones with other colours / backgrounds
//   4b. closed-phone regression: a snapshot taken WHILE the invisible idle warm-up copy of the handset exists (first ~3 s after load) must equal one taken after it is gone
//   5. failure path: an asset that 404s shows the error message and the next snapshot still works
// The seeded decoration covers rotated gems of all six shapes, a charm and a background; the MP3 shows a Kira-Kira-filtered picture.
// Every downloaded PNG is decoded and checked (size, not blank, background painted, no missing artwork versus the same shot from another target).
// Test pictures are generated here; no personal photos are used. Every step has a timeout, so a failure is reported instead of waiting forever.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import {fileURLToPath,pathToFileURL} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..')
const RATIOS=[[1080,1920],[1080,1350],[1080,1080],[1920,1080]]   // 9:16, 4:5, 1:1, 16:9 — same order as the dialog's options
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

function chromePath(){
  const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean)
  const hit=c.find(p=>fs.existsSync(p));if(!hit)throw Error('Chrome not found. Set CHROME=/path/to/chrome')
  return hit
}
function crcTable(){const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t}
const CRC=crcTable(),crc32=b=>{let c=0xffffffff;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
/** Minimal PNG encoder (RGB) so the tests need no image library and no personal photos. */
function png(w,h,pixel){
  const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;for(let x=0;x<w;x++){const [r,g,b]=pixel(x,y);const o=y*(w*3+1)+1+x*3;raw[o]=r;raw[o+1]=g;raw[o+2]=b}}
  const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type),data]);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(td));return Buffer.concat([len,td,crc])}
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=2
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
function testPictures(dir){
  const spec=[['portrait',360,540,(x,y)=>[60+x*.5|0,120+y*.2|0,200-y*.25|0]],['landscape',540,360,(x,y)=>[230-x*.2|0,90+y*.4|0,60+x*.35|0]],['square',400,400,(x,y)=>[(x*255/400)|0,(y*255/400)|0,((x+y)*255/800)|0]]]
  return spec.map(([n,w,h,f])=>{const p=path.join(dir,n+'.png');fs.writeFileSync(p,png(w,h,(x,y)=>{const c=f(x,y);return (Math.floor(x/40)+Math.floor(y/40))%2?c:c.map(v=>Math.min(255,v+40))}));return p})
}

// ---- seeded decoration: all six gems (rotated), a charm, a background -------------------------------------------------------------------------------------
const types=['水鑽','橢圓鑽','愛心','蝴蝶結','水滴','馬眼鑽']
const gems=side=>types.map((t,i)=>({id:'e2e-'+side+i,type:t,color:(i*3)%8,x:18+(i%3)*32,y:(side==='cover'?20:12)+Math.floor(i/3)*24,size:9,side,rot:i%2?35+i*20:0}))
const seed=(theme,paint)=>({
  'mt.background.v1':{version:1,sync:true,phone:theme,mp3:theme},
  'mt.style.phone':{hue:0,ring:0,charm:true,charmType:'gyaru',defaults:99,bezel:false,stickers:[...gems('cover'),...gems('inside')],...(paint?{paint:paint.phone}:{})},
  'mt.style.mp3':{hue:0,ring:0,charm:true,charmType:'gyaru',defaults:99,stickers:gems('inside'),...(paint?{paint:paint.mp3}:{})},
})
const customPaint={phone:{shell:'#E85AA0',panel:'#C94A86',plate:'#C94A86',caps:'#C94A86',dial:'#F7B2D3',hub:'#FFE3F0',hinge:'#E85AA0'},mp3:{shell:'#6A3FC8',bezel:'#4B2A95',dial:'#4B2A95',rim:'#DCCBFF',hub:'#6A3FC8'}}
const ALL_STATES=['closed phone','open phone','MP3 with filtered picture']
const OTHER_THEMES=['paper','dreamcore-desktop','old-web-cute','neo-digital-dream','black']
const heisei={name:'heisei-pop',theme:'heisei-pop'}
// [target index (0 portable, 1 hosted root, 2 hosted sub-directory), variant, states, ratio indexes]
const PLAN=[
  [1,heisei,ALL_STATES,[0,1,2,3]],
  [0,heisei,ALL_STATES,[2]],
  [2,heisei,ALL_STATES,[3]],
  ...OTHER_THEMES.map(th=>[1,{name:th,theme:th},['open phone'],[2]]),
  [1,{name:'heisei-pop + custom body colour',theme:'heisei-pop',paint:customPaint},['open phone'],[2]],
  [1,{name:'neo-digital-dream + custom body colour',theme:'neo-digital-dream',paint:customPaint},['closed phone'],[1]],
  [1,{name:'old-web-cute (default silver)',theme:'old-web-cute'},['closed phone'],[0]],
]

// ---- helpers -------------------------------------------------------------------------------------------------------------------------------------------
async function newSession(browser,url,downloadDir,variant,pics,problems){
  const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:900,height:1000,deviceScaleFactor:1})
  const cdp=await page.createCDPSession();await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloadDir,browserContextId:ctx.id})
  page.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url())&&!page.__expect404)problems.push('HTTP '+r.status()+' '+r.url())})
  page.on('requestfailed',r=>{if(!/favicon/.test(r.url())&&!page.__expect404)problems.push('request failed '+r.url())})
  page.on('pageerror',e=>problems.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text())&&!page.__expect404)problems.push('console.error '+m.text())})
  await page.goto(url,{waitUntil:'load'})
  await page.evaluate(s=>{for(const [k,v] of Object.entries(s))localStorage.setItem(k,JSON.stringify(v))},seed(variant.theme,variant.paint));await page.reload({waitUntil:'load'});await sleep(1000)
  return {ctx,page,pics}
}
const clickText=(page,sel,text)=>page.evaluate((sel,text)=>{const e=[...document.querySelectorAll(sel)].find(x=>!text||x.textContent.trim()===text);e?.click();return !!e},sel,text)
async function toOpenPhone(page){await page.click('.coverSide');await sleep(1800)}
async function toMp3WithFilter(page,pics){
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Menu')?.click());await sleep(300)
  await clickText(page,'.functionMenu button','Import Photos');await sleep(400)
  await (await page.$('input[type=file]')).uploadFile(...pics);await sleep(2500)
  await clickText(page,'button','Done');await sleep(500);await clickText(page,'button','OK');await sleep(1900)
  // apply the Kira Kira filter to the picture shown on the MP3 (open the preview, FX, choose the filter, close)
  await clickText(page,'.hub','OK');await sleep(900);await clickText(page,'.photoPreview button','FX');await sleep(300)
  await page.evaluate(()=>{const s=document.querySelector('.photoPreview select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'3');s.dispatchEvent(new Event('change',{bubbles:true}))})
  await sleep(100);await page.waitForFunction(()=>!document.querySelector('.previewImage[aria-busy=true]'),{timeout:60000});await sleep(300)
  await page.evaluate(()=>document.querySelector('.photoPreview button[aria-label="Close picture"]').click());await sleep(700)
}
async function snapshot(page,dir,ratioIndex){
  for(const f of fs.readdirSync(dir))fs.rmSync(path.join(dir,f),{force:true})
  await page.evaluate(()=>{if(!document.querySelector('.snapshotDialog[open]'))document.querySelector('.snapshotTrigger').click()});await sleep(400)
  await page.evaluate(i=>{const s=document.querySelector('.snapshotDialog select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,String(i));s.dispatchEvent(new Event('change',{bubbles:true}))},ratioIndex)
  await clickText(page,'.snapshotDialog button','Save Snapshot')
  for(let i=0;i<80;i++){
    await sleep(400)
    const done=fs.readdirSync(dir).find(f=>f.endsWith('.png'));if(done)return path.join(dir,done)
    const err=await page.evaluate(()=>document.querySelector('.snapshotDialog [role=alert]')?.textContent||'');if(err)return {error:err}
  }
  return {error:'timeout'}
}
async function closeSnapshot(page){await page.evaluate(()=>document.querySelector('.snapshotDialog [aria-label="Close"]')?.click());await sleep(400)}
/** Decode a PNG inside the browser: returns {w,h,std,corner:[r,g,b],small:base64 RGBA at 1/8 scale} */
async function analyse(page,file){
  const b64=fs.readFileSync(file).toString('base64')
  return page.evaluate(async b64=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),bmp=await createImageBitmap(new Blob([bin],{type:'image/png'}))
    const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const g=c.getContext('2d');g.drawImage(bmp,0,0)
    const sw=Math.round(bmp.width/8),sh=Math.round(bmp.height/8),s=document.createElement('canvas');s.width=sw;s.height=sh;const sg=s.getContext('2d');sg.drawImage(bmp,0,0,sw,sh)
    const d=sg.getImageData(0,0,sw,sh).data;let sum=0,sq=0,n=0;for(let i=0;i<d.length;i+=4){const l=.299*d[i]+.587*d[i+1]+.114*d[i+2];sum+=l;sq+=l*l;n++}
    const m=sum/n,std=Math.sqrt(sq/n-m*m);const k=Math.max(2,Math.round(sw*.06));let cr=0,cg=0,cb=0,cn=0
    for(const [x0,y0] of [[0,0],[sw-k,0],[0,sh-k],[sw-k,sh-k]])for(let y=y0;y<y0+k;y++)for(let x=x0;x<x0+k;x++){const o=(y*sw+x)*4;cr+=d[o];cg+=d[o+1];cb+=d[o+2];cn++}
    let bin2='';const u8=new Uint8Array(d.buffer);for(let i=0;i<u8.length;i+=8192)bin2+=String.fromCharCode(...u8.subarray(i,i+8192))
    return {w:bmp.width,h:bmp.height,std,corner:[cr/cn,cg/cn,cb/cn],small:btoa(bin2),sw,sh}
  },b64)
}
const diff=(a,b)=>{const x=Buffer.from(a.small,'base64'),y=Buffer.from(b.small,'base64');let sum=0,big=0,n=x.length/4;for(let i=0;i<x.length;i+=4){const dd=(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]))/3;sum+=dd;if(dd>40)big++}return {mean:sum/n,bigFraction:big/n}}

// ---- the test ----------------------------------------------------------------------------------------------------------------------------------------
test('snapshot works in the portable file, the hosted build at the root, and the hosted build in a sub-directory',{timeout:20*60*1000},async t=>{
  for(const d of ['dist/index.html','dist-web/index.html'])assert.ok(fs.existsSync(path.join(root,d)),d+' is missing — run "npm run test:e2e" (it builds first) or build both flavours')
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'b2000-e2e-')),pics=testPictures(tmp)
  const rootServer=await serve(path.join(root,'dist-web'),'/'),subServer=await serve(path.join(root,'dist-web'),'/back-to-2000s/')
  const targets=[['portable (file://)',pathToFileURL(path.join(root,'dist','index.html')).href],['hosted, site root',rootServer.url],['hosted, sub-directory /back-to-2000s/',subServer.url]]
  const browser=await puppeteer.launch({executablePath:chromePath(),headless:true});const problems=[],reference=new Map(),stats=[]
  try{
    for(const [ti,variant,states,ratios] of PLAN){
      const [targetName,url]=targets[ti]
      await t.test(targetName+' — '+variant.name+' — '+states.length+' state(s) x '+ratios.length+' ratio(s)',{timeout:4*60*1000},async()=>{
        const dl=fs.mkdtempSync(path.join(tmp,'dl-')),{ctx,page}=await newSession(browser,url,dl,variant,pics,problems)
        try{
          for(const state of ALL_STATES){
            if(state==='open phone')await toOpenPhone(page)
            if(state==='MP3 with filtered picture')await toMp3WithFilter(page,pics)
            if(!states.includes(state))continue
            for(const r of ratios){
              const out=await snapshot(page,dl,r);const label=`${targetName} | ${variant.name} | ${state} | ${RATIOS[r].join('x')}`
              assert.equal(typeof out,'string','snapshot failed: '+(out.error??'')+' — '+label)
              if(process.env.E2E_KEEP){fs.mkdirSync(process.env.E2E_KEEP,{recursive:true});fs.copyFileSync(out,path.join(process.env.E2E_KEEP,label.replace(/[^\w.-]+/g,'_')+'.png'))}   // E2E_KEEP=dir keeps every downloaded snapshot for inspection
              const a=await analyse(page,out);assert.deepEqual([a.w,a.h],RATIOS[r],'wrong size: '+label);assert.ok(a.std>18,'looks blank (std '+a.std.toFixed(1)+'): '+label)
              if(variant.theme==='heisei-pop')assert.ok(a.corner[0]>a.corner[1]+20,'background not painted (corner '+a.corner.map(Math.round)+'): '+label)
              const key=[variant.name,state,RATIOS[r].join('x')].join('|')
              if(!reference.has(key))reference.set(key,{a,from:targetName})
              else{const d=diff(reference.get(key).a,a);stats.push(d.mean);assert.ok(d.mean<5&&d.bigFraction<.04,`differs from ${reference.get(key).from} (mean ${d.mean.toFixed(2)}, big ${(d.bigFraction*100).toFixed(2)}%): `+label)}
            }
            await closeSnapshot(page)
          }
        }finally{await ctx.close()}
      })
    }
    for(const ti of [0,1,2]){
      await t.test('closed phone: a snapshot taken during the idle warm-up window shows no stray inside panel — '+targets[ti][0],{timeout:3*60*1000},async()=>{
        const dl=fs.mkdtempSync(path.join(tmp,'dl-')),{ctx,page}=await newSession(browser,targets[ti][1],dl,heisei,pics,problems)
        try{
          let seen=false;for(let i=0;i<100&&!seen;i++){seen=await page.evaluate(()=>!!document.querySelector('body > .handset[data-warm-up]'));if(!seen)await sleep(100)}
          assert.ok(seen,'the warm-up copy never appeared, so this test would not exercise the bug')
          const during=await snapshot(page,dl,2);assert.equal(typeof during,'string','snapshot failed: '+(during.error??''))
          const A=await analyse(page,during)
          for(let i=0;i<100&&await page.evaluate(()=>!!document.querySelector('body > .handset[data-warm-up]'));i++)await sleep(100)
          await sleep(500);const after=await snapshot(page,dl,2);assert.equal(typeof after,'string','snapshot failed: '+(after.error??''))
          const B=await analyse(page,after);const d=diff(A,B)
          // the cover face is picked at random on load and differs by a sliver of pixels; the stray inside panel differs by a large frame all around the phone
          assert.ok(d.mean<2&&d.bigFraction<.02,`snapshot taken during warm-up differs from the clean one (mean ${d.mean.toFixed(2)}, big ${(d.bigFraction*100).toFixed(2)}%) — ${targets[ti][0]}`)
        }finally{await ctx.close()}
      })
    }
    await t.test('failure path: a missing asset shows the error, and the next snapshot still works (hosted, sub-directory)',{timeout:5*60*1000},async()=>{
      const dl=fs.mkdtempSync(path.join(tmp,'dl-')),{ctx,page}=await newSession(browser,subServer.url,dl,heisei,pics,problems)
      try{
        await page.setCacheEnabled(false);await page.setRequestInterception(true)
        let block=true;page.on('request',req=>{if(block&&/\/assets\/.*shell.*\.webp/.test(req.url())&&req.resourceType()==='fetch')req.respond({status:404,body:'gone'});else req.continue()})
        page.__expect404=true
        const bad=await snapshot(page,dl,2);assert.ok(typeof bad==='object'&&/Could not create/.test(bad.error),'expected the error message, got '+JSON.stringify(bad))
        const enabled=await page.evaluate(()=>![...document.querySelectorAll('.snapshotDialog button')].some(b=>b.textContent.includes('Save Snapshot')&&b.disabled));assert.ok(enabled,'save button stays disabled after a failure')
        block=false;page.__expect404=false
        const good=await snapshot(page,dl,2);assert.equal(typeof good,'string','snapshot should work again after the failure: '+JSON.stringify(good))
        const a=await analyse(page,good);assert.deepEqual([a.w,a.h],[1080,1080])
      }finally{await ctx.close()}
    })
  }finally{await browser.close();await rootServer.close();await subServer.close();fs.rmSync(tmp,{recursive:true,force:true})}
  assert.deepEqual(problems,[],'network / console problems:\n'+problems.join('\n'))
  console.log(`# snapshots compared across targets: ${stats.length}, worst mean difference ${Math.max(0,...stats).toFixed(2)} (0-255)`)
})
