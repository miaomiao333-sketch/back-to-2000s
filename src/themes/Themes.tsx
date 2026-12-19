import {priorVisit} from '../firstVisit'
import type {CSSProperties} from 'react'
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {hush} from '../sfx'
import {ZenEye} from './ZenEye'
import './themes.css'
import './pink-webcore.css'

export const themes=[
 ['paper','Paper White'],['dreamcore-desktop','Dreamcore Desktop'],['old-web-cute','Kawaii Pixel'],
 ['neo-digital-dream','Neo Digital Dream'],['heisei-pop','Heisei Pop'],['zen','Zen'],['pink-webcore','Pink Webcore'],['black','Black']
] as const
type Theme=typeof themes[number][0]
type Device='phone'|'mp3'
export type Preferences={version:1,sync:boolean,phone:Theme,mp3:Theme}
const key='mt.background.v1'
const first:Theme=priorVisit==='legacy'?'dreamcore-desktop':'paper'
const assets=import.meta.glob<string>('./*.webp',{eager:true,query:'?url',import:'default'})
function image(id:Theme,layout='desktop'){if(id==='paper'||id==='black')return 'none';return 'url("'+assets['./'+id+'-'+layout+'.webp']+'")'}
function valid(value:unknown):Theme{return themes.find(([id])=>id===value)?.[0]??first}
export function normalize(raw:Partial<Preferences>|null):Preferences{
 const phone=valid(raw?.phone),sync=raw?.sync===true
 return {version:1,sync,phone,mp3:sync?phone:valid(raw?.mp3)}
}
function load(){try{return normalize(JSON.parse(localStorage.getItem(key)??'null'))}catch{return normalize(null)}}
export function useThemes(){
 const [saved,S]=useState(load),[draft,D]=useState(saved)
 function finish(commit:boolean){if(commit){localStorage.setItem(key,JSON.stringify(draft));S(draft)}else D(saved)}
 return {saved,draft,update:D,finish}
}
export type ThemeEditor=ReturnType<typeof useThemes>
// Pink Webcore is a browser window rebuilt from slices of the approved artwork (see pink-webcore.css), so it never stretches at any aspect ratio.
// It lives inside .world, so the memorial-photo export (which clones .world) carries it along without any change to that code.
// Compact Browser: when the page area left by the full browser frame is too short for the largest device (the open phone at its smallest size), the menu bar,
// toolbar and status bar are dropped (see pink-webcore.css) and the devices get the room. Decided from the real available space on every resize, never from a fixed resolution.
const OPEN_PHONE_MIN=489   // px: the open phone's height at its smallest width
// The decision uses the LARGE viewport height (100lvh = the height with a phone browser's address bar collapsed, measured with a hidden probe), never window.innerHeight: in a phone browser innerHeight
// shrinks and grows every time the address bar slides in or out, which used to flip Compact Browser (and hide New Mail!) while scrolling. In an installed app / fullscreen / on a desktop lvh equals innerHeight.
function useCompact(){
 useLayoutEffect(()=>{
  const body=document.body,probe=document.createElement('div')
  probe.setAttribute('aria-hidden','true');probe.style.cssText='position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none'
  body.appendChild(probe)
  const decide=()=>{
   const w=window.innerWidth,h=Math.max(probe.offsetHeight||0,window.innerHeight)
   const narrowPortrait=w<900&&h>w   // those layouts keep a 66px band below the device for the signature / Snapshot / notification
   const u=Math.min(w/1200,h/1400,.8)
   const room=h-328*u,need=OPEN_PHONE_MIN+12+(narrowPortrait?66:0)
   body.toggleAttribute('data-pw-compact',room<need)
   body.toggleAttribute('data-pw-nomail',h>w&&h<=640)   // very short portrait screens: no room for New Mail! (stable, from the same large-viewport height)
  }
  decide();window.addEventListener('resize',decide)
  return ()=>{window.removeEventListener('resize',decide);body.removeAttribute('data-pw-compact');body.removeAttribute('data-pw-nomail');probe.remove()}
 },[])
}
// Snapshot spot: the top right of the page area is its home. Only where the top-right label would really touch the device (the phone or the MP3, frame included) - the MP3 on a phone-sized portrait screen,
// a short screen - it takes the bottom spare spot instead (left of New Mail! when that is shown). Decided from the real boxes on every resize / device change; the sizes are never changed.
function useSnapshotSpot(){
 useLayoutEffect(()=>{
  const body=document.body;let raf=0,t=0
  const decide=()=>{
   body.removeAttribute('data-pw-snap')   // measure the top-right home first
   const s=document.querySelector('.snapshotTrigger'),d=document.querySelector('main .handset,main .studioPlayer')
   if(!s||!d)return
   const a=s.getBoundingClientRect(),b=d.getBoundingClientRect()
   if(!(a.left<b.right+1&&a.right>b.left-1&&a.top<b.bottom+1&&a.bottom>b.top-1))return
   const m=document.querySelector('.pwMail')
   body.setAttribute('data-pw-snap',m&&getComputedStyle(m).display!=='none'?'bottom-mail':'bottom')
  }
  const later=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(decide);clearTimeout(t);t=window.setTimeout(decide,900)}
  decide()
  const mo=new MutationObserver(later);mo.observe(body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']})
  window.addEventListener('resize',later);document.addEventListener('transitionend',later,true);document.addEventListener('animationend',later,true)
  return ()=>{mo.disconnect();window.removeEventListener('resize',later);document.removeEventListener('transitionend',later,true);document.removeEventListener('animationend',later,true);cancelAnimationFrame(raf);clearTimeout(t);body.removeAttribute('data-pw-snap')}
 },[])
}
function Browser(){
 useCompact()
 useSnapshotSpot()
 const row=(c:string)=><div className={'pwRow '+c}><b/><b/><b/></div>
 return <div className="pw"><div className="pwTop">{row('a')}{row('b')}{row('c')}</div><div className="pwBody"><b className="pwEdge"/><b className="pwPage"><b className="pwHearts"/></b><b className="pwBar"><b/><b/><b/></b></div><div className="pwStatus"><b/><b/><b/></div></div>
}
// The hidden easter egg, only mounted while Pink Webcore is the active wallpaper: it starts fresh every time the wallpaper is selected again.
// ---- Eye mode: one main eye first, then single background eyes surface one by one; every iris follows the mouse a little ----------------------------------------------
// Every eye is three stacked layers (sclera / iris+pupil / lid shadow, see art-masters/pink-webcore/build-eyes.py). Only the iris layer moves.
const EYE_KINDS=['main',0,1,2,3,4,5] as const
type EyeSpec={x:number,y:number,w:number,v:number,flip:boolean,tilt:number,o:number,del:number,dur:number,rx:number,ry:number}
function rng(seed:number){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
// A loosely staggered, jittered grid of single eyes over a W x H page area (about 40-60 eyes, smaller and fainter than the main eye). Delays spread outward from the mail window (bottom right) so the eyes seem to creep across the page:
// the first background eye appears about 0.2-0.3 s after the main eye starts, the last one is fully in at about 1.3 s.
function layoutEyes(W:number,H:number,ox=W*.85,oy=H*.95):EyeSpec[]{   // ox, oy: where the creeping starts = the centre of the New Mail! envelope, measured in the page area
 let w=Math.max(84,Math.min(130,W/9));while(W*H/(w*w*.957)>70&&w<180)w+=4   // big or tall pages get bigger eyes, not more of them (about 90 at most)
 const rnd=rng(2000),px=w*1.45,py=w*.66,list:EyeSpec[]=[],far=Math.hypot(W,H)
 for(let r=0;r<=Math.ceil(H/py);r++)for(let c=-1;c<=Math.ceil(W/px);c++){
  const x=(c+(r%2?.5:0))*px+(rnd()-.5)*.4*px,y=r*py+(rnd()-.5)*.36*py,s=w*(.8+rnd()*.35)
  if(x<-s*.3||x>W+s*.3||y<-s*.2||y>H+s*.2)continue
  const nd=Math.min(1,Math.hypot(ox-x,oy-y)/far)
  list.push({x,y,w:s,v:Math.floor(rnd()*6),flip:rnd()<.5,tilt:(rnd()-.5)*20,o:.5+rnd()*.25,del:.2+.55*nd+rnd()*.16,dur:.34+rnd()*.12,rx:(rnd()-.5)*.03,ry:(rnd()-.5)*.02})
 }
 return list
}
function Eye({kind,spec}:{kind:typeof EYE_KINDS[number],spec?:EyeSpec}){
 const style=spec?{'--x':spec.x+'px','--y':spec.y+'px','--w':spec.w+'px','--r':spec.tilt+'deg','--f':spec.flip?-1:1,'--o':spec.o,'--del':spec.del+'s','--dur':spec.dur+'s'} as CSSProperties:undefined
 return <span className={'pwEye v'+kind} style={style} data-flip={spec?.flip?'1':'0'} data-tilt={spec?.tilt??0} data-rx={spec?.rx??0} data-ry={spec?.ry??0}>
  <i className="pwEyeBase"/><i className="pwEyeMask"><i className="pwIris"/><i className="pwLid"/></i></span>
}
// Gaze: restrained, like peeking, not glaring. The iris shifts at most 6.5% of the eye's width and 5% of its height towards the mouse, less when the mouse is close.
// One shared pointer position, handled once per animation frame; each eye only gets a CSS transform on its iris layer (no layout). Mouse stays still -> the gaze stays.
// Mouse leaves the window -> the eyes slowly drift back to their resting gaze (1.6 s). Touch input is ignored: touch devices keep the resting stare.
function useGaze(on:boolean,seed:React.MutableRefObject<{x:number,y:number}|null>,count:number){
 useEffect(()=>{
  if(!on||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const AX=.065,AY=.05
  let raf=0,pos=seed.current
  const aim=(look:boolean)=>{
   raf=0
   document.querySelectorAll<HTMLElement>('.pwEyeWall .pwEye,.pwMailItem .pwEye').forEach(el=>{
    const ir=el.querySelector<HTMLElement>('.pwIris');if(!ir)return
    let tx=+el.dataset.rx!,ty=+el.dataset.ry!
    if(look&&pos){
     const r=el.getBoundingClientRect(),vx=pos.x-(r.left+r.width/2),vy=pos.y-(r.top+r.height/2),d=Math.hypot(vx,vy)||1,k=d/(d+90)
     const t=(+el.dataset.tilt!)*Math.PI/180,sx=vx/d*k,sy=vy/d*k
     const lx=(sx*Math.cos(t)+sy*Math.sin(t))*(el.dataset.flip==='1'?-1:1),ly=-sx*Math.sin(t)+sy*Math.cos(t)
     tx+=lx*AX;ty+=ly*AY
    }
    ir.style.transform='translate('+tx*100+'%,'+ty*100+'%)'
   })
  }
  const move=(e:PointerEvent)=>{
   if(e.pointerType==='touch')return
   pos={x:e.clientX,y:e.clientY};seed.current=pos;delete document.body.dataset.pwGaze
   if(!raf)raf=requestAnimationFrame(()=>aim(true))
  }
  const leave=(e:MouseEvent)=>{if(e.relatedTarget===null){document.body.dataset.pwGaze='relax';cancelAnimationFrame(raf);raf=0;aim(false)}}
  if(pos)aim(true)
  window.addEventListener('pointermove',move);document.documentElement.addEventListener('mouseleave',leave)
  return()=>{window.removeEventListener('pointermove',move);document.documentElement.removeEventListener('mouseleave',leave);cancelAnimationFrame(raf);delete document.body.dataset.pwGaze}
 },[on,seed,count])
}
function HiddenMail(){
 const [state,setState]=useState<'mail'|'eye'|'closed'>('mail')
 const [box,setBox]=useState<{l:number,t:number,w:number,h:number,ox:number,oy:number}|null>(null)
 const mouse=useRef<{x:number,y:number}|null>(null)
 // Eye mode is a flag on <body> (other rules key on it); the wall of eyes is a sibling of .world, so a memorial photo (which clones .world) never contains it.
 useEffect(()=>{if(state==='eye')document.body.dataset.pwEye='1';else delete document.body.dataset.pwEye;return()=>{delete document.body.dataset.pwEye}},[state])
 // the wall covers exactly the page area under the address bar
 useLayoutEffect(()=>{
  if(state!=='eye')return
  const page=document.querySelector<HTMLElement>('.pwPage');if(!page)return
  const measure=()=>{const r=page.getBoundingClientRect(),m=document.querySelector('.pwMailItem')?.getBoundingClientRect(),ox=m?m.left+m.width/2-r.left:r.width*.85,oy=m?m.top+m.height/2-r.top:r.height*.95   // the eyes start creeping from the mail window wherever it currently sits
  setBox(b=>b&&Math.abs(b.l-r.left)<.5&&Math.abs(b.t-r.top)<.5&&Math.abs(b.w-r.width)<.5&&Math.abs(b.h-r.height)<.5&&Math.abs(b.ox-ox)<.5&&Math.abs(b.oy-oy)<.5?b:{l:r.left,t:r.top,w:r.width,h:r.height,ox,oy})}
  measure();const ro=new ResizeObserver(measure);ro.observe(page);window.addEventListener('resize',measure)
  return()=>{ro.disconnect();window.removeEventListener('resize',measure)}
 },[state])
 const eyes=useMemo(()=>box?layoutEyes(Math.round(box.w),Math.round(box.h),Math.round(box.ox),Math.round(box.oy)):[],[box&&Math.round(box.w),box&&Math.round(box.h),box&&Math.round(box.ox),box&&Math.round(box.oy)])
 useGaze(state==='eye',mouse,eyes.length)
 if(state==='closed')return null
 return <>
  <div className="pwPreload" aria-hidden="true">{EYE_KINDS.map(k=><Eye key={k} kind={k}/>)}</div>
  {state==='eye'&&box&&<div className="pwEyeWall" aria-hidden="true" style={{left:box.l,top:box.t,width:box.w,height:box.h}}>{eyes.map((e,i)=><Eye key={i} kind={e.v as 0} spec={e}/>)}</div>}
  <div className="pwMail" role="group" aria-label="Mail">
   <div className="pwMailTitle"><i className="pwMailIcon"/><span>New Mail!</span><button className="pwClose" aria-label="Close" onClick={()=>setState('closed')}><i/></button></div>
   <div className="pwMailBody"><button className={'pwMailItem '+state} aria-label="Mail" onClick={e=>{const pe=e.nativeEvent as PointerEvent;if(state==='mail'&&pe.pointerType==='mouse')mouse.current={x:e.clientX,y:e.clientY};setState(state==='mail'?'eye':'mail')}}>{state==='eye'&&<Eye kind="main"/>}</button></div>
  </div></>
}
// ---- "Help" (hidden): the Help word of the browser's menu bar (drawn in the artwork, so this is an invisible hit area placed over it, outside the wallpaper layer: that layer sits under the app and never receives clicks, and it is what a Snapshot copies) cuts to a black screen with one line of text, then everything is back as it was. ----
// Silent, no animation but the text fading in, no state touched. All timing lives in HELP_VOID (ms) so it can be tuned in one place.
const HELP_VOID_EVENT='pw-help-void'
export const HELP_VOID={blackMs:450,fadeInMs:750,totalMs:3200,text:'nothing means anything.'}   // 0-450 black only, 450-1200 text fades in, 1200-3200 still, 3200 hard cut back
function HelpVoid(){
 const [on,setOn]=useState(false),busy=useRef(false),timer=useRef(0),back=useRef<HTMLElement|null>(null),cover=useRef<HTMLDivElement>(null)
 const end=()=>{window.clearTimeout(timer.current);busy.current=false;hush(false);setOn(false)}
 useEffect(()=>{
  const start=()=>{
   if(busy.current)return   // one black screen, one timer, however fast the clicks are
   busy.current=true;back.current=document.activeElement as HTMLElement|null;hush(true)
   setOn(true);timer.current=window.setTimeout(end,HELP_VOID.totalMs)
  }
  window.addEventListener(HELP_VOID_EVENT,start)
  return ()=>{window.removeEventListener(HELP_VOID_EVENT,start);window.clearTimeout(timer.current);if(busy.current){busy.current=false;hush(false)}}
 },[])
 useEffect(()=>{
  if(!on)return
  cover.current?.focus({preventScroll:true})
  // while the cover is up nothing underneath may react to the keyboard; Escape ends it early
  const key=(e:KeyboardEvent)=>{e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape')end()}
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('keypress',key,true)
  return ()=>{window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('keypress',key,true);const b=back.current;if(b&&b.isConnected&&b!==document.body)b.focus({preventScroll:true});else (document.activeElement as HTMLElement|null)?.blur?.()}
 },[on])
 const hit=<i className="pwHelp" aria-hidden="true" onClick={()=>window.dispatchEvent(new Event(HELP_VOID_EVENT))}/>
 if(!on)return hit
 const css={'--pwv-black':HELP_VOID.blackMs+'ms','--pwv-fade':HELP_VOID.fadeInMs+'ms'} as CSSProperties
 return <>{hit}{createPortal(<div ref={cover} className="pwVoid" tabIndex={-1} role="presentation" style={css} onContextMenu={e=>e.preventDefault()}><span>{HELP_VOID.text}</span></div>,document.body)}</>
}
export function Scene({id}:{id:Theme}){
 return <><div className={'world '+id} aria-hidden="true" style={{'--wide':id==='pink-webcore'?'none':image(id),'--tall':id==='pink-webcore'?'none':image(id,'mobile')} as CSSProperties}>{id==='pink-webcore'&&<Browser/>}</div>{id==='pink-webcore'&&<HiddenMail/>}{id==='pink-webcore'&&<HelpVoid/>}{id==='zen'&&<ZenEye/>}</>
}
export function ThemePicker({editor,device}:{editor:ThemeEditor,device:Device}){
 const {draft,update}=editor
 const set=(id:Theme,sync:boolean)=>update(sync?{...draft,phone:id,mp3:id,sync}:{...draft,[device]:id,sync})
 return <fieldset className="themePicker"><legend>{device==='phone'?'Phone wallpaper':'MP3 wallpaper'}</legend>
 <label><input type="checkbox" checked={draft.sync} onChange={e=>set(draft[device],e.target.checked)}/>Sync both devices</label>
 <div className="themeChoices">{themes.map(([id,name])=><button key={id} data-theme={id} aria-pressed={draft[device]===id} onClick={()=>set(id,draft.sync)}><i style={{backgroundImage:image(id)}}/>{name}</button>)}</div></fieldset>
}

