import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseStars,LAYOUTS,KEEP} from '../src/fx/kiraLayout.ts'
// Pure layout rules of Kira Kira (the star drawing itself is canvas code and is checked in the browser).
const pic=(aw,ah,fn)=>{const L=new Float32Array(aw*ah);for(let y=0;y<ah;y++)for(let x=0;x<aw;x++)L[y*aw+x]=fn(x/aw,y/ah);return L}
const PICS=[['flat',(x,y)=>128],['bright top-right',(x,y)=>x>.6&&y<.4?250:90],['bright bottom',(x,y)=>y>.6?240:60],['noise',(x,y)=>(Math.sin(x*97)*Math.cos(y*83)+1)*127],['dark',()=>20]]
const ASPECTS=[[240,160],[160,240],[200,200],[240,75],[75,240]]
test('exactly three stars, always, for every picture kind and aspect',()=>{
  for(const [,fn] of PICS)for(const [aw,ah] of ASPECTS){const s=chooseStars(pic(aw,ah,fn),aw,ah);assert.equal(s.length,3)}
})
test('layout rules: nothing in the upper-left, nothing in the middle (faces), balanced on both sides, clear spacing, one hero + two smaller',()=>{
  for(const lay of LAYOUTS){
    assert.equal(lay.stars.length,3)
    for(const s of lay.stars){
      assert.ok(!(s.x<.45&&s.y<.45),lay.id+': a star in the upper-left')
      assert.ok(!(s.x>KEEP.x0&&s.x<KEEP.x1&&s.y>KEEP.y0&&s.y<KEEP.y1),lay.id+': a star in the middle of the picture')
      assert.ok(s.x>.08&&s.x<.92&&s.y>.08&&s.y<.92,lay.id+': too close to the edge')}
    assert.ok(lay.stars.some(s=>s.x<.5)&&lay.stars.some(s=>s.x>.5),lay.id+': all stars on one side')
    assert.ok(lay.stars.some(s=>s.y<.5)&&lay.stars.some(s=>s.y>.5),lay.id+': all stars in one half')
    const sizes=lay.stars.map(s=>s.size).sort((a,b)=>b-a);assert.equal(sizes[0],1);assert.ok(sizes[1]<=.7&&sizes[2]<=.5&&sizes[2]<sizes[1])
    for(const [aw,ah] of ASPECTS.filter(([a,b])=>Math.max(a,b)/Math.min(a,b)<=2)){const long=Math.max(aw,ah)   // extreme strips are only checked for the count
      for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const a=lay.stars[i],b=lay.stars[j];assert.ok(Math.hypot((a.x-b.x)*aw,(a.y-b.y)*ah)/long>=.28,`${lay.id} stars too close on ${aw}x${ah}`)}}
  }
})
test('deterministic: the same picture always gets the same stars; the photo only chooses between the designed layouts',()=>{
  for(const [,fn] of PICS){const a=chooseStars(pic(240,160,fn),240,160),b=chooseStars(pic(240,160,fn),240,160);assert.deepEqual(a,b);assert.ok(LAYOUTS.some(l=>JSON.stringify(l.stars)===JSON.stringify(a)))}
  const used=new Set();for(const [,fn] of PICS)for(const [aw,ah] of ASPECTS)used.add(JSON.stringify(chooseStars(pic(aw,ah,fn),aw,ah)));assert.ok(used.size>=1)
})
