// FX-02 prototype: "Pixel" — square, hard-edged pixel blocks that keep the photo's own colours.
// Canvas only, runs locally, no dependencies. Used by the Pixelate filter (see engine.ts).
//
// How: average-downscale the photo to a small grid (each cell = the mean colour of the area it covers, so hue,
// saturation and brightness are preserved; no palette, dithering or other effects), then enlarge it with
// nearest-neighbour (imageSmoothingEnabled=false) so block edges stay crisp. The aspect ratio is kept.
//
// The only control is `block`: the size of one pixel block in output pixels, expressed relative to the image so the
// preview and the saved file show the same number of blocks (see blockCount).

export type PixelSource=CanvasImageSource&{width?:number,height?:number,naturalWidth?:number,naturalHeight?:number}

const dims=(s:PixelSource)=>({w:Number(s.naturalWidth??s.width),h:Number(s.naturalHeight??s.height)})

/** Blocks along the long edge for a slider value: fine = 160, coarse = 24 (geometric, so the slider feels even). */
export function blockCount(level:number){const t=Math.min(1,Math.max(0,level));return Math.round(160*Math.pow(24/160,t))}

// Cached reduced grid per source+grid size, so dragging the slider only redoes the cheap steps.
const gridCache=new WeakMap<object,Map<string,HTMLCanvasElement>>()
function grid(source:PixelSource,gw:number,gh:number){
  const cache=gridCache.get(source as object)??new Map<string,HTMLCanvasElement>();gridCache.set(source as object,cache)
  const key=gw+'x'+gh,hit=cache.get(key);if(hit)return hit
  // Step down in halvings so every source pixel contributes (a single big drawImage would skip pixels and alias).
  const {w,h}=dims(source);let cur:CanvasImageSource=source,cw=w,ch=h
  while(cw/2>gw&&ch/2>gh){
    const nw=Math.max(gw,Math.round(cw/2)),nh=Math.max(gh,Math.round(ch/2)),c=document.createElement('canvas');c.width=nw;c.height=nh
    const g=c.getContext('2d')!;g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(cur,0,0,nw,nh);cur=c;cw=nw;ch=nh
  }
  const c=document.createElement('canvas');c.width=gw;c.height=gh
  const g=c.getContext('2d')!;g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(cur,0,0,gw,gh)
  cache.set(key,c);if(cache.size>6)cache.delete(cache.keys().next().value as string)
  return c
}

/** Renders at the source size (long edge capped at maxOutput). Preview and download use the same function and the same
 *  block count, so the block proportions are identical at any output size. */
export function renderPixel(source:PixelSource,level:number,opts:{maxOutput?:number}={}):HTMLCanvasElement{
  const {w:sw,h:sh}=dims(source),n=blockCount(level),k=Math.min(1,(opts.maxOutput??4096)/Math.max(sw,sh))
  const ow=Math.max(1,Math.round(sw*k)),oh=Math.max(1,Math.round(sh*k))
  const long=Math.max(ow,oh),gw=Math.max(1,Math.round(ow/long*n)),gh=Math.max(1,Math.round(oh/long*n))
  const small=grid(source,gw,gh)
  const out=document.createElement('canvas');out.width=ow;out.height=oh
  const g=out.getContext('2d')!;g.imageSmoothingEnabled=false
  g.drawImage(small,0,0,gw,gh,0,0,ow,oh)
  return out
}
