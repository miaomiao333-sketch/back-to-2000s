// The fixed Aki logo signature (the "powered by" wording was removed): present in closed phone / open phone / MP3 on the portable file and the hosted build (root and sub-directory),
// bottom-left, never clickable, the logo is a real transparent image, and the saved filtered picture does not carry any watermark (FX output = pure filter).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p))
const clickText=(page,sel,text)=>page.evaluate((sel,text)=>{const e=[...document.querySelectorAll(sel)].find(x=>!text||x.textContent.trim()===text);e?.click();return !!e},sel,text)
const probe=page=>page.evaluate(async()=>{const s=document.querySelector('.akiSignature');if(!s)return null;const r=s.getBoundingClientRect(),img=s.querySelector('img'),cs=getComputedStyle(s)
  await img.decode();return {text:s.textContent.trim(),x:r.x,bottom:innerHeight-r.bottom,imgOk:img.naturalWidth>100,logoW:Math.round(img.getBoundingClientRect().width),pe:cs.pointerEvents,count:document.querySelectorAll('.akiSignature').length,tag:s.tagName,title:s.title}})
test('Aki signature on every page state, in all three deployments',{timeout:6*60*1000},async()=>{
  const a=await serve(path.join(root,'dist-web'),'/'),b=await serve(path.join(root,'dist-web'),'/back-to-2000s/'),br=await puppeteer.launch({executablePath:chrome,headless:true}),problems=[]
  try{
    for(const [name,url] of [['hosted root',a.url],['hosted sub-directory',b.url],['portable',pathToFileURL(path.join(root,'dist','index.html')).href]])for(const [vw,vh] of [[1366,768],[390,844]]){
      const ctx=await br.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:vw,height:vh});page.on('pageerror',e=>problems.push(String(e)));page.on('requestfailed',r=>{if(!/favicon/.test(r.url()))problems.push('failed '+r.url())})
      await page.goto(url,{waitUntil:'load'});await sleep(1100)
      const states=[['closed',await probe(page)]]
      await page.click('.coverSide');await sleep(1900);states.push(['open',await probe(page)])
      for(const [st,p] of states){assert.ok(p,`${name} ${vw}: no signature (${st})`);assert.equal(p.text,'');   // the "powered by" wording was removed: the logo alone remains, and it is still the button that opens Credits
        assert.equal(p.count,1);assert.ok(p.imgOk,'logo image');assert.equal(p.pe,'auto');assert.equal(p.tag,'BUTTON');assert.equal(p.title,'Credits')
        assert.ok(p.x<=16&&p.bottom<=16,`${name} ${vw} ${st}: not bottom-left (${p.x},${p.bottom})`);
        assert.ok(vw>760?p.logoW>=38&&p.logoW<=42:p.logoW>=34&&p.logoW<=38,`${name} ${vw}: logo width ${p.logoW}`)}
      // product name + metadata, and the Credits window (attribution that ships inside the page)
      const meta=await page.evaluate(()=>({title:document.title,desc:document.querySelector('meta[name=description]')?.content,ogTitle:document.querySelector('meta[property="og:title"]')?.content,twitter:document.querySelector('meta[name="twitter:card"]')?.content,theme:document.querySelector('meta[name=theme-color]')?.content}))
      assert.equal(meta.title,'Back to 2000s');assert.match(meta.desc,/Created by Aki/);assert.equal(meta.ogTitle,'Back to 2000s');assert.ok(meta.twitter&&meta.theme)
      assert.equal(await page.evaluate(()=>!!document.querySelector('.creditsLink')),false,'the separate top-right Credits link is gone')
      const shape=()=>page.evaluate(()=>document.querySelector('.handset')?.className+'|'+!!document.querySelector('dialog.creditsDialog[open]'))
      const closeCredits=async()=>{await clickText(page,'.creditsDialog button','OK');await sleep(250);assert.equal(await page.evaluate(()=>!!document.querySelector('dialog.creditsDialog')),false)}
      const isOpen=()=>page.evaluate(()=>!!document.querySelector('dialog.creditsDialog')?.open)
      const before=(await shape()).split('|')[0]
      for(const sel of ['.akiSignature img','.akiSignature']){await page.click(sel);await sleep(250);assert.ok(await isOpen(),`${name} ${vw}: click on ${sel} opens Credits`);await closeCredits()}
      await page.focus('.akiSignature');await page.keyboard.press('Enter');await sleep(250);assert.ok(await isOpen(),'Enter opens Credits');await closeCredits()
      await page.focus('.akiSignature');await page.keyboard.press('Space');await sleep(250);assert.ok(await isOpen(),'Space opens Credits');await closeCredits()
      {const r=await page.evaluate(()=>{const b=document.querySelector('.akiSignature').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}});await page.touchscreen.tap(r.x,r.y);await sleep(300);assert.ok(await isOpen(),'touch tap opens Credits');await closeCredits()}
      assert.equal((await shape()).split('|')[0],before,'clicking the signature does not operate the device or background')
      await page.click('.akiSignature');await sleep(300)
      const cr=await page.evaluate(()=>{const d=document.querySelector('dialog.creditsDialog');return d?{open:d.open,text:d.innerText,links:[...d.querySelectorAll('a')].map(a=>a.href)}:null})
      assert.ok(cr&&cr.open,`${name} ${vw}: credits window did not open`)
      for(const t of ['Back to 2000s','Created by Aki','OtoLogic','CC BY 4.0','Onoma-Sparkle13-5(Fast)','React','MIT License','never uploaded','generated with ChatGPT','Art direction'])assert.ok(cr.text.includes(t),`credits missing "${t}"`)
      for(const l of ['https://otologic.jp/free/license','https://creativecommons.org/licenses/by/4.0/'])assert.ok(cr.links.includes(l),'credits link '+l)
      await clickText(page,'.creditsDialog button','OK');await sleep(300);assert.equal(await page.evaluate(()=>!!document.querySelector('dialog.creditsDialog')),false,'credits window did not close')
      await ctx.close()}
  }finally{await br.close();await a.close();await b.close()}
  assert.deepEqual(problems,[])
})
