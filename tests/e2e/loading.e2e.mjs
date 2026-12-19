// Cold cache and a flaky network on the hosted build: a bundled picture whose request fails is retried once and, if it still fails, hidden — the browser's broken-image icon never shows.
// Also records (does not assert timing) that a slow network only makes pictures arrive progressively: no HTTP error, no failed request, no broken image.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p))
const gem=fs.readdirSync(path.join(root,'dist-web','assets')).find(f=>/^bow-1-.*\.webp$/.test(f))   // a default cover gem that is a real file (not inlined)
const state=page=>page.evaluate(g=>{const im=[...document.images].filter(i=>i.src.includes(g)).map(i=>({ok:i.complete&&i.naturalWidth>0,visible:getComputedStyle(i).visibility!=='hidden',broken:i.complete&&i.naturalWidth===0&&getComputedStyle(i).visibility!=='hidden'}));return {n:im.length,ok:im.filter(i=>i.ok).length,broken:im.filter(i=>i.broken).length,hidden:im.filter(i=>!i.visible).length}},gem)
test('a failed gem request is retried once; a permanent failure is hidden, never shown broken',{timeout:3*60*1000},async()=>{
  assert.ok(gem,'test gem file exists')
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{
    for(const mode of ['once','always']){
      const page=await (await br.createBrowserContext()).newPage();await page.setViewport({width:1366,height:768});let seen=0
      await page.setRequestInterception(true);page.on('request',r=>{if(r.url().includes(gem)&&(mode==='always'||++seen===1))r.abort('connectionreset');else r.continue()})
      await page.goto(site.url,{waitUntil:'load'})
      let s;for(let i=0;i<60;i++){await sleep(250);s=await state(page);if(s.n>=1&&(mode==='once'?s.ok===s.n:s.hidden===s.n))break}   // poll: the retry waits 600 ms and a loaded machine is slower
      assert.ok(s.n>=1,'gem is on the cover');assert.equal(s.broken,0,mode+': no broken image shown')
      if(mode==='once')assert.equal(s.ok,s.n,'retry succeeded: every copy of the gem is loaded');else assert.equal(s.hidden,s.n,'permanent failure: hidden')
      await page.close()
    }
  }finally{await br.close();await site.close()}
})
test('slow network, cold cache: no HTTP error, no failed request, no broken image at any moment',{timeout:4*60*1000},async()=>{
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{
    const page=await (await br.createBrowserContext()).newPage();await page.setViewport({width:1366,height:768})
    const c=await page.createCDPSession();await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true})
    await c.send('Network.emulateNetworkConditions',{offline:false,downloadThroughput:1.6*1024*1024/8,uploadThroughput:94*1024,latency:150})   // "Fast 3G"
    const bad=[];page.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())});page.on('requestfailed',r=>bad.push('failed '+r.url()))
    await page.goto(site.url,{waitUntil:'domcontentloaded'});let worst=0,pending0=0
    for(let i=0;i<120;i++){await sleep(150);const s=await page.evaluate(()=>{const im=[...document.images];return {broken:im.filter(x=>x.complete&&x.naturalWidth===0&&x.currentSrc).length,pending:im.filter(x=>!x.complete).length,total:im.length}});worst=Math.max(worst,s.broken);pending0=Math.max(pending0,s.pending);if(i>6&&s.pending===0&&s.total>0)break}
    assert.deepEqual(bad,[]);assert.equal(worst,0);console.log('# fast 3G, cold cache: max '+pending0+' pictures pending at once, 0 broken, 0 errors')
  }finally{await br.close();await site.close()}
})
