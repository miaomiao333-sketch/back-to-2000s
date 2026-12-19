import {useEffect,useRef,useState} from 'react'
import {thumbBlob} from './thumb'
import {CENTER,coverGeometry,dragCrop,type Crop} from './photoCrop'
import './crop-adjust.css'

/** MP3 framing: the frame is fixed (same shape as the MP3 screen, measured from it); the picture moves inside it.
 *  The bright part is exactly what the MP3 will show (same cover scale, same object-position); the faint overhang shows what is left out.
 *  The crop is written on every move, so closing the box at any moment keeps what you see. */
export function CropAdjust({blob,name,ratio,crop,setCrop}:{blob:Blob,name:string,ratio:number,crop:Crop,setCrop:(c:Crop)=>void}){
  const [url,setUrl]=useState(''),[nat,setNat]=useState<{w:number,h:number}|null>(null),[area,setArea]=useState<{w:number,h:number}|null>(null),[drag,setDrag]=useState(false)
  const stage=useRef<HTMLDivElement>(null),pointer=useRef<{id:number,x:number,y:number}|null>(null),live=useRef(crop)
  live.current=crop
  useEffect(()=>{
    let dead=false,made=''
    void thumbBlob(blob,1600).then(b=>{if(dead)return;made=URL.createObjectURL(b);setUrl(made)})   // a smaller copy for dragging; the original is never touched
    return ()=>{dead=true;if(made)URL.revokeObjectURL(made)}
  },[blob])
  useEffect(()=>{
    const el=stage.current;if(!el)return
    const read=()=>setArea({w:el.clientWidth,h:el.clientHeight});read()
    const ro=new ResizeObserver(read);ro.observe(el);return()=>ro.disconnect()
  },[])
  // the frame: as large as fits (90 % of the room, minus space for the hint line), never distorted
  const room=area?{w:area.w*.9,h:Math.max(40,area.h-64)}:null
  const fw=room?Math.min(room.w,room.h*ratio):0,fh=fw/ratio
  const geo=nat&&fw>0?coverGeometry(nat.w,nat.h,fw,fh):null
  const style=geo?{width:geo.w,height:geo.h,left:-geo.ox*crop.x/100,top:-geo.oy*crop.y/100}:undefined
  const movable=!!geo&&(geo.ox>=1||geo.oy>=1)
  function down(e:React.PointerEvent){
    if(!movable||!e.isPrimary||e.button!==0)return
    pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);setDrag(true)
  }
  function move(e:React.PointerEvent){
    const p=pointer.current;if(!p||p.id!==e.pointerId||!geo)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
    setCrop(dragCrop(live.current,dx,dy,geo.ox,geo.oy))
  }
  function up(e:React.PointerEvent){if(pointer.current?.id===e.pointerId){pointer.current=null;setDrag(false)}}
  function key(e:React.KeyboardEvent){
    if(!geo||!movable)return
    const step=e.shiftKey?12:4,d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key as 'ArrowLeft']
    if(!d)return
    e.preventDefault();setCrop(dragCrop(live.current,d[0]*-step/100*geo.ox,d[1]*-step/100*geo.oy,geo.ox,geo.oy))   // arrow = move the visible window that way
  }
  return <div className="cropStage" ref={stage} data-drag={drag||undefined} data-movable={movable||undefined} tabIndex={0} role="group" aria-label={'Adjust the position of '+(name||'this picture')+' on the MP3 screen. Drag, or use the arrow keys.'}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onKeyDown={key}>
    {url&&!nat&&<img className="cropProbe" src={url} alt="" onLoad={e=>setNat({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})}/>}
    {geo&&<div className="cropFrame" style={{width:fw,height:fh}} data-testid="crop-frame">
      <img className="cropGhost" src={url} alt="" draggable={false} style={style}/>
      <div className="cropWindow"><img className="cropLive" src={url} alt={name} draggable={false} style={style} data-crop={crop.x.toFixed(2)+' '+crop.y.toFixed(2)}/></div>
    </div>}
    <p className="cropHint" role="status">{!nat?'Loading…':movable?'Drag to adjust':'The whole picture already fits'}</p>
  </div>
}
export {CENTER}
