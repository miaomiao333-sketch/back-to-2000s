// Customize drawer tabs (Colors / Stickers / Charms / Wallpapers): every tab and its label stay inside the drawer at desktop and narrow widths ("Wallpapers" used to be clipped at 360-390 px).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p))
test('drawer tabs fit inside the Customize drawer (360, 390, 430, 1366 px; phone and MP3)',{timeout:5*60*1000},async()=>{
  const site=await serve(path.join(root,'dist-web'),'/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{
    for(const [w,h,mob] of [[1366,768,false],[360,740,true],[390,844,true],[430,844,true]])for(const device of ['phone','mp3']){
      const page=await (await br.createBrowserContext()).newPage();await page.setViewport({width:w,height:h,isMobile:mob,hasTouch:mob})
      await page.goto(site.url,{waitUntil:'load'});await sleep(800);await page.click('.coverSide');await sleep(1900)
      if(device==='mp3'){await page.evaluate(()=>document.querySelector('.centerKey').click());await sleep(2200)}
      await page.evaluate(()=>document.querySelector('[aria-label="Open Customize"]').click());await sleep(800)
      for(const tab of ['Colors','Stickers','Charms','Wallpapers']){
        await page.evaluate(t=>[...document.querySelectorAll('.drawerTabs button')].find(b=>b.textContent.trim().endsWith(t))?.click(),tab);await sleep(250)
        const r=await page.evaluate(()=>{const d=document.querySelector('.decoDrawer').getBoundingClientRect();return [...document.querySelectorAll('.drawerTabs button')].map(b=>{const br=b.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(b);const t=rg.getBoundingClientRect();return {name:b.textContent.trim(),insideDrawer:br.left>=d.left-1&&br.right<=d.right+1,textFits:t.width<=br.width+0.5&&t.left>=br.left-0.5&&t.right<=br.right+0.5,noClip:b.scrollWidth<=b.clientWidth}})})
        for(const x of r)assert.ok(x.insideDrawer&&x.textFits&&x.noClip,`${w}px ${device} (${tab} tab shown): "${x.name}" does not fit: ${JSON.stringify(x)}`)
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${w}px: no sideways scroll`)
      await page.browserContext().close()}
  }finally{await br.close();await site.close()}
})
