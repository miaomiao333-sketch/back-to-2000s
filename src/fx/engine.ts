// FX engine (lazy chunk): decode -> filter -> PNG blob. Heavy filters run in a Web Worker when available and fall back
// to the main thread otherwise. Pixel is cheap and runs on the main thread. Original photos are never modified.
import {renderPixel} from './pixel'
import {renderFlipPhoneLook,flipPhoneDefaults} from './flipPhone'
import {renderKiraKira} from './kira'
import {renderPurikura,type PuriAssets} from './purikura'
import {fingerprint} from './seed'
import {canvasToBlob} from './canvas'
import {PREVIEW_EDGE,type LookKind} from './looks'
import FxWorker from './worker?worker&inline'

const MAX_PIXELS=48e6   // refuse to decode absurdly large images (about 7000x7000)

/** Decode a photo, down-scaled by the browser so its long edge is at most `maxEdge` (never upscaled). */
export async function decode(blob:Blob,maxEdge:number):Promise<ImageBitmap>{
  const full=await createImageBitmap(blob)
  if(full.width*full.height>MAX_PIXELS){full.close();throw Error('The picture is too large for filters')}
  const k=Math.min(1,maxEdge/Math.max(full.width,full.height))
  if(k>=1)return full
  const scaled=await createImageBitmap(full,{resizeWidth:Math.max(1,Math.round(full.width*k)),resizeHeight:Math.max(1,Math.round(full.height*k)),resizeQuality:'high'})
  full.close();return scaled
}

// ---- worker plumbing -----------------------------------------------------------------------------------------------
let worker:Worker|null=null,idle=0,seq=0
const pending=new Map<number,{ok:(b:Blob)=>void,fail:(e:Error)=>void}>()
const workerOk=typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'
function getWorker(){
  clearTimeout(idle)
  if(!worker){
    worker=new FxWorker();workerHasAssets=false
    worker.onmessage=e=>{const p=pending.get(e.data.id);if(!p)return;pending.delete(e.data.id);e.data.error?p.fail(Error(e.data.error)):p.ok(e.data.blob)}
    worker.onerror=()=>{for(const p of pending.values())p.fail(Error('Filter processing failed'));pending.clear();worker?.terminate();worker=null;workerHasAssets=false}
  }
  return worker
}
const releaseSoon=()=>{clearTimeout(idle);idle=window.setTimeout(()=>{if(!pending.size){worker?.terminate();worker=null;workerHasAssets=false}},20000)}   // free the worker's memory when idle
// Purikura artwork: bundled as URLs (inlined in the portable build, hashed files in the hosted build), fetched only when Purikura is first used. The main thread keeps
// the small compressed Blobs; the worker decodes them to bitmaps and drops everything when it is released (20 s idle), so no decoded artwork stays in memory.
const assetUrls=import.meta.glob<string>('./purikura/assets/*/*.webp',{eager:true,query:'?url',import:'default'})
let assetBlobs:Promise<Record<string,Blob>>|null=null
function purikuraBlobs(){
  return assetBlobs??=Promise.all(Object.entries(assetUrls).map(async([path,url])=>{const r=await fetch(url);if(!r.ok)throw Error('Could not load the Purikura artwork');return [path.replace('./purikura/assets/','').replace(/\.webp$/,''),await r.blob()] as const}))
    .then(list=>Object.fromEntries(list),err=>{assetBlobs=null;throw err})
}
let workerHasAssets=false
function inWorker(kind:'flip'|'kira'|'puri',bitmap:ImageBitmap,maxOutput:number,extra:{seed:number,assets?:Record<string,Blob>}){
  return new Promise<Blob>((ok,fail)=>{const id=++seq;pending.set(id,{ok,fail});getWorker().postMessage({id,kind,bitmap,maxOutput,...extra},[bitmap]);releaseSoon()})
}
async function decodeAssets(blobs:Record<string,Blob>){
  const out:PuriAssets={};await Promise.all(Object.entries(blobs).map(async([k,b])=>{out[k]=await createImageBitmap(b)}));return out
}

/** Apply a filter to an already-decoded bitmap. The bitmap is NOT consumed (a copy goes to the worker). */
export async function applyFx(kind:Exclude<LookKind,'original'>,bitmap:ImageBitmap,opts:{level?:number,maxOutput:number,seed?:number}):Promise<Blob>{
  if(kind==='pixel')return canvasToBlob(renderPixel(bitmap,opts.level??.5,{maxOutput:opts.maxOutput}))
  const seed=opts.seed??0
  const blobs=kind==='puri'?await purikuraBlobs():undefined
  if(workerOk){
    try{
      const copy=await createImageBitmap(bitmap),first=!!blobs&&!workerHasAssets
      if(first)workerHasAssets=true
      return await inWorker(kind,copy,opts.maxOutput,{seed,assets:first?blobs:undefined})
    }catch(err){if(!(err instanceof Error)||!/Worker|worker|OffscreenCanvas/.test(err.message))throw err}
  }
  if(kind==='puri'){
    const assets=await decodeAssets(blobs!)
    try{return await canvasToBlob(await renderPurikura(bitmap,assets,{maxOutput:opts.maxOutput,seed}))}finally{for(const a of Object.values(assets))a.close()}
  }
  const c=kind==='flip'?await renderFlipPhoneLook(bitmap,flipPhoneDefaults.strength,flipPhoneDefaults.tone,{maxOutput:opts.maxOutput}):await renderKiraKira(bitmap,{maxOutput:opts.maxOutput})
  return canvasToBlob(c)
}

// ---- preview session: keep ONE decoded preview bitmap so switching looks / dragging the Pixel slider does not re-decode --
let session:{blob:Blob,bitmap:Promise<ImageBitmap>}|null=null
export function previewBitmap(blob:Blob){
  if(session?.blob!==blob){session?.bitmap.then(b=>b.close(),()=>{});session={blob,bitmap:decode(blob,PREVIEW_EDGE)}}
  return session.bitmap
}
export function releasePreview(){session?.bitmap.then(b=>b.close(),()=>{});session=null}

/** On-screen preview (<= PREVIEW_EDGE). */
export async function previewFx(blob:Blob,kind:Exclude<LookKind,'original'>,level:number){
  return applyFx(kind,await previewBitmap(blob),{level,seed:await fingerprint(blob),maxOutput:PREVIEW_EDGE})
}
/** Full-quality output for downloads: decodes the original fresh (at most `edge` px) and releases it afterwards. */
export async function exportFx(blob:Blob,kind:Exclude<LookKind,'original'>,level:number,edge:number){
  const bmp=await decode(blob,edge)
  try{return await applyFx(kind,bmp,{level,seed:await fingerprint(blob),maxOutput:edge})}finally{bmp.close()}
}
