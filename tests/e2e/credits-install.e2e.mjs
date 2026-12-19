// Credits > Install App guidance: complete, readable at desktop / phone / landscape sizes (a desktop Chrome viewport - NOT an iOS or Android compatibility test), scrolls, closes,
// leaves the other Credits content alone, and adds no request. Hosted build (dist-web, or MT_DIST_WEB=<dir>); MT_SHOTS=<dir> keeps screenshots of the install block.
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
const VIEWS={desktop:{width:1280,height:800},phone:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true},landscape:{width:844,height:390,deviceScaleFactor:2,isMobile:true,hasTouch:true}}
const WORDS=['Install App','iPhone / iPad','Open Back to 2000s in Safari or Chrome. Tap the Share button, then choose “Add to Home Screen.”','If available, enable “Open as Web App.”','Android','Open Back to 2000s in Chrome. Tap the browser menu (⋮), then choose','Opening from social media?','open this website directly in Safari or Chrome instead of using an in-app browser','Install first, then start your collection.','Pictures and customization settings are stored locally. Collections may not carry over between browsers and installed web apps. Keep your original image files.','No account is required. Installing the app does not enable offline functionality.']
const KEEP=['Created by Aki','OtoLogic','CC BY 4.0','MIT License','Your pictures','Artwork','generated with ChatGPT']   // the rest of Credits is unchanged
test('Credits install guidance: complete, no overflow, scrolls, closes; rest of Credits intact; no extra requests',{timeout:4*60*1000},async()=>{
  const server=await serve(dist,'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true})
  try{
    for(const [view,vp] of Object.entries(VIEWS)){
      const page=await (await browser.createBrowserContext()).newPage();await page.setViewport(vp);const reqs=[];page.on('request',r=>reqs.push(r.url()))
      await page.goto(server.url,{waitUntil:'load'});await page.waitForSelector('.akiSignature');await sleep(900);const before=reqs.length
      assert.equal(await page.evaluate(()=>document.querySelectorAll('dialog[open]').length),0,view+': nothing opens by itself')
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll('button')].some(b=>/install/i.test(b.textContent)&&!b.closest('dialog'))),false,view+': no Install button on the home screen')
      await page.evaluate(()=>document.querySelector('.akiSignature').click());await page.waitForSelector('.creditsDialog[open]');await sleep(300)
      const text=await page.evaluate(()=>document.querySelector('.creditsDialog').innerText.replace(/\s+/g,' '))
      for(const w of WORDS)assert.ok(text.includes(w),view+': shows “'+w+'”');for(const w of KEEP)assert.ok(text.includes(w),view+': Credits still has “'+w+'”')
      const order=await page.evaluate(()=>[...document.querySelectorAll('.creditsBody h3,.creditsBody h4')].map(h=>h.textContent));const at=n=>order.indexOf(n)
      assert.ok(at('Install App')>=0&&at('iPhone / iPad')===at('Install App')+1&&at('Android')===at('iPhone / iPad')+1&&at('Opening from social media?')===at('Android')+1,view+': headings in order '+order.join(' | '))
      const m=await page.evaluate(()=>{const d=document.querySelector('.creditsDialog').getBoundingClientRect(),b=document.querySelector('.creditsBody'),cs=getComputedStyle(b);return {dw:d.width,dh:d.height,vw:innerWidth,vh:innerHeight,sw:b.scrollWidth,cw:b.clientWidth,sh:b.scrollHeight,ch:b.clientHeight,oy:cs.overflowY,over:[...b.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>d.right+1).length}})
      assert.ok(m.dw<=m.vw&&m.dh<=m.vh,view+': dialog fits the screen');assert.ok(m.sw<=m.cw+1,view+': no horizontal overflow ('+m.sw+' > '+m.cw+')');assert.equal(m.over,0,view+': no text sticks out of the window')
      if(m.sh>m.ch+2){await page.evaluate(()=>{const b=document.querySelector('.creditsBody');b.scrollTop=0;b.scrollTop=120});assert.ok(await page.evaluate(()=>document.querySelector('.creditsBody').scrollTop>0),view+': Credits scrolls')}
      await page.evaluate(()=>{const h=[...document.querySelectorAll('.creditsBody h3')].find(x=>x.textContent==='Install App');h.scrollIntoView({block:'start'});document.querySelector('.creditsBody').scrollTop-=14});await sleep(300)
      if(shots)await page.screenshot({path:path.join(shots,'60-credits-install-'+view+'.png')})
      const last=await page.evaluate(()=>{const b=document.querySelector('.creditsBody');b.scrollTop=b.scrollHeight;return b.scrollTop+b.clientHeight>=b.scrollHeight-2});assert.ok(last,view+': can scroll to the very end')
      assert.equal(reqs.length,before,view+': opening Credits makes no request')
      await page.evaluate(()=>[...document.querySelectorAll('.creditsActions button')].find(b=>b.textContent==='OK').click());await sleep(300);assert.equal(await page.$('.creditsDialog'),null,view+': OK closes')
      await page.evaluate(()=>document.querySelector('.akiSignature').click());await page.waitForSelector('.creditsDialog[open]');await page.keyboard.press('Escape');await sleep(300);assert.equal(await page.$('.creditsDialog'),null,view+': Escape closes')
      await page.close()
    }
  }finally{await browser.close();await server.close()}
})
