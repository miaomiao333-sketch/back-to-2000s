// Aki signature (bottom-left logo): small, same picture and shape, still a real Credits button with a generous touch area; Snapshot export untouched.
// Against the REAL hosted build (dist-web, or MT_DIST_WEB=<dir>). MT_SHOTS=<dir> keeps a bottom-left crop per background (overview) and the Pink Webcore pages.
// MT_BEFORE_WEB=<dir> (optional) = a build from before the change; its Snapshot export must be pixel-identical to the new build's.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const dist=process.env.MT_DIST_WEB?path.resolve(process.env.MT_DIST_WEB):path.join(root,'dist-web'),before=process.env.MT_BEFORE_WEB?path.resolve(process.env.MT_BEFORE_WEB):'',shots=process.env.MT_SHOTS?path.resolve(process.env.MT_SHOTS):'';if(shots)fs.mkdirSync(shots,{recursive:true})
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw Error('Chrome not found. Set CHROME=/path/to/chrome');return h}
const THEMES=['paper','dreamcore-desktop','old-web-cute','neo-digital-dream','heisei-pop','zen','pink-webcore','black']
const VIEWS={desktop:{width:1280,height:800},phone:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true},landscape:{width:844,height:390,deviceScaleFactor:2,isMobile:true,hasTouch:true}}
async function load(browser,url,theme,vp){
  const page=await (await browser.createBrowserContext()).newPage();await page.setViewport(vp)
  await page.evaluateOnNewDocument(t=>{try{localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:t,mp3:t}))}catch{}},theme)
  await page.goto(url,{waitUntil:'load'});await page.waitForSelector('.akiSignature img');await page.evaluate(()=>document.querySelector('.akiSignature img').decode());await sleep(1200);return page   // the logo must be decoded before it is measured (an unloaded <img> is 0 px tall; seen once when the whole suite ran in parallel)
}
const logoBox=page=>page.evaluate(()=>{const i=document.querySelector('.akiSignature img').getBoundingClientRect(),b=document.querySelector('.akiSignature').getBoundingClientRect();return {x:i.x,y:i.y,w:i.width,h:i.height,bx:b.x,by:b.y,bw:b.width,bh:b.height,vh:innerHeight,vw:innerWidth}})

test('logo is ~21 px tall, undistorted, in the bottom-left corner, with a 44 px+ touch area - on every background, desktop / phone / landscape',{timeout:5*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true})
  try{
    for(const [view,vp] of Object.entries(VIEWS))for(const theme of THEMES){
      const page=await load(browser,server.url,theme,vp),b=await logoBox(page),tag=theme+'/'+view
      assert.ok(b.h>=17.5&&b.h<=22.5,tag+': visible height '+b.h.toFixed(1)+' px');assert.ok(Math.abs(b.w/b.h-360/189)<.03,tag+': shape kept ('+(b.w/b.h).toFixed(3)+')')
      assert.ok(b.bh>=44&&b.bw>=44,tag+': touch area '+b.bw.toFixed(0)+'x'+b.bh.toFixed(0));assert.ok(b.bx>=-3&&b.by+b.bh<=b.vh+0.5,tag+': touch area stays on screen')
      assert.ok(b.x<b.vw/3&&b.y>b.vh*.6,tag+': still bottom-left ('+Math.round(b.x)+','+Math.round(b.y)+')')
      const st=await page.evaluate(()=>{const i=document.querySelector('.akiSignature img');return {op:getComputedStyle(i).opacity,src:i.currentSrc.split('/').pop()}});assert.equal(st.op,'1',tag+': opacity untouched');assert.match(st.src,/aki-logo/)
      if(shots&&view==='desktop'&&vp.width)await page.screenshot({path:path.join(shots,'40-logo-'+theme+'.png'),clip:{x:0,y:Math.max(0,b.vh-150),width:360,height:150}})
      if(shots&&theme==='pink-webcore')await page.screenshot({path:path.join(shots,'41-pink-webcore-'+view+'-after.png')})
      await page.close()
    }
  }finally{await browser.close();await server.close()}
})

test('logo is still the Credits button: mouse, touch-area edge, keyboard; labels kept',{timeout:2*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true})
  try{
    const page=await load(browser,server.url,'pink-webcore',VIEWS.phone),b=await logoBox(page)
    const btn=await page.$eval('.akiSignature',e=>({tag:e.tagName,label:e.getAttribute('aria-label'),title:e.title}));assert.deepEqual(btn,{tag:'BUTTON',label:'Credits (powered by Aki)',title:'Credits'})
    // tap in the transparent margin around the visible logo (outside the image, inside the button)
    const edge={x:b.bx+2,y:b.by+b.bh/2};assert.ok(edge.x<b.x-1,'that point is outside the visible logo')
    await page.touchscreen.tap(edge.x,edge.y);await page.waitForSelector('.creditsDialog[open]',{timeout:5000});if(shots)await page.screenshot({path:path.join(shots,'42-credits-open.png')})
    await page.keyboard.press('Escape');await sleep(500);assert.equal(await page.$('.creditsDialog[open]'),null)
    await page.focus('.akiSignature');await page.keyboard.press('Enter');await page.waitForSelector('.creditsDialog[open]',{timeout:5000})
    const focus=await page.evaluate(()=>1);void focus
    await page.close()
    const d=await load(browser,server.url,'paper',VIEWS.desktop);await d.click('.akiSignature img');await d.waitForSelector('.creditsDialog[open]',{timeout:5000})
  }finally{await browser.close();await server.close()}
})

test('Snapshot export does not change: pixel-identical to the build from before the logo change',{timeout:4*60*1000,skip:!before&&'set MT_BEFORE_WEB to compare'},async()=>{
  const browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),out=[]
  try{
    for(const dir of [before,dist]){
      const server=await serve(dir,'/');let dl=''   // the server and the temp folder are always released, even when a step fails (an open server would keep the whole test run from ending)
      try{
      const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:1280,height:800})
      await page.evaluateOnNewDocument(()=>{try{localStorage.setItem('mt.background.v1',JSON.stringify({version:1,sync:true,phone:'paper',mp3:'paper'}))}catch{}})
      dl=fs.mkdtempSync(path.join(os.tmpdir(),'b2000-logo-dl-'));const cdp=await page.createCDPSession();await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dl,browserContextId:ctx.id})
      await page.goto(server.url,{waitUntil:'load'});await sleep(3500)   // let the idle warm-up copy of the handset go
      await page.evaluate(()=>document.querySelector('.snapshotTrigger').click());await page.waitForSelector('.snapshotDialog[open]');await sleep(500)
      await page.evaluate(()=>[...document.querySelectorAll('.snapshotDialog button')].find(b=>b.textContent.trim()==='Save Snapshot').click())
      let f;for(let i=0;i<240&&!f;i++){await sleep(250);const l=fs.readdirSync(dl).filter(n=>!/crdownload$/.test(n));if(l.length){await sleep(400);f=path.join(dl,l[0])}}
      assert.ok(f,'snapshot downloaded');out.push(fs.readFileSync(f));if(shots)fs.copyFileSync(f,path.join(shots,'43-snapshot-'+(dir===before?'before':'after')+'-logo-change.png'))
      await page.close()
      }finally{await server.close();if(dl)fs.rmSync(dl,{recursive:true,force:true})}
    }
    // The Snapshot has a small animated patch of its own (two runs of the SAME old build differ there by ~14k px, in the middle of the device), so "pixel-identical" would be a flaky claim.
    // What matters here: the signature corner is identical, and nothing else moved (differences stay inside the known small patch).
    const r=await (async()=>{const p=await browser.newPage();const r=await p.evaluate(async(a,b)=>{const load=async s=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return {w:c.width,h:c.height,d:g.getImageData(0,0,c.width,c.height).data}}
      const x=await load(a),y=await load(b);if(x.w!==y.w||x.h!==y.h)return {size:false};let corner=0,other=0,minX=1e9,maxX=-1,minY=1e9,maxY=-1
      for(let k=0;k<x.d.length;k+=4){if(Math.abs(x.d[k]-y.d[k])+Math.abs(x.d[k+1]-y.d[k+1])+Math.abs(x.d[k+2]-y.d[k+2])<=12)continue;const px=(k/4)%x.w,py=Math.floor(k/4/x.w);if(px<x.w*.3&&py>x.h*.85)corner++;else{other++;minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py)}}
      return {size:true,corner,other,box:[minX,minY,maxX,maxY],w:x.w,h:x.h}},out[0].toString('base64'),out[1].toString('base64'));await p.close();return r})()
    console.log('snapshot before/after logo change:',JSON.stringify(r))
    assert.ok(r.size,'same export size');assert.equal(r.corner,0,'the signature corner of the Snapshot is pixel-identical')
    assert.ok(r.other===0||(r.box[0]>r.w*.3&&r.box[2]<r.w*.7&&r.box[1]>r.h*.35&&r.box[3]<r.h*.65),'any other difference is only the small animated patch in the middle of the device: '+JSON.stringify(r.box))
  }finally{await browser.close()}
})
