// FX-01 prototype: "Flip Phone" — an early camera-phone image pipeline that runs entirely on the user's device
// (Canvas 2D + typed arrays, no network, no dependencies). It is wired into the app as the Flip Phone filter (see engine.ts).
//
// Pipeline, in the order light actually travels through a cheap early camera phone:
//   1. effective resolution      the tiny sensor/ISP output (downscale to `resolution` px on the long edge)
//   2. exposure + highlight bloom  linear light: over-exposure, blown highlights spreading into neighbours
//   3. lens softness (+ weaker edges) and optional hand-shake motion blur   -- optical, before the sensor
//   4. tone: low contrast, black lift (grey haze) and a warm-yellow / cool-green colour cast
//   5. chroma bleed              cheap colour sub-sampling (colour is blurrier than brightness)
//   6. over-sharpening halo      the cheap "crispening" those phones applied after the blur
//   7. sensor noise              luma grain (heavier in shadows) + blotchy chroma noise
//   8. JPEG compression          a real canvas JPEG encode/decode round trip, at the low working resolution
//   9. smooth upscale to the output size (so there are no hard pixel squares)

import {makeCanvas,ctx2d,canvasToBlob,type Cvs} from './canvas'

export type FlipPhoneParams = {
  resolution: number   // effective long-edge pixels (160-1600). Lower = less detail.
  softness: number     // lens blur sigma in working-resolution px (0-4)
  edgeSoftness: number // extra blur towards the corners, 0-1
  exposure: number     // EV, -1.5..+1.5
  bloom: number        // highlight diffusion amount 0-1.5
  bloomRadius: number  // 0-1 (fraction of a fixed maximum radius)
  contrast: number     // 0.4-1.2 (1 = unchanged)
  blackLift: number    // 0-0.25 grey haze in the shadows
  cast: number         // -1 cool-green .. 0 none .. +1 warm-yellow
  saturation: number   // 0-1.5
  chromaBleed: number  // chroma blur sigma in working px (0-4)
  sharpen: number      // over-sharpening halo amount 0-1.5
  noise: number        // luma noise 0-1
  chromaNoise: number  // colour blotches 0-1
  jpegQuality: number  // 0.05-1 (1 = skip)
  shake: number        // motion blur length in working px (0 = off)
  shakeAngle: number   // degrees
  midDarken: number    // 1-1.5 gamma on the mid-tones: early auto-exposure keeps mids low while the highlights blow out
  diffuse: number      // 0-1 soft-focus fog: blends in a heavily blurred copy (the milky, hazy look of an old lens)
  blowout: number      // 0-1 how hard highlights clip to white (0 = soft roll-off)
  neutralize: number   // 0-1 partial auto white-balance first, so the cast reads the same on every photo
  seed: number         // noise seed, keeps the preview and the saved file identical
}

// Lets the browser paint/handle input between heavy stages, so a long render does not freeze the page.
const tick=()=>new Promise<void>(r=>setTimeout(r,0))

// ---- small numeric helpers -------------------------------------------------------------------------------------
const srgbToLinear=(()=>{const t=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;t[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}return t})()
const linearToSrgb=(c:number)=>c<=.0031308?12.92*c:1.055*Math.pow(c,1/2.4)-.055
const clamp=(v:number,a=0,b=1)=>v<a?a:v>b?b:v
function rng(seed:number){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function gauss(r:()=>number){let u=0,v=0;while(!u)u=r();while(!v)v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}

// Gaussian blur of one float plane. Small sigmas use an exact kernel; larger ones use three sliding-window box passes
// (the standard fast approximation, O(pixels) instead of O(pixels x radius)).
function boxPass(src:Float32Array,dst:Float32Array,w:number,h:number,r:number,horizontal:boolean){
  const d=2*r+1,len=horizontal?w:h,lines=horizontal?h:w,stride=horizontal?1:w,lineStride=horizontal?w:1
  for(let l=0;l<lines;l++){
    const base=l*lineStride;let acc=0
    for(let i=-r;i<=r;i++)acc+=src[base+(i<0?0:i>=len?len-1:i)*stride]
    for(let i=0;i<len;i++){
      dst[base+i*stride]=acc/d
      const add=i+r+1,sub=i-r;acc+=src[base+(add>=len?len-1:add)*stride]-src[base+(sub<0?0:sub)*stride]
    }
  }
}
function blurPlane(src:Float32Array,w:number,h:number,sigma:number){
  if(sigma<.15)return src
  if(sigma>=1.6){
    const ideal=Math.sqrt(12*sigma*sigma/3+1),wl0=Math.floor(ideal)%2===0?Math.floor(ideal)-1:Math.floor(ideal),wu=wl0+2
    const m=Math.round((12*sigma*sigma-3*wl0*wl0-12*wl0-9)/(-4*wl0-4)),radii=[0,1,2].map(i=>((i<m?wl0:wu)-1)/2)
    let a=Float32Array.from(src),b=new Float32Array(src.length)
    for(const r of radii){boxPass(a,b,w,h,Math.max(1,r),true);boxPass(b,a,w,h,Math.max(1,r),false)}
    return a
  }
  const rad=Math.max(1,Math.ceil(sigma*3)),k=new Float32Array(rad*2+1);let sum=0
  for(let i=-rad;i<=rad;i++){const v=Math.exp(-(i*i)/(2*sigma*sigma));k[i+rad]=v;sum+=v}
  for(let i=0;i<k.length;i++)k[i]/=sum
  const tmp=new Float32Array(src.length),out=new Float32Array(src.length)
  for(let y=0;y<h;y++){const row=y*w;for(let x=0;x<w;x++){let a=0;for(let i=-rad;i<=rad;i++){const xx=x+i<0?0:x+i>=w?w-1:x+i;a+=src[row+xx]*k[i+rad]}tmp[row+x]=a}}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let a=0;for(let i=-rad;i<=rad;i++){const yy=y+i<0?0:y+i>=h?h-1:y+i;a+=tmp[yy*w+x]*k[i+rad]}out[y*w+x]=a}
  return out
}
const split=(p:Float32Array,n:number)=>[0,1,2].map(c=>{const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=p[i*3+c];return o})
const join=(pl:Float32Array[],n:number)=>{const o=new Float32Array(n*3);for(let i=0;i<n;i++){o[i*3]=pl[0][i];o[i*3+1]=pl[1][i];o[i*3+2]=pl[2][i]}return o}
const blurRGB=(p:Float32Array,w:number,h:number,s:number)=>s<.15?p:join(split(p,w*h).map(pl=>blurPlane(pl,w,h,s)),w*h)

// Directional (hand-shake) blur: average of samples along a line, bilinear taps.
function motionBlur(p:Float32Array,w:number,h:number,len:number,angleDeg:number){
  const n=Math.max(3,Math.round(len)*2+1),a=angleDeg*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),out=new Float32Array(p.length)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let r=0,g=0,b=0
    for(let i=0;i<n;i++){
      const t=(i/(n-1)-.5)*len,sx=clamp(x+dx*t,0,w-1),sy=clamp(y+dy*t,0,h-1)
      const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),fx=sx-x0,fy=sy-y0
      const i00=(y0*w+x0)*3,i10=(y0*w+x1)*3,i01=(y1*w+x0)*3,i11=(y1*w+x1)*3
      const w00=(1-fx)*(1-fy),w10=fx*(1-fy),w01=(1-fx)*fy,w11=fx*fy
      r+=p[i00]*w00+p[i10]*w10+p[i01]*w01+p[i11]*w11
      g+=p[i00+1]*w00+p[i10+1]*w10+p[i01+1]*w01+p[i11+1]*w11
      b+=p[i00+2]*w00+p[i10+2]*w10+p[i01+2]*w01+p[i11+2]*w11
    }
    const o=(y*w+x)*3;out[o]=r/n;out[o+1]=g/n;out[o+2]=b/n
  }
  return out
}

// Colour cast model (calibrated against five real flip-phone photos). The reference photos are NOT uniformly tinted:
// warm ones are amber in the shadows/mid-tones (shadow R:B about 2:1) but their blown highlights go white, and the
// cool ones are blue-cyan in the shadows/mid-tones with slightly cool highlights. So the cast is a tint of the
// mid-tones plus a tinted black point (the "haze"), fading out in the highlights.
//   cast > 0 warm amber-yellow, cast < 0 cool cyan-blue.
export function castCurve(cast:number){
  const w=clamp(Math.max(0,cast)),k=clamp(Math.max(0,-cast))
  const mix=(neutral:number,warm:number,cool:number)=>neutral+w*(warm-neutral)+k*(cool-neutral)
  return {
    mid:[mix(1,1.26,.86),mix(1,.96,1.03),mix(1,.64,1.13)] as const,
    hi:[mix(1,1,.95),mix(1,1,1.01),mix(1,.96,1.03)] as const,
    lift:[w*.17+k*.035,w*.095+k*.065,w*.04+k*.09] as const
  }
}

export type FlipPhoneSource=CanvasImageSource&{width?:number,height?:number,naturalWidth?:number,naturalHeight?:number,videoWidth?:number}
const dims=(s:FlipPhoneSource)=>({w:Number(s.naturalWidth??s.videoWidth??s.width),h:Number(s.naturalHeight??s.height)})

/** Renders the effect. Returns a canvas at the source's size (capped at maxOutput on the long edge). */
export async function renderFlipPhone(source:FlipPhoneSource,params:FlipPhoneParams,opts:{maxOutput?:number,outputScale?:'source'|'working'}={}):Promise<Cvs>{
  const {w:sw,h:sh}=dims(source),maxOut=opts.maxOutput??4096
  const k=Math.min(1,params.resolution/Math.max(sw,sh)),w=Math.max(8,Math.round(sw*k)),h=Math.max(8,Math.round(sh*k)),n=w*h
  // 1) effective resolution
  const work=makeCanvas(w,h)
  const wg=ctx2d(work,{willReadFrequently:true})
  wg.imageSmoothingEnabled=true;wg.imageSmoothingQuality='high';wg.drawImage(source,0,0,w,h)
  const src=wg.getImageData(0,0,w,h).data
  let lin=new Float32Array(n*3)
  for(let i=0;i<n;i++){lin[i*3]=srgbToLinear[src[i*4]];lin[i*3+1]=srgbToLinear[src[i*4+1]];lin[i*3+2]=srgbToLinear[src[i*4+2]]}
  // 2) exposure + bloom (linear light)
  const gainE=Math.pow(2,params.exposure);for(let i=0;i<lin.length;i++)lin[i]*=gainE
  if(params.bloom>0){
    const hi=new Float32Array(n*3);const thr=.62
    for(let i=0;i<n;i++){const l=.2126*lin[i*3]+.7152*lin[i*3+1]+.0722*lin[i*3+2],f=l>thr?(l-thr)/Math.max(l,1e-4):0;hi[i*3]=lin[i*3]*f;hi[i*3+1]=lin[i*3+1]*f;hi[i*3+2]=lin[i*3+2]*f}
    const sig=Math.max(1,params.bloomRadius*Math.max(w,h)*.035),glow=blurRGB(hi,w,h,sig)
    for(let i=0;i<lin.length;i++)lin[i]+=glow[i]*params.bloom*1.6
  }
  // soft highlight shoulder: highlights clip gently instead of hard
  // (scaled by the brightest channel so blown skies keep their hue instead of shifting grey/blue)
  const knee=2.2*(1-params.blowout)
  for(let i=0;i<n;i++){const o=i*3,m=Math.max(lin[o],lin[o+1],lin[o+2]);if(m>.85){const f=(.85+(m-.85)/(1+(m-.85)*knee))/m;lin[o]*=f;lin[o+1]*=f;lin[o+2]*=f}}
  await tick()
  // 2b) soft-focus fog: mix in a heavily blurred copy so edges melt and light spreads (old-lens milkiness)
  if(params.diffuse>.01){
    const fog=blurRGB(lin,w,h,Math.max(2,Math.max(w,h)*.022)),d=params.diffuse
    for(let i=0;i<lin.length;i++)lin[i]=lin[i]*(1-d*.6)+fog[i]*d*.6+Math.max(0,fog[i]-lin[i])*d*.25
  }
  await tick()
  // 3) lens softness (weaker towards the corners) and shake, both on the linear image
  if(params.softness>.1||params.edgeSoftness>0){
    const base=blurRGB(lin,w,h,params.softness),edge=params.edgeSoftness>0?blurRGB(lin,w,h,params.softness*2.4+.6):base
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=(x/(w-1)-.5)*2,dy=(y/(h-1)-.5)*2,r2=Math.min(1,(dx*dx+dy*dy)/2),m=params.edgeSoftness*r2*r2,o=(y*w+x)*3
      for(let c=0;c<3;c++)lin[o+c]=base[o+c]*(1-m)+edge[o+c]*m
    }
  }
  if(params.shake>.2)lin=motionBlur(lin,w,h,params.shake,params.shakeAngle)
  // 4) tone + colour cast (in display space)
  const rgb=new Float32Array(n*3);for(let i=0;i<rgb.length;i++)rgb[i]=clamp(linearToSrgb(Math.max(0,lin[i])))
  const {mid,hi,lift}=castCurve(params.cast)
  // partial auto white-balance (gray-world on the mid-tones) so the same cast reads the same on a warm sunset and a cool room
  const wb=[1,1,1]
  if(params.neutralize>0){
    const sum=[0,0,0];let cnt=0
    for(let i=0;i<n;i+=3){const o=i*3,l=.2126*rgb[o]+.7152*rgb[o+1]+.0722*rgb[o+2];if(l>.15&&l<.85){sum[0]+=rgb[o];sum[1]+=rgb[o+1];sum[2]+=rgb[o+2];cnt++}}
    if(cnt>20){const m=[sum[0]/cnt,sum[1]/cnt,sum[2]/cnt],avg=(m[0]+m[1]+m[2])/3;for(let c=0;c<3;c++)wb[c]=clamp(Math.pow(avg/Math.max(m[c],.02),params.neutralize),.78,1.28)}
  }
  for(let i=0;i<n;i++){
    const o=i*3,l=.2126*rgb[o]+.7152*rgb[o+1]+.0722*rgb[o+2]
    const t=clamp((l-.55)/.4),wHi=t*t*(3-2*t)                          // 0 in mid-tones, 1 in the highlights
    for(let c=0;c<3;c++){
      let v=l+(rgb[o+c]*wb[c]-l)*params.saturation                    // white-balance + saturation
      v=.5+(v-.5)*params.contrast                                     // low contrast
      v=Math.pow(clamp(v),params.midDarken)
      v*=mid[c]*(1-wHi)+hi[c]*wHi                                      // tint mid-tones, keep highlights near white
      const black=params.blackLift+lift[c]                              // tinted black point = the grey/amber/blue haze
      v=black+(1-black)*v
      v*=1+.14*params.blowout                                          // pushes the brightest areas over the clip point
      rgb[o+c]=clamp(v)
    }
  }
  let out=rgb
  // 5) chroma bleed in YCbCr
  if(params.chromaBleed>.15){
    const Y=new Float32Array(n),Cb=new Float32Array(n),Cr=new Float32Array(n)
    for(let i=0;i<n;i++){const r=out[i*3],g=out[i*3+1],b=out[i*3+2];Y[i]=.299*r+.587*g+.114*b;Cb[i]=-.168736*r-.331264*g+.5*b;Cr[i]=.5*r-.418688*g-.081312*b}
    const cb=blurPlane(Cb,w,h,params.chromaBleed),cr=blurPlane(Cr,w,h,params.chromaBleed)
    out=new Float32Array(n*3)
    for(let i=0;i<n;i++){out[i*3]=clamp(Y[i]+1.402*cr[i]);out[i*3+1]=clamp(Y[i]-.344136*cb[i]-.714136*cr[i]);out[i*3+2]=clamp(Y[i]+1.772*cb[i])}
  }
  // 6) over-sharpening halo
  if(params.sharpen>.02){
    const soft=blurRGB(out,w,h,.9),s=new Float32Array(out.length)
    for(let i=0;i<out.length;i++)s[i]=clamp(out[i]+(out[i]-soft[i])*params.sharpen*2.2)
    out=s
  }
  // 7) sensor noise
  const rand=rng(params.seed)
  if(params.noise>0||params.chromaNoise>0){
    const cw=Math.max(2,Math.ceil(w/2)),ch=Math.max(2,Math.ceil(h/2)),blot=[0,1,2].map(()=>{const p=new Float32Array(cw*ch);for(let i=0;i<p.length;i++)p[i]=gauss(rand);return blurPlane(p,cw,ch,1.2)})
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const o=(y*w+x)*3,l=.2126*out[o]+.7152*out[o+1]+.0722*out[o+2],amp=params.noise*.085*(1.35-l),ln=gauss(rand)*amp
      const bi=Math.min(ch-1,y>>1)*cw+Math.min(cw-1,x>>1)
      for(let c=0;c<3;c++)out[o+c]=clamp(out[o+c]+ln+blot[c][bi]*params.chromaNoise*.12)
    }
  }
  // write back, then 8) a real JPEG encode/decode at the working resolution
  const id=wg.createImageData(w,h)
  for(let i=0;i<n;i++){id.data[i*4]=Math.round(out[i*3]*255);id.data[i*4+1]=Math.round(out[i*3+1]*255);id.data[i*4+2]=Math.round(out[i*3+2]*255);id.data[i*4+3]=255}
  wg.putImageData(id,0,0)
  let stage:CanvasImageSource=work
  if(params.jpegQuality<.99){
    const blob=await canvasToBlob(work,'image/jpeg',params.jpegQuality).catch(()=>null)
    if(blob){const bmp=await createImageBitmap(blob);stage=bmp}
  }
  // 9) smooth upscale to the output size
  const ok=opts.outputScale==='working'?1:Math.min(1,maxOut/Math.max(sw,sh)),ow=opts.outputScale==='working'?w:Math.round(sw*ok),oh=opts.outputScale==='working'?h:Math.round(sh*ok)
  const result=makeCanvas(ow,oh)
  const rg=ctx2d(result)
  rg.imageSmoothingEnabled=true;rg.imageSmoothingQuality='high';rg.drawImage(stage,0,0,ow,oh)
  if(stage instanceof ImageBitmap)stage.close()
  return result
}

// ---- Product-facing look: only two user controls -------------------------------------------------------------------
// strength 0..1 (how far from the original) and tone -1 (cool green) .. +1 (warm yellow). Every low-level value is
// derived here, so the product UI never needs to expose them. Values are a first pass from the written brief and still
// need calibration against the real flip-phone reference photos.
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export function flipPhoneLook(strength:number,tone:number,seed=7):FlipPhoneParams{
  const s=clamp(strength),t=clamp(tone,-1,1),warm=Math.max(0,t),cool=Math.max(0,-t),shakeAmt=clamp((s-.7)/.3)
  // Identity: a cold, milky, soft-focus low-quality phone selfie. The fog (diffuse, lifted blacks, bloom, softness) is
  // always on; the tone slider only moves the colour from blue-grey/green-grey (left) through natural to warm yellow (right).
  return {
    resolution:Math.round(lerp(1300,430,s)),
    softness:lerp(.45,1.8,s),
    edgeSoftness:lerp(.15,.6,s),
    exposure:lerp(0,.14,s)+.1*warm*s+.05*cool*s,     // no forced darkening: each photo keeps its own light
    bloom:lerp(.15,.62,s)+.1*warm*s,
    bloomRadius:.6,
    diffuse:lerp(.1,.62,s),
    contrast:lerp(1,.84,s),
    blackLift:lerp(0,.085,s),
    cast:t*lerp(.6,1.1,s),
    saturation:lerp(1,.86,s)-.04*cool*s,             // faded, airy rather than a saturated blue filter
    chromaBleed:lerp(.4,2,s),
    sharpen:lerp(.08,.3,s),
    noise:lerp(.03,.22,s),
    chromaNoise:lerp(.03,.22,s),
    jpegQuality:lerp(.85,.42,s),
    midDarken:lerp(1,1.06,s),blowout:s*(.2+.5*warm),neutralize:.5*s,
    shake:3.2*shakeAmt*shakeAmt,shakeAngle:24,        // only a faint hint, and only at the top of the strength range
    seed
  }
}
// First-pass product defaults (still subject to the designer's approval): fairly strong, leaning cool blue-green/grey-green.
export const flipPhoneDefaults={strength:.65,tone:-.45}
export const renderFlipPhoneLook=(source:FlipPhoneSource,strength:number,tone:number,opts?:{maxOutput?:number})=>renderFlipPhone(source,flipPhoneLook(strength,tone),opts)
