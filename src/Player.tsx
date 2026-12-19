import {PixelFolder} from './PixelScreen'
import {LcdName} from './LcdName'
import {isValidElement,useLayoutEffect,useRef,useState,useEffect} from 'react'
import type {PointerEvent,ReactNode} from 'react'
import './player.css'
import {sfx,pitchOf,haptic} from './sfx'

// Concertina carousel: leaves hinge edge-to-edge in an alternating mountain/valley zig-zag. Geometry in units of the LCD width.
const LEAF=.52,FOLD=58*Math.PI/180,COS=Math.cos(FOLD),SIN=Math.sin(FOLD),VISIBLE=3
function leafTransform(offset:number,folded:boolean){
  if(offset===0)return folded?'scale('+LEAF+')':'none'
  if(!folded)return 'scale('+LEAF+')'
  const side=Math.sign(offset),k=Math.abs(offset)
  const x=side*(LEAF/2+(k-1)*COS*LEAF+COS*LEAF/2),z=-SIN*LEAF/2
  const angle=side*(k%2?FOLD:-FOLD)*180/Math.PI
  return 'translate3d(calc(var(--w,300px)*'+x.toFixed(4)+'),0,calc(var(--w,300px)*'+z.toFixed(4)+')) rotateY('+angle.toFixed(1)+'deg) scale('+LEAF+')'
}
function OrbitSlot({offset,folded,filter,children}:{offset:number,folded:boolean,filter?:string,children:ReactNode}){
  const k=Math.abs(offset),shown=offset===0||(folded&&k<=VISIBLE)
  return <div className={'orbitSlot'+(offset===0?' active':'')} data-fold={k%2?'a':'b'} aria-hidden={offset!==0}
    style={{transform:leafTransform(offset,folded),opacity:shown?1:0,zIndex:20-k}}>
    <div className="orbitPhoto" style={{filter}}>{children}</div></div>
}

// Desktop "micro-shake": a very short mechanical jitter of the metal dial face for every ACTUAL picture step made with a mouse / pen (touch uses the vibration tick in sfx.ts instead).
// Only the dial face (the ring element with its metal artwork) is displaced, by at most JITTER_PX; the five keys on it are displaced by exactly the opposite amount, so keys, labels,
// device, screen, photo, gems and the cursor never move. A new step cancels the previous animation (nothing accumulates) and the face is back at rest after SHAKE_MS.
// No sound; skipped when the visitor prefers reduced motion.
const JITTER_PX=1.5,SHAKE_MS=80
let shakeAnims:Animation[]=[]
function detent(ring:HTMLElement,dir:number){
  if(typeof ring.animate!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  for(const a of shakeAnims)a.cancel()
  const k=Math.sign(dir)||1,J=JITTER_PX,pt=(x:number,y:number,s:number)=>`${(s*x*J).toFixed(2)}px ${(s*y*J).toFixed(2)}px`
  const frames=(s:number)=>[{translate:'0px 0px',offset:0},{translate:pt(k,.45,s),offset:.25,easing:'ease-out'},{translate:pt(-.8*k,-.35,s),offset:.55,easing:'ease-in-out'},{translate:pt(.35*k,.15,s),offset:.8,easing:'ease-in-out'},{translate:'0px 0px',offset:1}]
  const opts={duration:SHAKE_MS,easing:'linear'} as const
  shakeAnims=[ring.animate(frames(1),opts),...Array.from(ring.querySelectorAll<HTMLElement>(':scope > button'),b=>b.animate(frames(-1),opts))]
}
type Props={filter:string,folder:string, pictures:ReactNode[], index:number, onStep:(delta:number)=>void, onBack:()=>void,onImport:()=>void,onDress:()=>void,onZoom:()=>void}
export function Player({filter,folder,pictures,index,onStep,onBack,onZoom,onDress,onImport}:Props){
  const gesture=useRef<{id:number,angle:number,remainder:number,travel:number}|null>(null)
  const suppressClick=useRef(false)
  const swipe=useRef<{id:number,x:number,y:number}|null>(null)
  const count=pictures.length
  const [state,setState]=useState<'view'|'browse'|'settle'>('view')
  const timer=useRef<number>(0)
  useEffect(()=>()=>clearTimeout(timer.current),[])
  function settle(){
    clearTimeout(timer.current)
    setState('settle')
    timer.current=window.setTimeout(()=>setState('view'),185)
  }
  function move(delta:number,buzz=true){
    if(count<2)return
    clearTimeout(timer.current)
    onStep(delta)
    if(buzz)haptic.tick()   // light vibration per actual picture change (dial / swipe); the arrow keys beep instead
    setState('browse')
    timer.current=window.setTimeout(settle,250)
  }
  // Only unique photos are rendered (never repeat one to fill the fan) and at most 2*(VISIBLE+1)+1 slots exist, however large the album is.
  const orbit=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const el=orbit.current;if(!el)return
    const set=()=>el.style.setProperty('--w',el.clientWidth+'px');set()
    const ro=new ResizeObserver(set);ro.observe(el);return()=>ro.disconnect()
  },[count])
  const folded=state==='browse'
  const maxRight=Math.min(VISIBLE+1,Math.ceil((count-1)/2)),maxLeft=Math.min(VISIBLE+1,Math.floor((count-1)/2))
  const neighbors=[] as ReactNode[]
  for(let offset=-maxLeft;offset<=maxRight;offset++){
    const pos=((index+offset)%count+count)%count,photo=pictures[pos]
    neighbors.push(<OrbitSlot key={isValidElement(photo)?photo.key??pos:pos} offset={offset} folded={folded} filter={offset===0?filter:undefined}>{photo}</OrbitSlot>)
  }
  function angle(e:PointerEvent<HTMLDivElement>){
    const r=e.currentTarget.getBoundingClientRect()
    return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)
  }
  function begin(e:PointerEvent<HTMLDivElement>){
    if(!e.isPrimary || e.button!==0)return
    suppressClick.current=false
    gesture.current={id:e.pointerId,angle:angle(e),remainder:0,travel:0}
  }
  function rotate(e:PointerEvent<HTMLDivElement>){
    const g=gesture.current
    if(!g||g.id!==e.pointerId)return
    const a=angle(e), d=Math.atan2(Math.sin(a-g.angle),Math.cos(a-g.angle))
    g.angle=a;g.remainder+=d;g.travel+=Math.abs(d)
    if(g.travel>0.18){suppressClick.current=true;e.currentTarget.setPointerCapture(e.pointerId)}
    const steps=Math.trunc(g.remainder/(Math.PI/4))
    if(steps){g.remainder-=steps*(Math.PI/4);if(count>1){move(steps);if(e.pointerType!=='touch')detent(e.currentTarget,steps)}}
  }
  return <section className="pocket studioPlayer" aria-label="MP3 player">
    <div className="glass"><div className="playerStatus"><PixelFolder color="var(--lcd-tab)" label=""/><LcdName name={folder}/><span>{count?index+1:0} / {count}</span></div>
    <div className="photoWell" onPointerDown={e=>{if(!count||!e.isPrimary||e.button!==0)return;swipe.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerCancel={()=>{swipe.current=null}} onPointerUp={e=>{const start=swipe.current;if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x;if(count>1 && Math.abs(dx)>32 && Math.abs(dx)>Math.abs(e.clientY-start.y))move(dx<0?1:-1);swipe.current=null}}>{count?<div className="orbit" ref={orbit} data-state={state}>{neighbors}</div>:<div className="emptyPlayer">No images yet<button onClick={onImport}>Import Photos</button></div>}</div></div>

    <div className="scrollRing" onPointerDown={begin} onPointerMove={rotate} onPointerUp={()=>{if(suppressClick.current)settle();gesture.current=null;haptic.stop()}} onPointerCancel={()=>{gesture.current=null;haptic.stop()}} onPointerLeave={()=>{if(!suppressClick.current)gesture.current=null}} onClickCapture={e=>{if(suppressClick.current && e.detail){e.stopPropagation();suppressClick.current=false}else{const b=(e.target as Element).closest('button');if(b)sfx.key(pitchOf(b))}}}>
    <button className="backKey" onClick={onBack}>BACK</button>
    <button className="prevKey" onClick={()=>count>1 && move(-1,false)} aria-label="Previous photo">◀</button>
    <button className="hub" onClick={()=>count && onZoom()}>OK</button>
    <button className="nextKey" onClick={()=>count>1 && move(1,false)} aria-label="Next photo">▶</button>
    <button className="heartKey" onClick={onDress} aria-label="Open Customize">♡</button></div><div className="vents" aria-hidden="true"/></section>
}



