// The device body is ALWAYS centred on the viewport; a charm never moves it (it used to push the body ~29 px right); charms stay fully inside the screen; the open phone shows every key without scrolling;
// the signature and Snapshot never sit on a device. Narrow phones 360-430 px, several heights, every charm, closed / open phone and MP3; plus an emulated edge-to-edge system (safe-area insets) for the installed-PWA case.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p))
const PHONE=[null,'amethyst','cherry','bear','gyaru'],MP3=[null,'star','gyaru','cherry','bear','beads']
const store=(device,kind)=>kind?JSON.stringify({hue:0,ring:0,charm:true,charmType:kind==='star'||kind==='amethyst'?undefined:kind,stickers:[],defaults:16}):null
async function measure(page){
  return page.evaluate(()=>{
    const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}}
    const body=[...document.querySelectorAll('.handset,.studioPlayer')].find(e=>e.getBoundingClientRect().width>0&&!e.closest('[data-warm-up]'))
    const keys=[...document.querySelectorAll('.handset:not([data-warm-up]) .keybed button, .studioPlayer .scrollRing button')].filter(b=>b.getBoundingClientRect().width>0).map(R)
    return {vw:innerWidth,vh:innerHeight,body:R(body),charm:R([...document.querySelectorAll('.tether img')].find(i=>!i.closest('[data-warm-up]'))),sig:R(document.querySelector('.akiSignature')),snap:R(document.querySelector('.snapshotTrigger')),keys,inside:R(document.querySelector('.insideSide')),sx:scrollX}})
}
const ov=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t))
function check(m,label,{insets={top:0,bottom:0},state}){
  const cx=(m.body.l+m.body.r)/2;assert.ok(Math.abs(cx-m.vw/2)<=1.5,`${label}: body is not centred (centre ${cx.toFixed(1)}, viewport centre ${m.vw/2})`)
  if(m.charm){assert.ok(m.charm.l>=1&&m.charm.r<=m.vw-1,`${label}: charm outside the screen ${JSON.stringify(m.charm)}`)}
  assert.ok(ov(m.body,m.sig)<=60,`${label}: the signature sits on the device (${Math.round(ov(m.body,m.sig))} px²)`)   // <= 60 px²: the rounded corner of the device box, not painted pixels
  if(m.snap)assert.ok(ov(m.body,m.snap)===0,`${label}: Snapshot sits on the device`)
  if(state!=='open')assert.ok(m.body.b<=m.vh-insets.bottom-50,`${label}: the bottom 56 px band is not clear ${m.vh-m.body.b}`)
  if(state==='open'){assert.ok(m.keys.length>=12,label+': keys found '+m.keys.length)
    for(const k of m.keys)assert.ok(k.l>=0&&k.r<=m.vw&&k.t>=insets.top&&k.b<=m.vh-insets.bottom,`${label}: a key is outside the screen ${JSON.stringify(k)} (viewport ${m.vw}x${m.vh})`)}
  assert.equal(m.sx,0,label+': no sideways scroll')
}
async function run(br,site,jobs,conc=4){
  let i=0,fail=null;await Promise.all(Array.from({length:conc},async()=>{while(i<jobs.length&&!fail){const j=jobs[i++];try{await j(br,site)}catch(e){fail??=e}}}));if(fail)throw fail
}
async function scenario(br,site,{w,h,device,kind,state,insets}){
  const page=await (await br.createBrowserContext()).newPage();try{
    await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true})
    if(insets)await (await page.createCDPSession()).send('Emulation.setSafeAreaInsetsOverride',{insets:{top:insets.top,bottom:insets.bottom,left:0,right:0}})
    const v=store(device,kind);if(v)await page.evaluateOnNewDocument((d,v)=>localStorage.setItem('mt.style.'+d,v),device==='mp3'?'mp3':'phone',v)
    await page.goto(site.url,{waitUntil:'load'});await sleep(700)
    if(state!=='closed'){await page.click('.coverSide');await sleep(1700)}
    if(device==='mp3'){await page.evaluate(()=>document.querySelector('.centerKey').click());await sleep(1900)}
    check(await measure(page),`${w}x${h} ${device}/${state} charm=${kind??'none'}${insets?' (edge-to-edge insets)':''}`,{insets:insets??{top:0,bottom:0},state})
  }finally{await page.browserContext().close()}
}
const WIDTHS=[360,375,390,414,430]
test('body centred, charm inside, keys visible: 5 widths x 2 heights x closed/open phone/MP3 x all charms',{timeout:20*60*1000},async()=>{
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{const jobs=[]
    for(const w of WIDTHS)for(const h of [667,780]){
      for(const kind of PHONE){jobs.push(()=>scenario(br,site,{w,h,device:'phone',kind,state:'closed'}));jobs.push(()=>scenario(br,site,{w,h,device:'phone',kind,state:'open'}))}
      for(const kind of MP3)jobs.push(()=>scenario(br,site,{w,h,device:'mp3',kind,state:'mp3'}))}
    await run(br,site,jobs)
  }finally{await br.close();await site.close()}
})
test('adding a charm does not move the body at all (centre identical with and without, 360 and 390 px)',{timeout:10*60*1000},async()=>{
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{for(const w of [360,390])for(const [device,state,kinds] of [['phone','closed',PHONE],['phone','open',PHONE],['mp3','mp3',MP3]]){
    const centres=[];for(const kind of kinds){const page=await (await br.createBrowserContext()).newPage();await page.setViewport({width:w,height:780,isMobile:true,hasTouch:true})
      const v=store(device,kind);if(v)await page.evaluateOnNewDocument((d,v)=>localStorage.setItem('mt.style.'+d,v),device==='mp3'?'mp3':'phone',v)
      await page.goto(site.url,{waitUntil:'load'});await sleep(700);if(state!=='closed'){await page.click('.coverSide');await sleep(1700)};if(device==='mp3'){await page.evaluate(()=>document.querySelector('.centerKey').click());await sleep(1900)}
      const m=await measure(page);centres.push([kind,(m.body.l+m.body.r)/2]);await page.browserContext().close()}
    const base=centres[0][1];for(const [kind,c] of centres)assert.ok(Math.abs(c-base)<=1,`${w}px ${device}/${state}: centre moved with charm ${kind}: ${c} vs ${base}`)}
  }finally{await br.close();await site.close()}
})
test('installed-PWA case: with edge-to-edge system insets (top 36 / bottom 30) the body stays centred and everything is inside the safe area',{timeout:12*60*1000},async()=>{
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{const jobs=[]
    for(const w of [360,390,430])for(const kind of [null,'gyaru']){
      jobs.push(()=>scenario(br,site,{w,h:780,device:'phone',kind,state:'closed',insets:{top:36,bottom:30}}))
      jobs.push(()=>scenario(br,site,{w,h:780,device:'phone',kind,state:'open',insets:{top:36,bottom:30}}))
      jobs.push(()=>scenario(br,site,{w,h:780,device:'mp3',kind,state:'mp3',insets:{top:36,bottom:30}}))}
    await run(br,site,jobs)
  }finally{await br.close();await site.close()}
})
