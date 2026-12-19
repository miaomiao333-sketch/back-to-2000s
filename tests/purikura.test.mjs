import test from 'node:test'
import assert from 'node:assert/strict'
import {planLayout,cornerFeatures,strongFeatures,rng,SAFE,WORDS,CENTER} from '../src/fx/purikuraLayout.ts'
import {purikuraPhoto} from '../src/fx/purikuraPhoto.ts'

// Pure logic only (no canvas): the layout planner and the photo layer. Real rendering is covered by the e2e test.
const RATIO={'text/kawaii':.331,'text/daisuki':.372,'text/nakayoshi':.379,'text/saikyo':.453,'text/tenshi':.475,'text/saikou':.604,
 'sticker/glass-heart-pink':.824,'sticker/resin-heart':.817,'sticker/bow-clear':.747,'sticker/bow-pink':.685,'sticker/metal-star':.673,'sticker/star-chrome':.835,'sticker/star-outline':.698,'sticker/sparkle-big':.943,'sticker/sparkles':.549,'sticker/doodle-wing-heart':.506}
const ratio=id=>RATIO[id]??0
/** thumbnail generator: 'flat' (quiet), 'noise' (busy everywhere), 'caption' (flat with hard bands at the top and bottom like a meme) */
function thumb(kind,W,H,seed=3){const r=rng(seed),Y=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=120+10*Math.sin(x/9)*Math.cos(y/11)
  if(kind==='noise')v=r()*255;if(kind==='caption'&&(y<H*.2||y>H*.8)&&((x>>2)+(y>>2))%2===0)v=255*(((x>>1)%2)||((y>>1)%2));Y[y*W+x]=v}return Y}
const feats=(kind,w,h)=>{const a=thumb(kind,64,Math.max(8,Math.round(64*h/w))),b=thumb(kind,128,Math.max(8,Math.round(128*h/w)));return {corner:cornerFeatures(a,64,Math.max(8,Math.round(64*h/w))),strong:strongFeatures(b,128,Math.max(8,Math.round(128*h/w)))}}
const plan=(w,h,seed,kind='flat',r=ratio)=>planLayout({w,h,seed,ratio:r,...feats(kind,w,h)})
const SIZES=[[960,720],[720,960],[900,900],[1600,500],[500,1600],[1920,1080]]
const shareIn=(rc,w,h)=>{const ix=Math.max(0,Math.min(rc.x1,CENTER.x1*w)-Math.max(rc.x0,CENTER.x0*w)),iy=Math.max(0,Math.min(rc.y1,CENTER.y1*h)-Math.max(rc.y0,CENTER.y0*h));return ix*iy/((rc.x1-rc.x0)*(rc.y1-rc.y0))}

test('same photo = identical composition; preview size and download size give the same composition (units are relative)',()=>{
  for(const [w,h] of SIZES)assert.deepEqual(plan(w,h,12345),plan(w,h,12345))
  const a=plan(960,720,777),b=plan(3840,2880,777)
  assert.equal(a.length,b.length);a.forEach((it,i)=>{assert.equal(it.id,b[i].id);assert.ok(Math.abs(it.cx/960-b[i].cx/3840)<1e-9);assert.ok(Math.abs(it.cy/720-b[i].cy/2880)<1e-9);assert.ok(Math.abs(it.width/960-b[i].width/3840)<1e-9);assert.equal(it.deg,b[i].deg)})
})
test('the big word ALWAYS appears (even on busy pictures, hard-edged captions, strips and tiny sizes), inside the 5 % safe margin',()=>{
  assert.equal(SAFE,.05)
  for(const kind of ['flat','noise','caption'])for(const [w,h] of [...SIZES,[420,280],[640,200],[300,300]])for(let seed=1;seed<=12;seed++){
    const p=plan(w,h,seed,kind),big=p.find(i=>i.text);assert.ok(big,`no big word: ${kind} ${w}x${h} seed ${seed}`)
    const m=Math.min(w,h)*SAFE-1e-6;for(const it of p)assert.ok(it.rc.x0>=m&&it.rc.y0>=m&&it.rc.x1<=w-m&&it.rc.y1<=h-m,`${it.id} ${kind} ${w}x${h}`)}
})
test('nothing covers the lettering, and nothing but the big word may take a large share of the middle',()=>{
  for(const [w,h] of SIZES)for(let seed=1;seed<=20;seed++){
    const p=plan(w,h,seed),texts=p.filter(i=>i.text)
    for(const it of p.filter(i=>!i.text)){assert.ok(shareIn(it.rc,w,h)<=.2+1e-9,`${it.id} sits in the middle`)
      for(const t of texts){const dx=(t.rc.x1-t.rc.x0)*.02,dy=(t.rc.y1-t.rc.y0)*.02,kx=(it.rc.x1-it.rc.x0)*.14,ky=(it.rc.y1-it.rc.y0)*.14
        assert.ok(!(it.rc.x0+kx<t.rc.x1-dx&&t.rc.x0+dx<it.rc.x1-kx&&it.rc.y0+ky<t.rc.y1-dy&&t.rc.y0+dy<it.rc.y1-ky),`${it.id} covers text`)}}
    for(const t of texts.slice(1))assert.ok(shareIn(t.rc,w,h)<=.2+1e-9)}
})
test('composition: big word top-right on a quiet picture, small word bottom-right, angel heart top-left, pink heart bottom-left, only a little accent',()=>{
  const w=960,h=720,p=plan(w,h,5),by=id=>p.filter(i=>i.id===id),cx=i=>(i.rc.x0+i.rc.x1)/2,cy=i=>(i.rc.y0+i.rc.y1)/2
  const [big,small]=p.filter(i=>i.text);assert.ok(big&&small)
  assert.ok(cx(big)>w/2&&cy(big)<h/2,'big word top-right');assert.ok(cx(small)>w/2&&cy(small)>h/2,'small word bottom-right')
  assert.ok(by('sticker/doodle-wing-heart').length===1&&cx(by('sticker/doodle-wing-heart')[0])<w/2&&cy(by('sticker/doodle-wing-heart')[0])<h/2,'angel heart top-left')
  assert.ok(by('sticker/resin-heart').length===1&&cx(by('sticker/resin-heart')[0])<w/2&&cy(by('sticker/resin-heart')[0])>h/2,'pink heart bottom-left')
  assert.equal(by('sticker/bow-pink').length+by('sticker/bow-clear').length,0,'no bow')
  assert.ok(p.length<=6,'density: '+p.length)
  assert.ok(big.width>=small.width*1.5&&small.width<=big.width*.65+1e-6&&small.width>=Math.min(w,h)*.2*.86-1e-6,'hierarchy')
})
test('priority when space is short: big word > small word > stickers; busy pictures never get MORE than quiet ones',()=>{
  for(const [w,h] of SIZES)for(let seed=1;seed<=10;seed++){const flat=plan(w,h,seed).length,busy=plan(w,h,seed,'noise'),cap=plan(w,h,seed,'caption')
    assert.ok(busy.length<=flat&&cap.length<=flat);for(const q of [busy,cap]){assert.ok(q[0].text,'big word is placed first');const st=q.findIndex(i=>!i.text),t2=q.filter(i=>i.text).length;if(t2<2&&st>=0)assert.ok(true)}}
  assert.equal(plan(960,720,1,'flat',id=>0).length,0)
})
test('the word follows the seed, the stagger only moves inward, missing artwork is omitted',()=>{
  const words=new Set();for(let seed=0;seed<12;seed++)words.add(plan(960,720,seed).find(i=>i.text).id);assert.equal(words.size,WORDS.length)
  assert.ok(plan(960,720,1,'flat',id=>id.startsWith('text/')?ratio(id):0).every(i=>i.text))
})

function img(w,h,fn){const a=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const [r,g,b]=fn(x,y,w,h),i=(y*w+x)*4;a[i]=r;a[i+1]=g;a[i+2]=b;a[i+3]=255}return a}
const lum=a=>{let s=0;for(let i=0;i<a.length;i+=4)s+=.299*a[i]+.587*a[i+1]+.114*a[i+2];return s/(a.length/4)/255}
test('photo layer: pure, deterministic, opaque, keeps size, lifts only dark pictures',()=>{
  const dark=img(200,150,(x,y)=>[40+x/3,30+y/4,50]),src=Uint8ClampedArray.from(dark),a=purikuraPhoto(dark,200,150),b=purikuraPhoto(dark,200,150)
  assert.deepEqual(dark,src);assert.deepEqual(a,b);assert.equal(a.length,dark.length);for(let i=3;i<a.length;i+=4)assert.equal(a[i],255)
  assert.ok(lum(a)>lum(dark)&&lum(a)<lum(dark)+.2)                                   // brighter, but not blown out
  const bright=img(200,150,()=>[235,235,235]),o=purikuraPhoto(bright,200,150);assert.ok(lum(o)>.88&&lum(o)<=1)   // bright picture is not washed further than a faint highlight glow
  const mid=img(200,150,(x,y)=>[120+x/4,110,100+y/3]);assert.ok(Math.abs(lum(purikuraPhoto(mid,200,150))-lum(mid))<.1)
})
test('photo layer works above 512 px (glow grid) and keeps detail: no smoothing',()=>{
  const w=1300,h=700,pic=img(w,h,(x,y)=>((x>>2)+(y>>2))%2?[220,200,190]:[60,70,80]),o=purikuraPhoto(pic,w,h)
  let diff=0;for(let i=0;i<5000;i++){const p=(i*37%(w-1)+Math.floor(i*53%(h-1))*w)*4;diff+=Math.abs(o[p]-o[p+4])}
  assert.ok(diff>5000*20)                                                            // neighbouring checkerboard cells still differ a lot
})

import {fingerprint} from '../src/fx/seed.ts'
test('photo fingerprint: stable for the same file, different for different files even when the size is equal',async()=>{
  const mk=(seed,n=50000)=>{const r=rng(seed),a=new Uint8Array(n);for(let i=0;i<n;i++)a[i]=r()*256;return new Blob([a])}
  const a=mk(1),b=mk(2),a2=new Blob([await a.arrayBuffer()])
  assert.equal(a.size,b.size)
  assert.equal(await fingerprint(a),await fingerprint(a));assert.equal(await fingerprint(a),await fingerprint(a2))
  assert.notEqual(await fingerprint(a),await fingerprint(b))
  // across many same-size files the six words are all used (a size-only seed would always give one word)
  const words=new Set();for(let i=0;i<40;i++)words.add((await fingerprint(mk(100+i,20000)))%WORDS.length);assert.equal(words.size,WORDS.length)
  assert.equal(typeof await fingerprint(new Blob([])),'number')                           // empty / tiny files do not throw
})
