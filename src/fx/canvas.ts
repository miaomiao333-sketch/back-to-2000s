// Canvas helpers that work on the main thread (document canvas) and inside a Web Worker (OffscreenCanvas).
export type Cvs=HTMLCanvasElement|OffscreenCanvas
export function makeCanvas(w:number,h:number):Cvs{
  if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
  return new OffscreenCanvas(w,h)
}
export function ctx2d(c:Cvs,opts?:CanvasRenderingContext2DSettings){
  const g=c.getContext('2d',opts) as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D|null
  if(!g)throw Error('Canvas 2D is not available')
  return g
}
export function canvasToBlob(c:Cvs,type='image/png',quality?:number):Promise<Blob>{
  if(c instanceof OffscreenCanvas)return c.convertToBlob({type,quality})
  return new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('toBlob failed')),type,quality))
}
