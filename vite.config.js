import {defineConfig} from 'vite'
import fs from 'node:fs'
// Two build flavours:
//  npm run build      portable: ONE self-contained index.html (everything inlined, opens from file://). The FX engine is bundled in (no lazy chunk).
//  npm run build:web  hosted: separate hashed files, the FX engine / worker load on demand, images are real files (cacheable).

// A lazy chunk cannot exist in the single-file build, so there the FX loader becomes a plain static import.
const staticEngine={name:'portable-static-fx-engine',enforce:'pre',transform(code,id){
  if(/[\\/]fx[\\/]loadEngine\.ts$/.test(id))return "import * as engine from './engine'\nexport const loadEngine=()=>Promise.resolve(engine)\n"
}}
const portable={name:'portable-preview',enforce:'post',generateBundle(_,bundle){
 const html=bundle['index.html'];if(!html)return
 let page=String(html.source)
 for(const [name,file] of Object.entries(bundle)){
 if(file.type==='chunk'){page=page.replace(/<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/,()=>'<script type="module">'+file.code.replace(/<\/script/gi,'<\\/script')+'</script>');delete bundle[name]}
 else if(name.endsWith('.css')){page=page.replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+file.source+'</style>');delete bundle[name]}
 }
 html.source=page
}}
// Hosted build / dev server: manifest + icons are real files next to the page. The links are RELATIVE, so the site works at a domain root and in a sub-directory (/back-to-2000s/). No domain is written anywhere.
// Social-share metadata (hosted build only; the portable file has no image). The page URL is not decided yet: set SITE_URL at build time (e.g. SITE_URL=https://example.pages.dev/ npm run build:web)
// and og:url, the canonical link and ABSOLUTE og:image / twitter:image URLs are written. Without it the image path stays relative and no og:url / canonical is written (nothing is invented).
const OG_ALT='Back to 2000s: pink and purple glossy metallic title lettering with a pixel outline, framed like a retro blue computer window with minimise, maximise and close buttons, surrounded by colourful jewel hearts, gems and sparkles over a blue sky, white clouds and green hills.'
const siteUrl=(process.env.SITE_URL||'').trim().replace(/\/*$/,'/')
const OG_VERSION=3   // bump when og-cover.jpg changes: social platforms cache the old picture by URL
const ogTags=()=>{const file='og-cover.jpg?v='+OG_VERSION,img=siteUrl==='/'?file:siteUrl+file,t=[
 {tag:'meta',attrs:{property:'og:image',content:img}},{tag:'meta',attrs:{property:'og:image:width',content:'1200'}},{tag:'meta',attrs:{property:'og:image:height',content:'630'}},{tag:'meta',attrs:{property:'og:image:type',content:'image/jpeg'}},{tag:'meta',attrs:{property:'og:image:alt',content:OG_ALT}},
 {tag:'meta',attrs:{name:'twitter:image',content:img}},{tag:'meta',attrs:{name:'twitter:image:alt',content:OG_ALT}}]
 if(siteUrl!=='/'){t.push({tag:'meta',attrs:{property:'og:url',content:siteUrl}},{tag:'link',attrs:{rel:'canonical',href:siteUrl}})}
 return t.map(x=>({...x,injectTo:'head'}))}
const pwaLinks={name:'pwa-links',transformIndexHtml:{order:'post',handler:(html)=>({html:html.replace('<meta name="twitter:card" content="summary">','<meta name="twitter:card" content="summary_large_image">'),tags:[...pwaTags(),...ogTags()]})}}
const pwaTags=()=>[
 {tag:'link',attrs:{rel:'icon',href:'favicon-v2.ico',sizes:'48x48'},injectTo:'head'},
 {tag:'link',attrs:{rel:'icon',type:'image/png',href:'icons/favicon-32-v2.png',sizes:'32x32'},injectTo:'head'},
 {tag:'link',attrs:{rel:'icon',type:'image/png',href:'icons/favicon-16-v2.png',sizes:'16x16'},injectTo:'head'},
 {tag:'link',attrs:{rel:'apple-touch-icon',href:'icons/apple-touch-icon-v5.png'},injectTo:'head'},
 {tag:'link',attrs:{rel:'manifest',href:'manifest.webmanifest'},injectTo:'head'},
 {tag:'meta',attrs:{name:'mobile-web-app-capable',content:'yes'},injectTo:'head'},
 {tag:'meta',attrs:{name:'apple-mobile-web-app-capable',content:'yes'},injectTo:'head'},
 {tag:'meta',attrs:{name:'apple-mobile-web-app-title',content:'Back to 2000s'},injectTo:'head'},
 {tag:'meta',attrs:{name:'apple-mobile-web-app-status-bar-style',content:'default'},injectTo:'head'}]
// Portable single file: no manifest and no external request. Only a tiny inline (data:) tab icon, so the tab is recognisable.
const portableIcon={name:'portable-favicon',transformIndexHtml:()=>[{tag:'link',attrs:{rel:'icon',type:'image/png',href:'data:image/png;base64,'+fs.readFileSync('public/icons/favicon-32-v2.png').toString('base64')},injectTo:'head'}]}
export default defineConfig(({mode})=>mode==='web'
 ?{base:'./',build:{assetsInlineLimit:4096,outDir:'dist-web'},plugins:[pwaLinks]}
 :{base:'./',publicDir:false,build:{assetsInlineLimit:2000000},plugins:[staticEngine,portableIcon,portable]})
