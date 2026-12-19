// Purikura filter renderer (runs in the FX worker, or on the main thread as fallback): clear photo layer + the supplied Pink Candy text sticker + a few supplied
// stickers, composed on the UNCROPPED photo at the final output size (the download is composed at its own size, never an enlarged preview).
// Layout decisions live in purikuraLayout.ts (pure); pixel work in purikuraPhoto.ts (pure).
import {makeCanvas,ctx2d,type Cvs} from './canvas'
import {purikuraPhoto} from './purikuraPhoto'
import {planLayout,cornerFeatures,strongFeatures} from './purikuraLayout'

export type PuriAssets=Record<string,ImageBitmap>   // 'text/<id>' | 'sticker/<id>'
const luma=(src:ImageBitmap,w:number)=>{
  const h=Math.max(8,Math.round(w*src.height/src.width)),c=makeCanvas(w,h),g=ctx2d(c,{willReadFrequently:true});g.drawImage(src,0,0,w,h)
  const d=g.getImageData(0,0,w,h).data,Y=new Float32Array(w*h);for(let i=0;i<w*h;i++)Y[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2]
  return {Y,w,h}
}

export async function renderPurikura(source:ImageBitmap,assets:PuriAssets,opts:{maxOutput?:number,seed:number}):Promise<Cvs>{
  const sw=source.width,sh=source.height,k=Math.min(1,(opts.maxOutput??4096)/Math.max(sw,sh)),w=Math.max(1,Math.round(sw*k)),h=Math.max(1,Math.round(sh*k))
  const out=makeCanvas(w,h),g=ctx2d(out,{willReadFrequently:true})
  g.imageSmoothingQuality='high';g.drawImage(source,0,0,w,h)
  const px=purikuraPhoto(g.getImageData(0,0,w,h).data,w,h);g.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>,w,h),0,0)
  const a=luma(source,64),b=luma(source,128)
  const plan=planLayout({w,h,seed:opts.seed,ratio:id=>{const s=assets[id];return s?s.height/s.width:0},corner:cornerFeatures(a.Y,a.w,a.h),strong:strongFeatures(b.Y,b.w,b.h)})
  const u=Math.min(w,h)
  for(const it of plan){
    const im=assets[it.id];if(!im)continue
    g.save();g.translate(it.cx,it.cy);g.rotate(it.deg*Math.PI/180);g.shadowColor='rgba(170,50,110,.2)';g.shadowBlur=u*.01;g.shadowOffsetY=u*.004
    g.imageSmoothingQuality='high';g.drawImage(im,-it.width/2,-it.width*im.height/im.width/2,it.width,it.width*im.height/im.width);g.restore()
  }
  return out
}
