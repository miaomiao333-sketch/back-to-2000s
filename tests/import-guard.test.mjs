import test from 'node:test'
import assert from 'node:assert/strict'
import {capacity,sniffImage,precheck,explainStorageError,summary,LibraryFull,MAX_PER_FOLDER,MAX_FILE_BYTES} from '../src/importGuard.ts'

const bytes=(...a)=>Uint8Array.from(a)
const ascii=s=>new TextEncoder().encode(s)
test('capacity: 19 -> 1 left, 20 -> full, legacy 25 -> full with nothing "remaining"',()=>{
  assert.deepEqual(capacity(0),{count:0,limit:20,remaining:20,full:false})
  assert.equal(capacity(19).remaining,1);assert.equal(capacity(19).full,false)
  assert.equal(capacity(20).full,true);assert.equal(capacity(20).remaining,0)
  assert.equal(capacity(25).full,true);assert.equal(capacity(25).remaining,0);assert.equal(capacity(25).count,25)
  assert.equal(MAX_PER_FOLDER,20);assert.equal(MAX_FILE_BYTES,12*1024*1024)
})
test('sniffImage recognises real formats by their bytes',()=>{
  assert.equal(sniffImage(bytes(0x89,0x50,0x4e,0x47,13,10,26,10)).mime,'image/png')
  assert.equal(sniffImage(bytes(0xff,0xd8,0xff,0xe0)).mime,'image/jpeg')
  assert.equal(sniffImage(ascii('GIF89a....')).mime,'image/gif')
  assert.equal(sniffImage(Uint8Array.from([...ascii('RIFF'),0,0,0,0,...ascii('WEBPVP8 ')])).mime,'image/webp')
  assert.equal(sniffImage(Uint8Array.from([0,0,0,28,...ascii('ftypavif')])).mime,'image/avif')
})
test('sniffImage refuses SVG (even when named .png), text and unknown data',()=>{
  assert.deepEqual(sniffImage(ascii('<svg xmlns="http://www.w3.org/2000/svg"/>')),{refused:'svg'})
  assert.deepEqual(sniffImage(ascii('\uFEFF  <?xml version="1.0"?><svg/>')),{refused:'svg'})
  assert.deepEqual(sniffImage(ascii('hello world, not a picture')),{refused:'unknown'})
  assert.deepEqual(sniffImage(new Uint8Array(0)),{refused:'unknown'})
  assert.deepEqual(sniffImage(ascii('<html><body>')),{refused:'unknown'})
})
test('precheck: 12 MB limit is inclusive, SVG type and empty files are refused',()=>{
  assert.equal(precheck({size:MAX_FILE_BYTES,type:'image/png'}),null)
  assert.match(precheck({size:MAX_FILE_BYTES+1,type:'image/png'}),/12 MB/)
  assert.match(precheck({size:10,type:'image/svg+xml'}),/SVG/)
  assert.ok(precheck({size:0,type:'image/png'}))
})
test('storage errors become short plain sentences, no codes',()=>{
  const q=Object.assign(new Error('The quota has been exceeded.'),{name:'QuotaExceededError'})
  assert.match(explainStorageError(q),/storage is full/)
  assert.match(explainStorageError(Object.assign(new Error('x'),{name:'SecurityError'})),/private mode|restricted/)
  assert.match(explainStorageError(new Error('whatever')),/was not added/)
  assert.equal(explainStorageError(new LibraryFull('Folder is full')),'Folder is full')
  for(const e of [q,new Error('boom')])assert.doesNotMatch(explainStorageError(e),/Error|DOM|IDB|\d{3}/)
})
test('summary states successes and failures separately',()=>{
  assert.equal(summary(3,[]),'Added 3 photos.')
  assert.equal(summary(2,['a (damaged)','b (SVG)']),'2 added, 2 failed: a (damaged), b (SVG)')
  assert.match(summary(0,['1','2','3','4']),/4 failed: 1, 2, 3…/)
})
