import {useEffect,useRef,useState,type ReactNode} from 'react'
import {loadEngine} from './fx/loadEngine'
import {useDownload} from './useDownload'
import {looks,lookKinds,DOWNLOAD_EDGE} from './fx/looks'
import type {FxState} from './useFxPreview'
import {CropAdjust} from './CropAdjust'
import {CENTER,isCentered,type Crop} from './photoCrop'
export {looks}
type Props={children:ReactNode,close:()=>void,original?:Blob,name:string,look:number,setLook:(index:number)=>void,level:number,setLevel:(v:number)=>void,fx:FxState,crop?:Crop,setCrop?:(c:Crop)=>void}
export function PhotoPreview({children,close,original,name,look,setLook,level,setLevel,fx,crop,setCrop}:Props){
 const [open,F]=useState(look!==0),[busy,B]=useState(false),[error,E]=useState(''),[adjusting,setAdjusting]=useState(false)
 const {file,download}=useDownload()
 const frame=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null),job=useRef(0)
 useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>{el.close();job.current++}},[])
 const canFx=!!original,canAdjust=!!original&&!!setCrop   // framing only exists for the MP3 screen and for real pictures (not the old bundled sample)
 // the frame has the shape of the real MP3 screen, measured from it, so what is bright in the box is what the MP3 shows
 const [ratio]=useState(()=>{const r=document.querySelector('.photoWell')?.getBoundingClientRect();return r&&r.width>20&&r.height>20?r.width/r.height:1.2})
 async function output(raw=false){
  const mine=++job.current
  B(true);E('')
  try{
   if(raw){
    const picture=frame.current?.querySelector('img,svg')
    const blob=original??(picture instanceof HTMLImageElement?await (await fetch(picture.src)).blob():picture?new Blob([new XMLSerializer().serializeToString(picture)],{type:'image/svg+xml'}):null)
    if(!blob)throw Error()
    download(blob,name||'image');return
   }
   if(!original||!look)throw Error()
   const engine=await loadEngine()
   const blob=await engine.exportFx(original,lookKinds[look] as 'flip'|'pixel'|'kira'|'puri',level,DOWNLOAD_EDGE)
   if(mine!==job.current)return
   download(blob,(name||'image').replace(/\.[^.]+$/,'')+'-'+looks[look]+'.png')
  }catch(err){E(err instanceof Error&&err.message?err.message:'The picture could not be exported. Please try again.')}finally{if(mine===job.current)B(false)}
 }
 return <dialog ref={dialog} className="photoPreview" aria-label="Enlarged picture" onCancel={e=>{e.preventDefault();close()}}>
 <div className="previewActions">{adjusting&&canAdjust?<><span className="adjustTitle">MP3 screen</span><button disabled={isCentered(crop)} onClick={()=>setCrop?.(CENTER)}>Center</button><button onClick={()=>setAdjusting(false)}>Done</button><button aria-label="Close picture" onClick={close}>×</button></>:<>{open?<><label>FX <select aria-label="Filter" value={look} onChange={e=>setLook(Number(e.target.value))}>{looks.map((name,i)=><option key={name} value={i} disabled={i>0&&!canFx}>{name}</option>)}</select></label>
 {look===2&&<label className="pixelSize">Pixel size <input aria-label="Pixel size" type="range" min="0" max="1" step="0.01" value={level} onChange={e=>setLevel(Number(e.target.value))}/></label>}
 <button disabled={busy||!look||fx.busy||!!fx.error&&!fx.url} onClick={()=>output()}>{busy?'Processing…':'Save Filtered Photo'}</button><button onClick={()=>{F(false);setLook(0);E('')}}>Exit FX</button></>:<button disabled={!canFx} onClick={()=>F(true)}>FX</button>}
 {canAdjust&&<button disabled={busy} onClick={()=>{F(false);setLook(0);E('');setAdjusting(true)}}>Adjust</button>}<button disabled={busy} onClick={()=>output(true)}>Save Original</button><button aria-label="Close picture" onClick={close}>×</button></>}</div>
 <div ref={frame} className="previewImage" aria-busy={fx.busy}>{adjusting&&canAdjust&&original?<CropAdjust blob={original} name={name} ratio={ratio} crop={crop??CENTER} setCrop={setCrop}/>:children}{fx.busy&&!adjusting&&<span className="fxBusy" role="status">Processing…</span>}</div>{file&&<a href={file.url} target="_blank" rel="noopener">Open exported picture to save it</a>}{(error||fx.error)&&<p role="alert">{error||fx.error}</p>}</dialog>
}
