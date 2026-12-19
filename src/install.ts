// "Add to Home Screen / Install App" support. Nothing here ever opens a prompt by itself: the browser's install event is only remembered, and used when the visitor presses the button
// in the Credits window. No network request, no storage, no service worker (the app is installable, not offline-capable).
interface InstallEvent extends Event{prompt():Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>}
let deferred:InstallEvent|null=null,installed=false
const listeners=new Set<()=>void>(),notify=()=>listeners.forEach(f=>f())
if(typeof window!=='undefined'){
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e as InstallEvent;notify()})
  window.addEventListener('appinstalled',()=>{installed=true;deferred=null;notify()})
}
export type InstallKind='unavailable'|'installed'|'in-app'|'prompt'|'ios'|'manual'
export interface Env{standalone:boolean,hasManifest:boolean,ua:string,platform:string,touchPoints:number,canPrompt:boolean}
/** pure decision, unit-tested */
export function decide(e:Env):InstallKind{
  if(e.standalone)return 'installed'
  if(!e.hasManifest)return 'unavailable'                       // portable single file / file:// : no manifest is shipped
  if(/Barcelona|Threads|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|MicroMessenger|; wv\)/i.test(e.ua))return 'in-app'
  if(e.canPrompt)return 'prompt'
  if(/iPhone|iPad|iPod/.test(e.ua)||(e.platform==='MacIntel'&&e.touchPoints>1))return 'ios'
  return 'manual'
}
export function currentKind():InstallKind{
  if(installed)return 'installed'
  const nav=navigator as Navigator&{standalone?:boolean}
  const standalone=nav.standalone===true||['standalone','fullscreen','minimal-ui'].some(m=>matchMedia(`(display-mode: ${m})`).matches)
  return decide({standalone,hasManifest:!!document.querySelector('link[rel="manifest"]')&&/^https?:$/.test(location.protocol),ua:navigator.userAgent,platform:navigator.platform,touchPoints:navigator.maxTouchPoints,canPrompt:!!deferred})
}
export const onInstallChange=(f:()=>void)=>{listeners.add(f);return()=>{listeners.delete(f)}}
export async function promptInstall():Promise<'accepted'|'dismissed'|'none'>{
  const e=deferred;if(!e)return 'none'
  deferred=null;notify();await e.prompt();const r=await e.userChoice;if(r.outcome==='accepted'){installed=true;notify()};return r.outcome
}
