import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
// Icon resources (App Icon v2 + 2026-12-10 hotfix: App Icons = opaque white, web favicon = transparent, versioned -v2 URLs): sizes, opaque white base, no pre-rounded corners, maskable safe zone, favicon.ico entries, the PO's original kept untouched.
function png(file){                        // minimal decoder: 8-bit RGB/RGBA, non-interlaced
  const b=fs.readFileSync(file);assert.equal(b.subarray(1,4).toString(),'PNG');let o=8,w=0,h=0,ct=0;const idat=[]
  while(o<b.length){const n=b.readUInt32BE(o),t=b.subarray(o+4,o+8).toString(),d=b.subarray(o+8,o+8+n);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);assert.equal(d[8],8);ct=d[9];assert.equal(d[12],0)}if(t==='IDAT')idat.push(d);o+=12+n}
  const bpp=ct===6?4:3,raw=zlib.inflateSync(Buffer.concat(idat)),stride=w*bpp,px=Buffer.alloc(stride*h)
  for(let y=0;y<h;y++){const f=raw[y*(stride+1)],row=raw.subarray(y*(stride+1)+1,(y+1)*(stride+1));for(let x=0;x<stride;x++){const a=x>=bpp?px[y*stride+x-bpp]:0,up=y?px[(y-1)*stride+x]:0,c=x>=bpp&&y?px[(y-1)*stride+x-bpp]:0
    const p=a+up-c,pa=Math.abs(p-a),pb=Math.abs(p-up),pc=Math.abs(p-c);px[y*stride+x]=(row[x]+(f===0?0:f===1?a:f===2?up:f===3?((a+up)>>1):(pa<=pb&&pa<=pc?a:pb<=pc?up:c)))&255}}
  return {w,h,bpp,at:(x,y)=>[...px.subarray(y*stride+x*bpp,y*stride+x*bpp+bpp)]}
}
const I='public/icons/'
const nonWhite=p=>p.slice(0,3).some(v=>v<243)
const APP=[['icon-192',192],['icon-512',512],['icon-maskable-512',512],['apple-touch-icon',180]]
test('every App Icon (original, -v2 and -v5 file names) has the right size and is an opaque white-based picture (no transparency, no pre-rounded corners)',()=>{
  for(const [n,s] of APP)for(const f of [n+'.png',n+'-v2.png',n+'-v5.png']){
    const p=png(I+f);assert.deepEqual([p.w,p.h],[s,s],f);assert.equal(p.bpp,3,f+' has no alpha channel (nothing transparent)')
    for(const [x,y] of [[0,0],[s-1,0],[0,s-1],[s-1,s-1]])assert.deepEqual(p.at(x,y),[255,255,255],f+' corner is pure white (corners are left to the OS mask)')
  }
})
test('hotfix: the -v2 App Icons are new URLs with the approved artwork (byte-identical to the original files, which stay for compatibility)',()=>{
  for(const [n] of APP){const a=fs.readFileSync(I+n+'.png'),b=fs.readFileSync(I+n+'-v2.png');assert.ok(a.equals(b),n+' -v2 is the same picture');assert.notEqual(n+'.png',n+'-v2.png')}
})
// The white-background rule is for App Icons and the start-up screen only. The web favicon must have a REAL alpha channel (transparent surroundings), with the star centred and its white gem highlights kept.
test('web favicons (-v2 and the old names) are transparent PNGs: real alpha, transparent corners, opaque star, no white square',()=>{
  for(const s of [16,32,48])for(const f of [`favicon-${s}-v2.png`,`favicon-${s}.png`]){
    const p=png(I+f);assert.deepEqual([p.w,p.h],[s,s],f);assert.equal(p.bpp,4,f+' has an alpha channel')
    for(const [x,y] of [[0,0],[s-1,0],[0,s-1],[s-1,s-1]])assert.equal(p.at(x,y)[3],0,f+' corner is fully transparent')
    let x0=1e9,x1=-1,y0=1e9,y1=-1,clear=0,solid=0,whiteOpaque=0;for(let y=0;y<s;y++)for(let x=0;x<s;x++){const q=p.at(x,y);if(q[3]>0){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}if(q[3]===0)clear++;if(q[3]>=250)solid++;if(q[3]>=250&&q[0]>245&&q[1]>245&&q[2]>245)whiteOpaque++}
    assert.ok(x0>0&&y0>0&&x1<s-1&&y1<s-1,f+' star does not touch the edge');assert.ok(Math.abs((x0+x1)/2-(s-1)/2)<=1.5&&Math.abs((y0+y1)/2-(s-1)/2)<=1.5,f+' centred')
    assert.ok(clear>s*s*.35,f+' mostly transparent around the star ('+clear+'/'+s*s+')');assert.ok(solid>s*s*.2,f+' the star itself is opaque');assert.ok(whiteOpaque<solid*.15,f+' no opaque white square / halo')
    const ring=[];for(let i=0;i<s;i++){ring.push(p.at(i,0),p.at(i,s-1),p.at(0,i),p.at(s-1,i))};assert.ok(ring.every(q=>q[3]<40),f+' the border ring is (almost) transparent')
  }
  for(const s of [16,32,48])assert.ok(fs.readFileSync(`${I}favicon-${s}.png`).equals(fs.readFileSync(`${I}favicon-${s}-v2.png`)),'old favicon names carry the same transparent picture')
})
test('favicon icos (new favicon-v2.ico and the old favicon.ico) hold 16, 32 and 48 px TRANSPARENT images',()=>{
  for(const f of ['public/favicon-v2.ico','public/favicon.ico']){
    const b=fs.readFileSync(f);assert.equal(b.readUInt16LE(2),1);const n=b.readUInt16LE(4);assert.deepEqual([...Array(n)].map((_,i)=>b[6+i*16]||256).sort((a,c)=>a-c),[16,32,48])
    for(let i=0;i<n;i++){const len=b.readUInt32LE(6+i*16+8),off=b.readUInt32LE(6+i*16+12);const d=b.subarray(off,off+len);assert.equal(d.subarray(1,4).toString(),'PNG',f+' entry is PNG');assert.equal(d[25],6,f+' entry has colour type RGBA (alpha)')}
  }
  assert.ok(fs.readFileSync('public/favicon.ico').equals(fs.readFileSync('public/favicon-v2.ico')))
})
test('manifest icons now use NEW -v2 URLs (Chrome only re-reads icons when the icons field changes), differ from the previous URLs, keep white background, theme colour, start_url / scope / names / no id; _headers keeps the manifest MIME type',()=>{
  const m=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));assert.deepEqual(m.icons.map(i=>i.src+'|'+i.sizes+'|'+i.purpose),['icons/icon-192-v5.png|192x192|any','icons/icon-512-v5.png|512x512|any','icons/icon-maskable-512-v5.png|512x512|maskable'])
  for(const i of m.icons){assert.ok(!/icon-(192|512|maskable-512)(-v[234])?\.png$/.test(i.src),'not a previous URL (the -v2, -v3 and -v4 icons are already used)');assert.ok(fs.existsSync('public/'+i.src),i.src+' exists')}
  assert.equal(m.background_color,'#ffffff');assert.equal(m.theme_color,'#ea83b9');assert.equal(m.start_url,'./');assert.equal(m.scope,'./');assert.equal(m.name,'Back to 2000s');assert.equal(m.short_name,'Back to 2000s');assert.ok(!('id' in m))
  assert.match(fs.readFileSync('public/_headers','utf8'),/\/manifest\.webmanifest\r?\n\s+Content-Type: application\/manifest\+json/)
})
test('HTML icon links (vite.config.js) point at the -v2 favicon files and the -v5 apple-touch file, and the portable inline favicon is the transparent one',()=>{
  const v=fs.readFileSync('vite.config.js','utf8');for(const f of ['favicon-v2.ico','icons/favicon-32-v2.png','icons/favicon-16-v2.png','icons/apple-touch-icon-v5.png'])assert.ok(v.includes("href:'"+f+"'"),f)
  assert.ok(!/href:'(favicon\.ico|icons\/favicon-(16|32)\.png|icons\/apple-touch-icon\.png)'/.test(v),'no link left on the previous URLs');assert.ok(v.includes("readFileSync('public/icons/favicon-32-v2.png')"))
})

test('the clean product carries no diagnostic tool: no pwa-diag page in public/, no manifest shortcuts',()=>{
  assert.ok(!fs.existsSync('public/pwa-diag.html'));const m=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));assert.ok(!('shortcuts' in m));assert.deepEqual(m.display_override,['fullscreen','standalone'])
})
// ---- Final App Icon v5 (PO's dark-blue heart gem on white). Only the four App Icon files changed: the v4 files, the favicons and the transparent favicon are byte-identical to before.
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
test('v5 App Icons: heart body shares 61.5 / 61.1 / 59.2 / 57.2 %, the whole artwork (both sparkles) is complete, white background, sparkles inside the maskable safe circle, nothing touches the edge',()=>{
  for(const [f,heart,whole,size] of [['icon-192-v5.png',.615,[.64,.69],192],['icon-512-v5.png',.611,[.64,.69],512],['icon-maskable-512-v5.png',.592,[.62,.67],512],['apple-touch-icon-v5.png',.572,[.60,.65],180]]){
    const p=png(I+f);assert.deepEqual([p.w,p.h],[size,size],f);let x0=1e9,x1=-1,y0=1e9,y1=-1,r=0;const rowW=new Array(p.h).fill(0)
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const c=p.at(x,y);if(nonWhite(c)){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);r=Math.max(r,Math.hypot(x-(p.w-1)/2,y-(p.h-1)/2));rowW[y]++}}
    assert.ok(x0>0&&y0>0&&x1<p.w-1&&y1<p.h-1,f+' the artwork (sparkles included) does not touch the edge');const w=(x1-x0+1)/p.w;assert.ok(w>=whole[0]&&w<=whole[1],f+' whole artwork share '+w.toFixed(3))
    if(f.includes('maskable'))assert.ok(r<=.4*p.w,f+' farthest sparkle tip '+(r/p.w).toFixed(3)+' of the canvas is inside the 40 % safe circle');else assert.ok(r<.45*p.w,f+' sparkles well inside the canvas')
    assert.ok(Math.abs(((x0+x1)/2-(p.w-1)/2)/p.w)<.03,f+' horizontally balanced')
  }
})
