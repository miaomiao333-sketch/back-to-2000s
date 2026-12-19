import {loadEngine} from './fx/loadEngine'
import {useEffect,useState} from 'react'
import {lookKinds,PIXEL_DEFAULT} from './fx/looks'

export type FxState={blob?:Blob,url:string|null,busy:boolean,error:string}
const idle:FxState={url:null,busy:false,error:''}
let engineUsed=false   // the engine chunk is only touched for cleanup if a filter was actually used before (never loaded just to release nothing)

/** Produces the on-screen preview (blob URL) of `blob` under the chosen look. The engine is loaded on first use.
 *  Out-of-order results are dropped, so a slow earlier render can never overwrite the latest request. */
export function useFxPreview(blob:Blob|undefined,look:number,level:number){
  const [state,set]=useState<FxState>(idle)
  const kind=lookKinds[look]
  useEffect(()=>{
    if(!blob||kind==='original'){
      // leaving the filters: free the decoded preview bitmap right away (otherwise it stays until the next preview). A render still in flight is stale and ignored; a later render simply decodes again.
      if(engineUsed)void loadEngine().then(e=>e.releasePreview()).catch(()=>{})
      set(idle);return}
    let stale=false,url=''
    set(s=>({...s,blob,busy:true,error:''}))
    const timer=window.setTimeout(async()=>{
      try{
        const engine=await loadEngine();engineUsed=true
        const out=await engine.previewFx(blob,kind,level)
        if(stale)return
        url=URL.createObjectURL(out);set({blob,url,busy:false,error:''})
      }catch(err){if(!stale)set({blob,url:null,busy:false,error:err instanceof Error&&err.message?err.message:'The filter failed; the original was kept.'})}
    },kind==='pixel'?0:30)
    return ()=>{stale=true;clearTimeout(timer);if(url)setTimeout(()=>URL.revokeObjectURL(url),1000)}
  },[blob,kind,level])
  // a result only counts for the photo it was made from
  return state.blob===blob&&kind!=='original'?state:idle
}
export {PIXEL_DEFAULT}
