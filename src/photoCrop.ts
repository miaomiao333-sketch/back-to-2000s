// Where a picture sits inside the MP3 screen. The MP3 shows each picture with object-fit:cover, so the only free choice is WHICH part of the picture is kept.
// A Crop is exactly the CSS object-position of that picture, in percent (0..100 on each axis). 50/50 = centred = how every picture was shown before this feature existed,
// so "no saved crop" and "centred" are the same thing and old installs behave exactly as before.
export type Crop={x:number,y:number}
export const CENTER:Crop={x:50,y:50}
export const CROP_KEY='mt.photoCrop.v1'      // localStorage: { [photoId]: [x, y] }. Only pictures the user actually moved are stored.
export const MAX_CROPS=2000                  // safety cap on stored entries (oldest dropped first); a folder holds at most 20 pictures, so this is 100 full folders; ~30 bytes per entry

const pct=(v:unknown,fallback=50)=>typeof v==='number'&&Number.isFinite(v)?Math.min(100,Math.max(0,v)):fallback
const round=(v:number)=>Math.round(v*100)/100
export const isCentered=(c?:Crop)=>!c||(Math.abs(c.x-50)<.005&&Math.abs(c.y-50)<.005)
export const cropCss=(c?:Crop)=>c?round(pct(c.x))+'% '+round(pct(c.y))+'%':'50% 50%'

/** Reads the saved map. Anything unexpected (corrupt JSON, wrong shapes, NaN) is ignored entry by entry; never throws. */
export function parseCrops(raw:string|null|undefined):Record<string,Crop>{
  const out:Record<string,Crop>={}
  if(!raw)return out
  let data:unknown
  try{data=JSON.parse(raw)}catch{return out}
  if(!data||typeof data!=='object'||Array.isArray(data))return out
  for(const [id,v] of Object.entries(data as Record<string,unknown>)){
    if(id==='__proto__'||!Array.isArray(v)||v.length!==2||typeof v[0]!=='number'||typeof v[1]!=='number'||!Number.isFinite(v[0])||!Number.isFinite(v[1]))continue
    const c={x:pct(v[0]),y:pct(v[1])}
    if(!isCentered(c))out[id]=c
  }
  return out
}
export function serializeCrops(map:Record<string,Crop>){
  const o:Record<string,[number,number]>={}
  for(const [id,c] of Object.entries(map))if(!isCentered(c))o[id]=[round(pct(c.x)),round(pct(c.y))]
  return JSON.stringify(o)
}
/** Returns a new map with one picture's crop set (centring removes the entry). */
export function withCrop(map:Record<string,Crop>,id:string,c:Crop):Record<string,Crop>{
  const next={...map};delete next[id]
  if(!isCentered(c))next[id]={x:round(pct(c.x)),y:round(pct(c.y))}
  const ids=Object.keys(next);if(ids.length>MAX_CROPS)for(const old of ids.slice(0,ids.length-MAX_CROPS))if(old!==id)delete next[old]
  return next
}
/** Drops entries whose picture no longer exists anywhere in the library (deleted photo / deleted folder). Returns the SAME object when nothing changes, so callers can skip a re-render. */
export function pruneCrops(map:Record<string,Crop>,liveIds:Iterable<string>):Record<string,Crop>{
  const live=new Set(liveIds),next:Record<string,Crop>={};let dropped=false
  for(const [id,c] of Object.entries(map)){if(live.has(id))next[id]=c;else dropped=true}
  return dropped?next:map
}
/** How far the picture overhangs the frame when scaled to cover it (the picture is never stretched: one uniform scale). ox/oy = pixels that can be moved on each axis. */
export function coverGeometry(imgW:number,imgH:number,boxW:number,boxH:number){
  const s=Math.max(boxW/imgW,boxH/imgH),w=imgW*s,h=imgH*s
  return {w,h,ox:Math.max(0,w-boxW),oy:Math.max(0,h-boxH)}
}
/** The picture follows the pointer: dragging it right reveals more of its left side (x goes down). An axis with nothing to move stays put. */
export function dragCrop(c:Crop,dx:number,dy:number,ox:number,oy:number):Crop{
  return {x:ox>=1?pct(c.x-dx/ox*100):c.x,y:oy>=1?pct(c.y-dy/oy*100):c.y}
}
