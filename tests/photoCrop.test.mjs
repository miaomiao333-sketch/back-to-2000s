import test from 'node:test'
import assert from 'node:assert/strict'
import {CENTER,isCentered,cropCss,parseCrops,serializeCrops,withCrop,coverGeometry,dragCrop,MAX_CROPS,pruneCrops} from '../src/photoCrop.ts'
// The MP3 framing helpers main.tsx / CropAdjust.tsx really call. A crop is the CSS object-position in percent; no saved crop = centred = the old behaviour.
test('no saved crop is centred (old installs look exactly as before)',()=>{
  assert.equal(cropCss(undefined),'50% 50%');assert.equal(cropCss(CENTER),'50% 50%');assert.ok(isCentered(undefined));assert.ok(isCentered({x:50,y:50}));assert.ok(!isCentered({x:49,y:50}))
  assert.deepEqual(parseCrops(null),{});assert.deepEqual(parseCrops(''),{});assert.deepEqual(parseCrops(undefined),{})
})
test('saved crops round-trip, and a centred picture is not stored',()=>{
  const m=withCrop(withCrop({},'a',{x:20,y:80.123456}),'b',{x:50,y:50})
  assert.deepEqual(Object.keys(m),['a']);assert.equal(cropCss(m.a),'20% 80.12%')
  assert.deepEqual(parseCrops(serializeCrops(m)),{a:{x:20,y:80.12}})
  assert.deepEqual(withCrop(m,'a',{x:50,y:50}),{},'centring removes the entry')
})
test('corrupt or hostile saved data is ignored entry by entry and never throws',()=>{
  for(const raw of ['{','null','[]','"x"','123','{"a":"zz"}','{"a":[1]}','{"a":[1,2,3]}','{"a":[null,5]}','{"a":["1","2"]}','{"__proto__":[1,2]}'])assert.doesNotThrow(()=>parseCrops(raw))
  assert.deepEqual(parseCrops('{"a":"zz","b":[10,20],"c":[1e999,5]}'),{b:{x:10,y:20}})
  assert.deepEqual(parseCrops('{"a":[-30,250]}'),{a:{x:0,y:100}},'out-of-range values are clamped to 0..100')
  assert.equal(cropCss({x:NaN,y:Infinity}),'50% 50%')
  const p=parseCrops('{"__proto__":[1,2],"ok":[5,5]}');assert.equal(Object.getPrototypeOf(p),Object.prototype);assert.deepEqual(Object.keys(p),['ok'])
})
test('cover geometry: one uniform scale, never stretched; only the long axis can move',()=>{
  const wide=coverGeometry(1600,600,300,250),tall=coverGeometry(600,1600,300,250),same=coverGeometry(300,250,300,250)
  assert.ok(Math.abs(wide.w/wide.h-1600/600)<1e-9&&Math.abs(tall.w/tall.h-600/1600)<1e-9,'aspect ratio preserved')
  assert.equal(wide.h,250);assert.ok(wide.ox>0&&wide.oy===0);assert.equal(tall.w,300);assert.ok(tall.oy>0&&tall.ox===0);assert.ok(same.ox<1e-9&&same.oy<1e-9)
})
test('dragging: the picture follows the pointer; clamped; an axis with no room stays put',()=>{
  assert.deepEqual(dragCrop({x:50,y:50},-100,0,400,0),{x:75,y:50},'drag left 100 px of 400 px overhang -> window moves right')
  assert.equal(dragCrop({x:50,y:50},100,0,400,0).x,25)
  assert.equal(dragCrop({x:90,y:50},-500,0,400,0).x,100);assert.equal(dragCrop({x:10,y:50},500,0,400,0).x,0)
  assert.deepEqual(dragCrop({x:50,y:50},40,40,0,0),{x:50,y:50},'nothing to move')
  assert.deepEqual(dragCrop({x:50,y:50},-100,-60,400,200),{x:75,y:80})
})
test('stored entries are capped',()=>{
  let m={};for(let i=0;i<MAX_CROPS+25;i++)m=withCrop(m,'p'+i,{x:10,y:10})
  assert.equal(Object.keys(m).length,MAX_CROPS);assert.ok(m['p'+(MAX_CROPS+24)],'the newest survives');assert.ok(!m.p0,'the oldest is dropped')
})

test('pruneCrops forgets only pictures that no longer exist, and returns the same object when nothing changed',()=>{
  const map={a:{x:100,y:50},b:{x:20,y:50},c:{x:50,y:90}}
  const next=pruneCrops(map,['a','c','unrelated']);assert.deepEqual(Object.keys(next),['a','c']);assert.deepEqual(next.a,{x:100,y:50});assert.ok(next!==map)
  assert.equal(pruneCrops(map,['a','b','c','d']),map,'nothing to forget -> same object (no needless re-render / write)')
  assert.deepEqual(pruneCrops(map,[]),{},'an empty library forgets everything')
})
test('the cap (2000): only reached by 2000+ LIVE framed photos; stale entries no longer count once pruned',()=>{
  let m={};for(let i=0;i<MAX_CROPS;i++)m=withCrop(m,'p'+i,{x:i%49+51,y:50})
  assert.equal(Object.keys(m).length,MAX_CROPS)
  // the 401st framed photo pushes out the OLDEST framed one (this is the one case where a live photo reverts to centred)
  const over=withCrop(m,'p'+MAX_CROPS,{x:70,y:50});assert.equal(Object.keys(over).length,MAX_CROPS);assert.ok(!('p0' in over)&&'p'+MAX_CROPS in over&&'p1' in over)
  // with deleted photos pruned first, leftovers never cost a live photo its place
  const live=Array.from({length:MAX_CROPS-1},(_,i)=>'p'+(i+1)),pruned=pruneCrops(m,live);assert.equal(Object.keys(pruned).length,MAX_CROPS-1)
  assert.equal(Object.keys(withCrop(pruned,'p'+MAX_CROPS,{x:70,y:50})).length,MAX_CROPS);assert.ok('p1' in withCrop(pruned,'p'+MAX_CROPS,{x:70,y:50}))
})
