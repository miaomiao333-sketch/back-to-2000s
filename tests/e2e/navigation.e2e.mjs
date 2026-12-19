// End-to-end navigation test against the REAL hosted production build: the physical keys of the flip phone and the MP3 player, driven by clicking them,
// so what is tested is the code path the product really uses (src/navigation.ts called from main.tsx). Representative, not a cross-product.
//   7 folders -> 3 pages (3 + 3 + 1 folders, each page also has the "+ New Folder" cell); pictures per folder: 3, 1, 0, 2, 0, 0, 1
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import puppeteer from 'puppeteer-core'
import {serve} from './static-server.mjs'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','..')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function chromePath(){const c=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);const h=c.find(p=>fs.existsSync(p));if(!h)throw Error('Chrome not found. Set CHROME=/path/to/chrome');return h}
const COUNTS=[3,1,0,2,0,0,1]
const seedLibrary=(page,counts)=>page.evaluate(async counts=>{
  const mk=async i=>{const c=new OffscreenCanvas(48,48),g=c.getContext('2d');g.fillStyle='hsl('+(i*61%360)+',70%,60%)';g.fillRect(0,0,48,48);return c.convertToBlob({type:'image/png'})}
  const albums=[];for(let a=0;a<counts.length;a++){const items=[];for(let i=0;i<counts[a];i++)items.push({id:'f'+a+'-'+i,name:'f'+a+'-'+i+'.png',blob:await mk(a*5+i)});albums.push({id:'f'+a,name:'F'+(a+1),items})}
  const db=await new Promise((ok,no)=>{const r=indexedDB.open('mt-personal-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
  await new Promise((ok,no)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(albums,'albums');tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});db.close()
},counts)

test('navigation: flip-phone keys, folder pages, MP3 stepping and BACK (hosted production build)',{timeout:5*60*1000},async()=>{
  assert.ok(fs.existsSync(path.join(root,'dist-web/index.html')),'dist-web is missing — run "npm run test:e2e"')
  const server=await serve(path.join(root,'dist-web'),'/'),browser=await puppeteer.launch({executablePath:chromePath(),headless:true}),problems=[]
  try{
    const ctx=await browser.createBrowserContext(),page=await ctx.newPage();await page.setViewport({width:900,height:1000})
    page.on('pageerror',e=>problems.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon|Failed to load resource/.test(m.text()))problems.push('console.error '+m.text())})
    await page.goto(server.url,{waitUntil:'load'});await seedLibrary(page,COUNTS);await page.reload({waitUntil:'load'});await sleep(1000)
    const click=sel=>page.evaluate(s=>{const e=document.querySelector(s);e?.click();return !!e},sel)
    const key=async name=>{assert.ok(await click('.keybed [aria-label="'+name+'"]'),'no key '+name);await sleep(120)}
    const ok=async()=>{await click('.keybed .centerKey');await sleep(120)}
    const where=()=>page.evaluate(()=>({focus:document.querySelector('.grid [aria-pressed=true]')?.getAttribute('aria-label')??null,page:document.querySelector('.lcd .status small')?.textContent??null}))
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('mt.lastImages')??'{}'))
    const enterPlayer=async()=>{await ok();await page.waitForSelector('.studioPlayer',{timeout:8000});await sleep(900)}
    const back=async()=>{await click('.backKey');await page.waitForSelector('.grid',{timeout:8000});await sleep(900)}
    const player=side=>click(side>0?'.nextKey':'.prevKey')
    const nextImg=async d=>{await player(d);await sleep(700);return saved()}

    await page.click('.coverSide');await sleep(1800)
    // ---- folder selection with the D-pad (page 1: F1 F2 / F3 ＋) ----
    assert.deepEqual(await where(),{focus:'Select F1',page:'1 / 3'})
    await key('Right');assert.equal((await where()).focus,'Select F2')
    await key('Right');assert.equal((await where()).focus,'Select F2','right at the end of a row must not wrap to the next row')
    await key('Down');assert.equal((await where()).focus,'Select + New Folder')
    await key('Down');assert.equal((await where()).focus,'Select + New Folder','down at the bottom edge stays')
    await key('Left');assert.equal((await where()).focus,'Select F3')
    await key('Left');assert.equal((await where()).focus,'Select F3','left at the start of a row stays')
    await key('Up');assert.equal((await where()).focus,'Select F1')
    await key('Up');assert.equal((await where()).focus,'Select F1','up at the top edge stays')
    await click('.keybed [aria-label="Select slot 2"]');assert.equal((await where()).focus,'Select F2','number key selects that cell')
    // ---- paging: 3 pages, borders, focus resets to the first cell of the new page ----
    await key('Next page');assert.deepEqual(await where(),{focus:'Select F4',page:'2 / 3'})
    await key('Next page');assert.deepEqual(await where(),{focus:'Select F7',page:'3 / 3'},'last page has one folder and the add cell')
    await key('Next page');assert.equal((await where()).page,'3 / 3','next on the last page stays')
    await key('Down');assert.equal((await where()).focus,'Select F7','a 2-cell page has no second row');await key('Right');assert.equal((await where()).focus,'Select + New Folder')
    await click('.keybed [aria-label="Select slot 5"]');assert.equal((await where()).focus,'Select + New Folder','a number beyond the visible cells does nothing')
    await key('Previous page');await key('Previous page');assert.deepEqual(await where(),{focus:'Select F1',page:'1 / 3'});await key('Previous page');assert.equal((await where()).page,'1 / 3','previous on the first page stays')
    // ---- enter the MP3 on a 3-picture folder; step both ways around the ends ----
    await enterPlayer();assert.equal((await saved())['f0']??'f0-0','f0-0')
    assert.equal((await nextImg(1)).f0,'f0-1');assert.equal((await nextImg(1)).f0,'f0-2');assert.equal((await nextImg(1)).f0,'f0-0','after the last picture it wraps to the first')
    assert.equal((await nextImg(-1)).f0,'f0-2','before the first picture it wraps to the last')
    assert.equal((await nextImg(-1)).f0,'f0-1')
    // ---- BACK keeps the folder; a later folder on another page keeps its own picture; both are remembered ----
    await back();assert.deepEqual(await where(),{focus:'Select F1',page:'1 / 3'},'BACK returns to the same folder and page')
    await key('Next page');await key('Right');await key('Down');assert.equal((await where()).focus,'Select + New Folder')   // page 2: F4 F5 / F6 ＋
    await key('Left');await key('Up');await key('Right');assert.equal((await where()).focus,'Select F5')            // F5 is empty
    await key('Left');await key('Down');assert.equal((await where()).focus,'Select F6')                            // F6 is empty
    await key('Up');await key('Up');assert.equal((await where()).focus,'Select F4')
    await enterPlayer();assert.equal((await nextImg(1)).f3,'f3-1');assert.equal((await nextImg(1)).f3,'f3-0');await back()
    assert.deepEqual(await where(),{focus:'Select F4',page:'2 / 3'},'BACK keeps page 2 and F4')
    assert.deepEqual(await saved(),{f0:'f0-1',f3:'f3-0'},'every folder keeps its own picture position')
    // ---- single-picture folder and empty folder: stepping does nothing and nothing breaks ----
    await key('Right');assert.equal((await where()).focus,'Select F5');await enterPlayer()     // F5: empty
    await player(1);await player(-1);await sleep(400);assert.equal(await click('.hub'),true);await sleep(500);assert.equal(await page.evaluate(()=>!!document.querySelector('.photoPreview')),false,'OK on an empty folder must not open a preview')
    assert.deepEqual(await saved(),{f0:'f0-1',f3:'f3-0'},'an empty folder records no position');await back()
    await key('Previous page');await click('.keybed [aria-label="Select slot 2"]');assert.equal((await where()).focus,'Select F2');await enterPlayer()   // F2: one picture
    await player(1);await sleep(500);await player(-1);await sleep(500);const one=await saved();assert.ok(!one.f1||one.f1==='f1-0','a single picture never moves');assert.equal(await page.evaluate(()=>!!document.querySelector('.studioPlayer')),true)
    await back();assert.deepEqual(await where(),{focus:'Select F2',page:'1 / 3'})
    // ---- MENU list stops at both ends ----
    await key('Menu');const menuLabels=await page.evaluate(()=>[...document.querySelectorAll('.functionMenu button')].map(b=>b.textContent.trim()+':'+b.getAttribute('aria-pressed')))
    assert.deepEqual(menuLabels,['Library:true','Import Photos:false','Customize:false']);await key('Up');await key('Down');await key('Down');await key('Down')
    assert.equal(await page.evaluate(()=>document.querySelector('.functionMenu [aria-pressed=true]').textContent.trim()),'Customize','MENU stops at the last entry')
    await ctx.close()
  }finally{await browser.close();await server.close()}
  assert.deepEqual(problems,[],'console / page errors:\n'+problems.join('\n'))
})
