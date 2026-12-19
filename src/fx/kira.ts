// FX final v3: "Kira Kira" - a refined, dreamy photo-gloss filter (not a sticker overlay). Exactly THREE stars on a balanced triangle layout (see kiraLayout.ts):
//   1. the star       a slim four-way cross of light: a white-hot core, hair-thin spikes (vertical a little longer) that thin out to nothing, a crisp inner needle,
//                     and a soft honey-gold / amber halo around the white body. Drawn with gradients only, so it melts into the photo at any output size.
//   2. a light glow   gentle bloom of the brightest areas + a faint white lift (unchanged), so the photo itself looks glossy.
// Deterministic: the same photo always gives the same stars, sizes are relative to the image, so preview and download match.
import {makeCanvas,ctx2d,type Cvs} from './canvas'
import {chooseStars,type Star} from './kiraLayout'

export type KiraSource=CanvasImageSource&{width?:number,height?:number,naturalWidth?:number,naturalHeight?:number}
const dims=(s:KiraSource)=>({w:Number(s.naturalWidth??s.width),h:Number(s.naturalHeight??s.height)})
const clamp=(v:number,a=0,b=1)=>v<a?a:v>b?b:v
const T={analysis:240,arm:.16,lift:.025,bloomGain:.4,haze:.07}
type G2=CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D

function boxBlur(src:Float32Array,w:number,h:number,r:number,passes=2){
  let cur=Float32Array.from(src);const tmp=new Float32Array(src.length),cl=(v:number,m:number)=>v<0?0:v>m?m:v,d=2*r+1
  for(let p=0;p<passes;p++){
    for(let y=0;y<h;y++){const row=y*w;let s=0;for(let x=-r;x<=r;x++)s+=cur[row+cl(x,w-1)];for(let x=0;x<w;x++){tmp[row+x]=s/d;s+=cur[row+cl(x+r+1,w-1)]-cur[row+cl(x-r,w-1)]}}
    for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=tmp[cl(y,h-1)*w+x];for(let y=0;y<h;y++){cur[y*w+x]=s/d;s+=tmp[cl(y+r+1,h-1)*w+x]-tmp[cl(y-r,h-1)*w+x]}}
  }
  return cur
}

/** One star: slim four-way cross (reference: a thin, sharp lens-flare cross) in white, with a warm honey-gold halo. size 1 = the hero star. */
function drawStar(g:G2,cx:number,cy:number,long:number,size:number){
  const A=long*T.arm*size,V=A*1.18,H=A                       // half-lengths of the vertical / horizontal spikes
  g.save();g.translate(cx,cy)
  // nested, very faint, razor-thin four-point layers (long+needle ... short+soft): the edge feathers by itself and the tips end in hair-thin points
  const layer=(len:number,wd:number,alpha:number,rgb:string,mid:string)=>{
    // four slim spikes with concave sides (they pinch in right behind the base and run out to a hair-thin tip); wd = base half-width as a fraction of the arm length
    for(let k=0;k<4;k++){
      g.save();g.rotate(k*Math.PI/2);const L=(k%2===0?V:H)*len,bw=wd*L
      g.beginPath();g.moveTo(-bw,0);g.quadraticCurveTo(-bw*.1,-L*.32,0,-L);g.quadraticCurveTo(bw*.1,-L*.32,bw,0);g.closePath()
      const gr=g.createLinearGradient(0,0,0,-L)
      gr.addColorStop(0,`rgba(${rgb},${alpha})`);gr.addColorStop(.3,`rgba(${mid},${alpha*.8})`);gr.addColorStop(1,`rgba(${mid},0)`)
      g.fillStyle=gr;g.fill();g.restore()
    }
  }
  // 1. warm atmosphere: amber under-glow (normal blending: it tints a white background gently, so the star reads on snow / walls too) + honey halo that glows on dark areas
  const under=g.createRadialGradient(0,0,0,0,0,A*.5);under.addColorStop(0,'rgba(244,186,92,.34)');under.addColorStop(.45,'rgba(240,178,84,.12)');under.addColorStop(1,'rgba(240,176,84,0)')
  g.fillStyle=under;g.beginPath();g.arc(0,0,A*.5,0,Math.PI*2);g.fill()
  // 2. a faint gold cross just under the white one: gives the thin spikes a warm edge that stays visible on bright backgrounds
  for(let i=0;i<6;i++){const u=i/5;layer(1.26-.45*u,.03+.05*u,.09+.06*u,'238,178,84','242,190,100')}
  g.globalCompositeOperation='screen'
  const halo=g.createRadialGradient(0,0,0,0,0,A*.38);halo.addColorStop(0,'rgba(255,238,196,.75)');halo.addColorStop(.35,'rgba(255,224,152,.3)');halo.addColorStop(1,'rgba(255,214,130,0)')
  g.fillStyle=halo;g.beginPath();g.arc(0,0,A*.38,0,Math.PI*2);g.fill()
  g.globalCompositeOperation='source-over'
  // 3. the white cross
  const N=8;for(let i=0;i<N;i++){const u=i/(N-1);layer(1.2-.45*u,.012+.035*Math.pow(u,1.3),.24+.18*u,'255,255,252','255,246,222')}
  // 4. crisp inner needle (lens-flare sharpness) with a thin amber edge
  const lw=Math.max(1.2,long*.0014)
  for(const [wd,rgb,al] of [[lw*2.4,'240,184,92',.32],[lw*1.1,'255,255,252',1]] as const)for(const [ex,ey] of [[H*1.1,0],[0,V*1.1]] as const){
    const gr=g.createLinearGradient(-ex,-ey,ex,ey);gr.addColorStop(0,`rgba(${rgb},0)`);gr.addColorStop(.5,`rgba(${rgb},${al})`);gr.addColorStop(1,`rgba(${rgb},0)`)
    g.strokeStyle=gr;g.lineWidth=wd;g.beginPath();g.moveTo(-ex,-ey);g.lineTo(ex,ey);g.stroke()
  }
  // 5. white-hot core
  const core=g.createRadialGradient(0,0,0,0,0,A*.2);core.addColorStop(0,'rgba(255,255,255,1)');core.addColorStop(.45,'rgba(255,251,238,.9)');core.addColorStop(1,'rgba(255,240,205,0)')
  g.fillStyle=core;g.beginPath();g.arc(0,0,A*.2,0,Math.PI*2);g.fill()
  g.restore()
}

export async function renderKiraKira(source:KiraSource,opts:{maxOutput?:number}={}):Promise<Cvs>{
  const {w:sw,h:sh}=dims(source),k=Math.min(1,(opts.maxOutput??4096)/Math.max(sw,sh))
  const ow=Math.max(1,Math.round(sw*k)),oh=Math.max(1,Math.round(sh*k)),long=Math.max(ow,oh)
  const out=makeCanvas(ow,oh),g=ctx2d(out);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(source,0,0,ow,oh)

  // analysis copy (same recipe for preview and download => the same stars)
  const ak=Math.min(1,T.analysis/Math.max(sw,sh)),aw=Math.max(8,Math.round(sw*ak)),ah=Math.max(8,Math.round(sh*ak))
  const ac=makeCanvas(aw,ah),ag=ctx2d(ac,{willReadFrequently:true});ag.imageSmoothingEnabled=true;ag.imageSmoothingQuality='high';ag.drawImage(source,0,0,aw,ah)
  const stars:Star[]=chooseStars((()=>{const d=ag.getImageData(0,0,aw,ah).data,L=new Float32Array(aw*ah);for(let i=0;i<aw*ah;i++)L[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];return L})(),aw,ah)

  // light glow: only the brightest parts bloom, plus a faint dreamy haze and a clean white lift
  const px=ag.getImageData(0,0,aw,ah).data,n=aw*ah,ch=[new Float32Array(n),new Float32Array(n),new Float32Array(n)]
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)ch[c][i]=Math.pow(clamp((px[i*4+c]-160)/95),1.3)*255
  const rs=Math.max(2,Math.round(aw*.014)),rb=Math.max(4,Math.round(aw*.04)),img=new ImageData(aw,ah)
  const small=ch.map(p=>boxBlur(p,aw,ah,rs,2)),big=ch.map(p=>boxBlur(p,aw,ah,rb,2))
  for(let i=0;i<n;i++){for(let c=0;c<3;c++)img.data[i*4+c]=clamp(small[c][i]*.7+big[c][i]*1.0,0,255);img.data[i*4+3]=255}
  const bc=makeCanvas(aw,ah);ctx2d(bc).putImageData(img,0,0)
  g.globalCompositeOperation='screen';g.globalAlpha=T.bloomGain;g.drawImage(bc as unknown as CanvasImageSource,0,0,ow,oh)
  const hz=[0,1,2].map(c=>{const pl=new Float32Array(n);for(let i=0;i<n;i++)pl[i]=px[i*4+c];return boxBlur(pl,aw,ah,Math.max(3,Math.round(aw*.03)),3)}),hi=new ImageData(aw,ah)
  for(let i=0;i<n;i++){for(let c=0;c<3;c++)hi.data[i*4+c]=hz[c][i];hi.data[i*4+3]=255}
  const hc=makeCanvas(aw,ah);ctx2d(hc).putImageData(hi,0,0)
  g.globalAlpha=T.haze;g.drawImage(hc as unknown as CanvasImageSource,0,0,ow,oh)
  g.globalAlpha=T.lift;g.fillStyle='#ffffff';g.fillRect(0,0,ow,oh)
  g.globalAlpha=1;g.globalCompositeOperation='source-over'

  for(const s of stars)drawStar(g,s.x*ow,s.y*oh,long,s.size)
  return out
}
