// Charms: every charm must be really VISIBLE (pixels change when it is hidden), not merely present in the DOM or inside the viewport — in the Customize live preview AND after Save.
// Regression for: closed phone + Gyaru + Customize showed the choice as selected but no charm until Save (the charm was anchored far above the screen).
// Covers all four phone charms (Drop Charm, Cherry, Bear, Gyaru) on the closed phone, the open phone, and the MP3 charms; live switching, toggle-off, Undo, Cancel, Save, reload; desktop and 390 px.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p))
const clickText=(page,sel,text)=>page.evaluate((sel,text)=>{const e=[...document.querySelectorAll(sel)].find(x=>x.textContent.trim().endsWith(text));e?.click();return !!e},sel,text)
// Known, harmless, older than this hotfix and unrelated to charms: LcdName's ResizeObserver redraws a folder-name canvas that is hidden (0 px high) while the lid closes/opens in Customize
const KNOWN_LCD_NOISE=/getImageData/
const KINDS=[['Drop Charm','amethyst'],['Cherry','cherry'],['Bear','bear'],['Gyaru','gyaru']]
/** null = no charm in the page; otherwise {kind, visible}. Visible = the pixels under the charm differ when the charm is hidden. */
async function charm(page){
  const info=await page.evaluate(()=>{const all=[...document.querySelectorAll('.tether')].filter(x=>!x.closest('[data-warm-up]'));if(!all.length)return null;   // main.tsx keeps an invisible throw-away copy of the phone for ~1.5 s after load (warmUp.ts): not a charm
  const t=all[0],img=t.querySelector('img'),r=img.getBoundingClientRect();return {count:all.length,all:[...all].map(a=>a.dataset.kind+'@'+a.parentElement.className),kind:t.dataset.kind,l:r.left,t:r.top,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight}})
  if(!info)return null
  const x=Math.max(0,Math.floor(info.l)),y=Math.max(0,Math.floor(info.t)),width=Math.min(info.vw-x,Math.ceil(info.w)),height=Math.min(info.vh-y,Math.ceil(info.h))
  if(width<4||height<4)return {kind:info.kind,count:info.count,visible:false,why:'outside the screen '+JSON.stringify(info)}
  const a=await page.screenshot({clip:{x,y,width,height}});await page.evaluate(()=>{for(const t of document.querySelectorAll('.tether'))t.style.visibility='hidden'})
  const b=await page.screenshot({clip:{x,y,width,height}});await page.evaluate(()=>{for(const t of document.querySelectorAll('.tether'))t.style.visibility=''})
  const changed=await page.evaluate(async(a,b)=>{const dec=async s=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return g.getImageData(0,0,c.width,c.height).data}
    const A=await dec(a),B=await dec(b);let n=0;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>40)n++;return n},a.toString('base64'),b.toString('base64'))
  return {kind:info.kind,count:info.count,all:info.all,visible:changed>150,changed}
}
const expectCharm=async(page,kind,msg)=>{await sleep(450);const c=await charm(page);assert.ok(c,msg+': no charm in the page');assert.equal(c.count,1,msg+': exactly one charm '+JSON.stringify(c.all));assert.equal(c.kind,kind,msg+': kind');assert.ok(c.visible,msg+': the charm is not visible '+JSON.stringify(c))}
const expectNone=async(page,msg)=>{await sleep(450);assert.equal(await charm(page),null,msg+': there should be no charm')}
const pick=async(page,name)=>{assert.ok(await clickText(page,'.itemGrid button',name),'charm button '+name)}
const openCharms=async page=>{await page.evaluate(()=>document.querySelector('[aria-label="Open Customize"]').click());await sleep(800);assert.ok(await clickText(page,'.drawerTabs button','Charms'));await sleep(300)}
const footer=(page,name)=>clickText(page,'footer button',name)
async function fresh(br,site,vw,vh){const mobile=vw<=650,page=await (await br.createBrowserContext()).newPage();await page.setViewport({width:vw,height:vh,isMobile:mobile,hasTouch:mobile});const errs=[];page.on('pageerror',e=>errs.push(String(e)));await page.goto(site.url,{waitUntil:'load'});await sleep(800);page.errs=errs;return page}
const openPhone=async page=>{await page.click('.coverSide');await sleep(1900)}
const toMp3=async page=>{await openPhone(page);await page.evaluate(()=>document.querySelector('.centerKey').click());await sleep(2200)}
for(const [vw,vh] of [[1366,768],[390,844]])test(`charms are visible in the live preview and after Save — phone, ${vw}x${vh}`,{timeout:6*60*1000},async()=>{
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{
    const page=await fresh(br,site,vw,vh);await openPhone(page);await openCharms(page)
    await expectNone(page,'nothing chosen yet')
    // live preview, phone OPEN (inside): every charm, switching directly from one to the next
    for(const [name,kind] of KINDS){await pick(page,name);await expectCharm(page,kind,`open phone preview ${name}`)}
    // live preview, phone CLOSED (cover): every charm, switching live (this is where Gyaru used to vanish)
    assert.ok(await clickText(page,'.lidToggle','Close phone (decorate the cover)'));await sleep(1500)
    for(const [name,kind] of [['Bear','bear'],['Cherry','cherry'],['Drop Charm','amethyst'],['Gyaru','gyaru']]){   // the last pick above was Gyaru, so the first pick here is a real change
      await pick(page,name);await expectCharm(page,kind,`closed phone preview ${name}`)}
    // toggle off (press the selected charm again), Undo brings it back
    await pick(page,'Gyaru');await expectNone(page,'closed preview, toggled off')
    assert.ok(await footer(page,'Undo'));await expectCharm(page,'gyaru','closed preview, Undo')
    // back to the inside and to the cover again: still there
    assert.ok(await clickText(page,'.lidToggle','Open phone (decorate the inside)'));await sleep(1500);await expectCharm(page,'gyaru','toggle to inside')
    assert.ok(await clickText(page,'.lidToggle','Close phone (decorate the cover)'));await sleep(1500);await expectCharm(page,'gyaru','toggle to cover')
    // Cancel restores the saved decoration (no charm was saved)
    assert.ok(await footer(page,'Cancel'));await sleep(900);await expectNone(page,'after Cancel')
    // choose Gyaru and Save: visible on the closed phone, after a reload, and after opening
    await page.evaluate(()=>{});if(!await page.evaluate(()=>!!document.querySelector('.lidToggle')))await openPhone(page)
    await openCharms(page);await pick(page,'Gyaru');await sleep(500);assert.ok(await footer(page,'Save'));await sleep(1400)
    await expectCharm(page,'gyaru','after Save')
    await page.reload({waitUntil:'load'});await sleep(1000);await expectCharm(page,'gyaru','after reload (closed)')
    await openPhone(page);await expectCharm(page,'gyaru','after reload (open)')
    // change in Customize but Cancel: the saved Gyaru is restored, also on the closed preview
    await openCharms(page);await pick(page,'Bear');await expectCharm(page,'bear','preview Bear over saved Gyaru')
    assert.ok(await clickText(page,'.lidToggle','Close phone (decorate the cover)'));await sleep(1500);await expectCharm(page,'bear','closed preview Bear');assert.ok(await footer(page,'Cancel'));await sleep(900);await expectCharm(page,'gyaru','Cancel restored Gyaru')
    assert.deepEqual(page.errs.filter(e=>!KNOWN_LCD_NOISE.test(e)),[])
  }finally{await br.close();await site.close()}
})
for(const [vw,vh] of [[1366,768],[390,844]])test(`MP3 charms are visible in the live preview and after Save — ${vw}x${vh}`,{timeout:6*60*1000},async()=>{
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{
    const page=await fresh(br,site,vw,vh);await toMp3(page);await openCharms(page)
    for(const [name,kind] of [['Gyaru','gyaru'],['Cherry','cherry'],['Bear','bear'],['Gyaru','gyaru']]){await pick(page,name);await expectCharm(page,kind,`MP3 preview ${name}`)}
    await pick(page,'Gyaru');await expectNone(page,'MP3 toggled off');assert.ok(await footer(page,'Undo'));await expectCharm(page,'gyaru','MP3 Undo')
    assert.ok(await footer(page,'Cancel'));await sleep(900);await expectNone(page,'MP3 after Cancel')
    await openCharms(page);await pick(page,'Cherry');assert.ok(await footer(page,'Save'));await sleep(1400);await expectCharm(page,'cherry','MP3 after Save')
    await page.reload({waitUntil:'load'});await sleep(1000);await toMp3(page);await expectCharm(page,'cherry','MP3 after reload')
    assert.deepEqual(page.errs.filter(e=>!KNOWN_LCD_NOISE.test(e)),[])
  }finally{await br.close();await site.close()}
})
