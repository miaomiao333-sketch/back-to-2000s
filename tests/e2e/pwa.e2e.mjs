// PWA install support: manifest, icons, favicon and the Credits install section, on the hosted build at the root and in a sub-directory; the portable file stays manifest-free and request-free.
// This only proves what a desktop browser can show (manifest parses, files load, texts); real Android / iOS installation is NOT claimed here.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import os from 'node:os'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..'),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const chrome=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p))
const openCredits=async page=>{await page.evaluate(()=>document.querySelector('.akiSignature').click());await page.waitForSelector('dialog.creditsDialog[open]')}
const dialogText=page=>page.evaluate(()=>document.querySelector('dialog.creditsDialog').innerText)
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const THREADS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Barcelona 330.0.0'
test('hosted build: valid manifest, loadable icons, favicon, install section (root and sub-directory)',{timeout:5*60*1000},async()=>{
  const a=await serve(path.join(root,'dist-web'),'/'),b=await serve(path.join(root,'dist-web'),'/back-to-2000s/'),br=await puppeteer.launch({executablePath:chrome,headless:true})
  try{for(const [name,site] of [['root',a],['sub-directory',b]]){
    const page=await br.newPage();const errs=[],reqs=[];page.on('request',r=>reqs.push(r.url()));page.on('pageerror',e=>errs.push(String(e)));page.on('requestfailed',r=>errs.push('failed '+r.url()))
    await page.goto(site.url,{waitUntil:'load'});await sleep(800)
    const head=await page.evaluate(()=>({manifest:document.querySelector('link[rel=manifest]')?.href,apple:document.querySelector('link[rel=apple-touch-icon]')?.href,icons:[...document.querySelectorAll('link[rel=icon]')].map(l=>l.href),theme:document.querySelector('meta[name=theme-color]')?.content}))
    assert.ok(head.manifest?.startsWith(site.url),`${name}: manifest link ${head.manifest}`);assert.ok(head.apple?.startsWith(site.url));assert.equal(head.icons.length,3)
    const text=await (await fetch(head.manifest)).text();assert.ok(!/localhost|127\.0\.0\.1|https?:\/\//.test(text),'no host / domain written in the manifest')
    const m=JSON.parse(text);assert.equal(m.name,'Back to 2000s');assert.equal(m.short_name,'Back to 2000s');assert.equal(m.display,'standalone');assert.deepEqual(m.display_override,['fullscreen','standalone']);assert.ok(!('shortcuts' in m),'the clean build carries no diagnostic shortcut');assert.equal(m.theme_color,'#ea83b9');assert.ok(!('orientation' in m));assert.equal(m.lang,'en');assert.equal(m.theme_color,head.theme)
    assert.equal(new URL(m.start_url,head.manifest).href,site.url);assert.equal(new URL(m.scope,head.manifest).href,site.url);assert.ok(!('id' in m),'no id: a relative id would resolve to the ORIGIN root; the default (start_url) is the app folder, so each sub-directory deployment has its own identity')
    const cdp=await page.createCDPSession();assert.equal(new URL((await cdp.send('Page.getAppId')).appId,site.url).pathname,new URL(site.url).pathname,'App id = app folder');assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[],'Chrome installability errors')
    assert.match(m.description,/Created by Aki/);assert.ok(m.background_color)
    assert.deepEqual(m.icons.map(i=>i.purpose+':'+i.sizes).sort(),['any:192x192','any:512x512','maskable:512x512'])
    const urls=[...m.icons.map(i=>new URL(i.src,head.manifest).href),head.apple,...head.icons]
    for(const u of urls){const r=await fetch(u);assert.equal(r.status,200,u)}
    const sizes=await page.evaluate(async us=>Promise.all(us.map(u=>new Promise(res=>{const i=new Image();i.onload=()=>res([u.split('/').pop(),i.naturalWidth,i.naturalHeight]);i.onerror=()=>res([u,0,0]);i.src=u}))),urls.filter(u=>u.endsWith('.png')))
    const want={'icon-192-v5.png':192,'icon-512-v5.png':512,'icon-maskable-512-v5.png':512,'apple-touch-icon-v5.png':180,'favicon-16-v2.png':16,'favicon-32-v2.png':32}
    for(const [f,w,h] of sizes)assert.ok(w===want[f]&&h===want[f],`${name} ${f} ${w}x${h}`)
    // hotfix: versioned icon URLs (Chrome re-reads installed-app icons only when the manifest icons change); the previous files are still served for compatibility
    assert.ok(m.icons.every(i=>/-v5\.png$/.test(i.src)),'manifest icons are the -v5 URLs');assert.ok(/apple-touch-icon-v5\.png$/.test(head.apple),'apple-touch-icon link is -v5');assert.ok(head.icons.every(u=>/favicon-v2\.ico$|favicon-(16|32)-v2\.png$/.test(u)),'favicon links are -v2: '+head.icons.join())
    for(const old of ['icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png','icons/icon-192-v2.png','icons/icon-512-v2.png','icons/icon-maskable-512-v2.png','icons/apple-touch-icon-v2.png','favicon.ico','icons/favicon-32.png'])assert.equal((await fetch(new URL(old,site.url))).status,200,old+' still served')
    // social share: complete metadata, a real 1200x630 JPEG, never loaded while the site is used, no domain invented
    const og=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('meta[property^="og:"],meta[name^="twitter:"]')].map(m=>[m.getAttribute('property')||m.getAttribute('name'),m.content])))
    assert.equal(og['og:title'],'Back to 2000s');assert.equal(og['og:site_name'],'Back to 2000s');assert.equal(og['og:type'],'website');assert.match(og['og:description'],/Created by Aki/)
    assert.equal(og['twitter:card'],'summary_large_image');assert.equal(og['twitter:title'],'Back to 2000s');assert.match(og['twitter:description'],/Created by Aki/)
    assert.equal(og['og:image:width'],'1200');assert.equal(og['og:image:height'],'630');assert.match(og['og:image:alt'],/title lettering.*retro blue computer window.*gems and sparkles/);assert.ok(!/phone|MP3|cat/i.test(og['og:image:alt']),'alt describes the new cover');assert.equal(og['og:image'],'og-cover.jpg?v=3');assert.equal(og['twitter:image'],'og-cover.jpg?v=3')
    assert.ok(!('og:url' in og)&&!await page.evaluate(()=>!!document.querySelector('link[rel=canonical]')),'no og:url / canonical until the real URL is known')
    const jpg=Buffer.from(await (await fetch(new URL(og['og:image'],site.url))).arrayBuffer());assert.equal(jpg[0],0xff);assert.equal(jpg[1],0xd8)
    let w=0,h=0;for(let i=2;i<jpg.length;){if(jpg[i]!==0xff){i++;continue};const mk=jpg[i+1];if(mk>=0xc0&&mk<=0xcf&&![0xc4,0xc8,0xcc].includes(mk)){h=jpg.readUInt16BE(i+5);w=jpg.readUInt16BE(i+7);break};i+=2+jpg.readUInt16BE(i+2)}
    assert.deepEqual([w,h],[1200,630]);assert.ok(jpg.length<600*1024,'og image size '+jpg.length)
    assert.ok(!reqs.some(u=>/og-cover/.test(u)),'the share image is not loaded while using the site');assert.ok(reqs.every(u=>u.startsWith(site.url)||/^(data|blob):/.test(u)),'only same-origin requests: '+reqs.filter(u=>!u.startsWith(site.url)).join())
    assert.equal(await page.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length),0,'no service worker')
    assert.equal(await page.evaluate(()=>document.querySelectorAll('dialog[open]').length),0,'nothing pops up by itself')
    await openCredits(page);let t=await dialogText(page)
    assert.match(t,/Install App/);assert.match(t,/Install first, then start your collection\./);assert.match(t,/may not carry over between browsers and installed web apps/);assert.match(t,/does not enable offline functionality/)
    const box=await page.evaluate(()=>{const r=document.querySelector('dialog.creditsDialog').getBoundingClientRect();return {w:r.width,h:r.height,vw:innerWidth,vh:innerHeight}});assert.ok(box.w<=box.vw&&box.h<=box.vh)
    await page.close()
    for(const [ua,re] of [[IOS,/iPhone \/ iPad[\s\S]*Open Back to 2000s in Safari or Chrome\. Tap the Share button, then choose “Add to Home Screen\.”[\s\S]*Open as Web App[\s\S]*Android[\s\S]*Opening from social media\?/],[THREADS,/open this website directly in Safari or Chrome instead of using an in-app browser/]]){
      const p=await br.newPage();await p.setUserAgent(ua);await p.evaluateOnNewDocument(()=>addEventListener('beforeinstallprompt',e=>e.stopImmediatePropagation(),true));await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await p.goto(site.url,{waitUntil:'load'});await sleep(600);await openCredits(p);assert.match(await dialogText(p),re,`${name} ${ua.slice(0,40)}`);await p.close()}
    // standalone (iOS navigator.standalone): no invitation, data note still in the "Your pictures" text
    const sp=await br.newPage();await sp.setUserAgent(IOS);await sp.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'standalone',{value:true}));await sp.goto(site.url,{waitUntil:'load'});await sleep(600);await openCredits(sp)
    t=await dialogText(sp);assert.ok(!/Install App/.test(t)&&!/Add to Home Screen/.test(t),'no invitation when already installed');assert.match(t,/never uploaded/);await sp.close()
    // standalone display mode (what an installed PWA reports): no invitation, layout still fits, signature + Credits link not covered
    const dm=await br.newPage();await dm.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await dm.evaluateOnNewDocument(()=>{const mm=matchMedia.bind(window);window.matchMedia=q=>/display-mode:\s*standalone/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:mm(q)})   // Chrome cannot emulate display-mode, so the page is told what an installed app would report
    await dm.goto(site.url,{waitUntil:'load'});await sleep(700);await openCredits(dm);t=await dialogText(dm);assert.ok(!/Install App/.test(t)&&!/Add to Home Screen/.test(t),'display-mode standalone: no invitation')
    assert.equal(await dm.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll in standalone');await dm.close()
    assert.deepEqual(errs,[],name)
  }}finally{await br.close();await a.close();await b.close()}
})
test('portable single file: no manifest, no PWA links, only an inline tab icon, no network requests, no install section',{timeout:2*60*1000},async()=>{
  const br=await puppeteer.launch({executablePath:chrome,headless:true});try{
    const page=await br.newPage(),reqs=[];page.on('request',r=>reqs.push(r.url()))
    await page.goto(pathToFileURL(path.join(root,'dist','index.html')).href,{waitUntil:'load'});await sleep(800)
    const h=await page.evaluate(()=>({manifest:!!document.querySelector('link[rel=manifest]'),apple:!!document.querySelector('link[rel=apple-touch-icon]'),icon:document.querySelector('link[rel=icon]')?.href.slice(0,22)}))
    assert.deepEqual(h,{manifest:false,apple:false,icon:'data:image/png;base64,'});assert.equal(await page.evaluate(()=>document.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"],link[rel=canonical]').length),0,'portable: no share image');await openCredits(page);const t=await dialogText(page);assert.ok(!/Install App/.test(t));assert.match(t,/never uploaded/)
    assert.deepEqual(reqs.filter(u=>!/^(file|data|blob):/.test(u)),[],'external requests');assert.equal(fs.readdirSync(path.join(root,'dist')).join(),'index.html')
  }finally{await br.close()}
})

test('SITE_URL at build time writes og:url, canonical and absolute image URLs (and nothing is written without it)',{timeout:2*60*1000},()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'og-'));try{
    execFileSync(process.execPath,[path.join(root,'node_modules','vite','bin','vite.js'),'build','--mode','web','--outDir',out,'--emptyOutDir'],{cwd:root,env:{...process.env,SITE_URL:'https://example.invalid/back-to-2000s'},stdio:'pipe'})
    const html=fs.readFileSync(path.join(out,'index.html'),'utf8')
    for(const re of [/og:url" content="https:\/\/example\.invalid\/back-to-2000s\/"/,/rel="canonical" href="https:\/\/example\.invalid\/back-to-2000s\/"/,/og:image" content="https:\/\/example\.invalid\/back-to-2000s\/og-cover\.jpg\?v=3"/,/twitter:image" content="https:\/\/example\.invalid\/back-to-2000s\/og-cover\.jpg\?v=3"/])assert.match(html,re)
    assert.ok(fs.existsSync(path.join(out,'og-cover.jpg')))
  }finally{fs.rmSync(out,{recursive:true,force:true})}
  const normal=fs.readFileSync(path.join(root,'dist-web','index.html'),'utf8');assert.ok(!/example\.invalid|og:url|rel="canonical"/.test(normal),'the normal build contains no URL')
})
