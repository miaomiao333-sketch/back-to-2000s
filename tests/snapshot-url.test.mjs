import test from 'node:test'
import assert from 'node:assert/strict'
import {absolutizeCssUrls,fetchableUrls,resolveAgainst,isSelfContained} from '../src/snapshotUrl.ts'

// The three real deployment shapes: site root, a sub-directory, and a local file. The stylesheet always lives in <base>/assets/ and says url(./x.webp).
const roots=['https://example.test/','https://example.test/back-to-2000s/','https://example.test/a/b/c/']
for(const root of roots){
  test('relative url() resolves against the stylesheet, not the page: '+root,()=>{
    const sheet=root+'assets/index-AbCd1234.css',page=root+'index.html'
    const out=absolutizeCssUrls('.a{background:url(./paint-shell-xyz.webp)}',sheet)
    assert.equal(out,'.a{background:url("'+root+'assets/paint-shell-xyz.webp")}')
    assert.notEqual(new URL('./paint-shell-xyz.webp',page).href,root+'assets/paint-shell-xyz.webp','resolving against the page is the old (wrong) behaviour')
  })
}
test('forms of url(): quoted, unquoted, spaces, ../ and root-relative',()=>{
  const sheet='https://example.test/site/assets/a.css'
  assert.equal(absolutizeCssUrls("x{b:url( 'img/a.png' )}",sheet),'x{b:url(\'https://example.test/site/assets/img/a.png\')}')
  assert.equal(absolutizeCssUrls('x{b:url("../m/b.webp")}',sheet),'x{b:url("https://example.test/site/m/b.webp")}')
  assert.equal(absolutizeCssUrls('x{b:url(/abs/c.webp)}',sheet),'x{b:url("https://example.test/abs/c.webp")}')
  assert.equal(absolutizeCssUrls('x{b:url(https://example.test/z.webp)}',sheet),'x{b:url(https://example.test/z.webp)}')   // already absolute: unchanged
})
test('data:, blob: and #fragment urls are never touched',()=>{
  const css='a{b:url(data:image/webp;base64,AAAA)}c{d:url("blob:https://example.test/1-2")}e{filter:url(#paint-shell)}'
  assert.equal(absolutizeCssUrls(css,'https://example.test/assets/a.css'),css)
  for(const u of ['data:x','DATA:x','blob:y','#frag','about:blank'])assert.ok(isSelfContained(u),u)
  assert.equal(resolveAgainst('data:x','https://e.test/'),'data:x')
})
test('portable single file (file://) with data: assets stays byte-identical',()=>{
  const css='.s{background:url(data:image/webp;base64,UklGRg==) center/cover}'
  assert.equal(absolutizeCssUrls(css,'file:///C:/dist/index.html'),css)
})
test('dev-server style absolute paths resolve on the dev origin',()=>{
  assert.equal(absolutizeCssUrls('a{b:url(/src/media/shell.webp)}','http://127.0.0.1:5173/src/style.css'),'a{b:url("http://127.0.0.1:5173/src/media/shell.webp")}')
})
test('fetchableUrls lists each real asset once and skips self-contained ones',()=>{
  const css='a{b:url("https://e.test/x.webp")}c{d:url(https://e.test/x.webp)}e{f:url(#g)}h{i:url(data:image/png;base64,AA)}j{k:url(https://e.test/y.webp)}'
  assert.deepEqual(fetchableUrls(css),['https://e.test/x.webp','https://e.test/y.webp'])
})
test('malformed values are returned unchanged instead of throwing',()=>{
  assert.equal(resolveAgainst('http://[bad','https://e.test/'),'http://[bad')
  assert.doesNotThrow(()=>absolutizeCssUrls('a{b:url(http://[bad)}','https://e.test/a.css'))
})
