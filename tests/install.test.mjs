import test from 'node:test'
import assert from 'node:assert/strict'
import {decide} from '../src/install.ts'
const base={standalone:false,hasManifest:true,ua:'Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36',platform:'Win32',touchPoints:0,canPrompt:false}
const d=o=>decide({...base,...o})
test('install guidance picks the right path and never invites an installed or portable copy',()=>{
  assert.equal(d({standalone:true,canPrompt:true}),'installed')          // already an app: no invitation, even if the browser still offers the event
  assert.equal(d({hasManifest:false,canPrompt:true}),'unavailable')      // portable single file / file://
  assert.equal(d({canPrompt:true}),'prompt')
  assert.equal(d({}),'manual')
  assert.equal(d({ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit Safari/604.1'}),'ios')
  assert.equal(d({ua:'Mozilla/5.0 (Macintosh) Safari',platform:'MacIntel',touchPoints:5}),'ios')   // iPadOS reports a Mac
  assert.equal(d({ua:'Mozilla/5.0 (Macintosh) Safari',platform:'MacIntel',touchPoints:0}),'manual') // real Mac
  for(const ua of ['Mozilla/5.0 (iPhone) Barcelona 320.0.0','Mozilla/5.0 (Linux; Android 14; wv) Instagram 300','Mozilla/5.0 (iPhone) FBAN/FBIOS','Mozilla/5.0 (iPhone) Line/14.0'])
    assert.equal(d({ua,canPrompt:true}),'in-app',ua)
})
