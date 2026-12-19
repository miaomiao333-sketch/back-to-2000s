// The e2e static server must never keep a port Chromium refuses (net::ERR_UNSAFE_PORT), must release every server it gave up, and must report what it did.
import test from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import {serve,isUnsafePort,UNSAFE_PORTS} from './e2e/static-server.mjs'

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'static-server-test-'));fs.writeFileSync(path.join(dir,'index.html'),'<p>ok</p>')
const listening=port=>new Promise(r=>{const s=net.connect(port,'127.0.0.1');s.once('connect',()=>{s.destroy();r(true)});s.once('error',()=>r(false))})

test('restricted ports are recognised: the IRC range that failed in practice and the other Chromium-blocked ports',()=>{
  for(const p of [6665,6666,6667,6668,6669,6000,6566,6679,6697,10080,5060,5061,4045,3659,1719,1720,1723,2049,25,22,21,1])assert.equal(isUnsafePort(p),true,String(p))
  for(const p of [80,443,3000,5173,8080,8000,9222,49152,50000,65535])assert.equal(isUnsafePort(p),false,String(p))
  assert.ok(UNSAFE_PORTS.size>=80)
})

test('a restricted port that the system hands out is closed and replaced by a usable one',async()=>{
  const asked=[6667,6668,6669,0],site=await serve(dir,'/',{pickPort:()=>asked.shift()})
  try{
    assert.equal(isUnsafePort(site.port),false);assert.equal(asked.length,0,'it kept trying until the system gave a port')
    assert.equal(site.url,'http://127.0.0.1:'+site.port+'/')
    const res=await fetch(site.url);assert.equal(res.status,200);assert.match(await res.text(),/ok/)
    for(const p of [6667,6668,6669])assert.equal(await listening(p),false,p+' must not be left open by the abandoned servers')
  }finally{await site.close()}
})

test('gives up with a clear message after the retry limit, leaving nothing open',async()=>{
  await assert.rejects(()=>serve(dir,'/',{pickPort:()=>6667,maxTries:3}),/no usable port after 3 tries.*6667 \(restricted by Chromium\)/)
  assert.equal(await listening(6667),false)
})

test('ports stay dynamic: two servers get different usable ports and close() is repeatable and frees the port',async()=>{
  const a=await serve(dir,'/'),b=await serve(dir,'/back-to-2000s/')
  assert.notEqual(a.port,b.port);assert.equal(isUnsafePort(a.port)||isUnsafePort(b.port),false)
  assert.equal((await fetch(b.url)).status,200)
  await a.close();await a.close();await b.close()
  assert.equal(await listening(a.port),false);assert.equal(await listening(b.port),false)
})
