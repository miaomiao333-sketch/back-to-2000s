import {useEffect,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
import eyeUrl from './zen-eye.webp'
import './zen-eye.css'
// ---- Zen hidden egg ("the watching eye"). Mounted only while Zen is the wallpaper on screen, so leaving Zen (or reloading) removes it and zeroes the count - nothing is stored anywhere. ----
// Four ordinary clicks / taps on the Buddha in the background: nothing visible happens for the first three; the fourth cuts in ONE still, frontal eye on the face (no fade, no animation, no sound,
// no tracking). It lives OUTSIDE the wallpaper layer (.world), behind every device and window, so a Snapshot (which copies .world) never contains it and it can never block a device.
// The layer reproduces the wallpaper's own "cover, centred, 10% from the top" geometry in CSS (see zen-eye.css), so the eye stays on the face at every window shape and size.
// Everything tunable is in ZEN_EGG below (image pixel coordinates of the two wallpaper files).
export const ZEN_EGG={
 clicks:4,                    // the fourth click shows the eye
 eyeScale:1.5,                // eye width = this x the face width (1.0 / 1.25 / 1.5 / 1.8 were compared; the PO chose 1.5)
 eyeAspect:465/287,           // width / height of zen-eye.webp
 d:{w:1586,h:992,face:[1374,160] as [number,number],faceW:95,fig:[[1318,28],[1430,28],[1442,200],[1500,296],[1522,392],[1236,392],[1258,296],[1318,200]] as [number,number][]},   // src/themes/zen-desktop.webp
 m:{w:853,h:1844,face:[719,190] as [number,number],faceW:62,fig:[[684,84],[756,84],[770,230],[802,300],[812,392],[640,392],[652,300],[682,230]] as [number,number][]},      // src/themes/zen-mobile.webp
}
const inside=(p:[number,number],poly:[number,number][])=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)c=!c}return c}
const SKIP='button,a,input,select,textarea,label,summary,dialog,[role=button],[role=dialog],.handset,.studioPlayer,.pocket,.sheet,.decoDrawer,.snapshotTrigger,.akiSignature,.pwMail,.pwHelp,.pwVoid'
function frameStyle(k:'d'|'m'){const g=ZEN_EGG[k];return {'--ar':g.w/g.h,'--fx':(g.face[0]/g.w*100)+'%','--fy':(g.face[1]/g.h*100)+'%','--ew':(g.faceW*ZEN_EGG.eyeScale/g.w*100)+'%'} as CSSProperties}
export function ZenEye(){
 const [shown,setShown]=useState(false),count=useRef(0),down=useRef<{x:number,y:number}|null>(null),layer=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const onDown=(e:PointerEvent)=>{down.current={x:e.clientX,y:e.clientY}}
  const onClick=(e:MouseEvent)=>{
   // one normal click / tap = one count: real (trusted) pointer clicks only, no keyboard-made clicks, no drags
   if(!e.isTrusted||e.detail===0||e.button!==0)return
   const d=down.current;down.current=null;if(d&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>10)return
   const t=e.target as Element|null;if(!t||t.closest(SKIP)||document.querySelector('main.dress'))return
   const f=Array.from(layer.current?.querySelectorAll<HTMLElement>('.zenFrame')??[]).find(x=>x.offsetParent!==null);if(!f)return
   const r=f.getBoundingClientRect(),g=ZEN_EGG[f.classList.contains('m')?'m':'d']
   if(!inside([(e.clientX-r.left)/r.width*g.w,(e.clientY-r.top)/r.height*g.h],g.fig))return
   if(++count.current>=ZEN_EGG.clicks)setShown(true)
  }
  window.addEventListener('pointerdown',onDown,true);window.addEventListener('click',onClick,true)
  return ()=>{window.removeEventListener('pointerdown',onDown,true);window.removeEventListener('click',onClick,true)}
 },[])
 return <div ref={layer} className="zenEyeLayer" aria-hidden="true">
  {(['d','m'] as const).map(k=><div key={k} className={'zenFrame '+k} style={frameStyle(k)}>{shown&&<img className="zenEye" src={eyeUrl} alt="" draggable={false}/>}</div>)}
 </div>
}
