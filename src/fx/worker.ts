// Web Worker host for the heavy filters (Flip Phone, Kira Kira, Purikura). Runs off the main thread on OffscreenCanvas.
import {renderFlipPhoneLook,flipPhoneDefaults} from './flipPhone'
import {renderKiraKira} from './kira'
import {renderPurikura,type PuriAssets} from './purikura'
import {canvasToBlob} from './canvas'

type Req={id:number,kind:'flip'|'kira'|'puri',bitmap:ImageBitmap,maxOutput:number,seed:number,assets?:Record<string,Blob>}
const ctx=self as unknown as {onmessage:((e:MessageEvent<Req>)=>void)|null,postMessage:(m:unknown)=>void}
let artwork:Promise<PuriAssets>|null=null   // decoded once per worker life; freed when the engine terminates the idle worker
ctx.onmessage=async e=>{
  const {id,kind,bitmap,maxOutput,seed,assets}=e.data
  try{
    if(assets)artwork=(async()=>{const out:PuriAssets={};await Promise.all(Object.entries(assets).map(async([k,b])=>{out[k]=await createImageBitmap(b)}));return out})()
    const canvas=kind==='flip'?await renderFlipPhoneLook(bitmap,flipPhoneDefaults.strength,flipPhoneDefaults.tone,{maxOutput}):kind==='kira'?await renderKiraKira(bitmap,{maxOutput}):await renderPurikura(bitmap,await artwork!,{maxOutput,seed})
    bitmap.close()
    ctx.postMessage({id,blob:await canvasToBlob(canvas,'image/png')})
  }catch(err){ctx.postMessage({id,error:err instanceof Error?err.message:'Processing failed'})}
}
