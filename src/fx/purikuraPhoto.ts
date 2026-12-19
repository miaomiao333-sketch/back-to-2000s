// Purikura photo layer: clear, bright, slightly pink. Pure typed-array code (no DOM), memory-lean so it also runs at the 4096 px download size:
// the highlight glow is computed on a <= 512 px grid and sampled bilinearly; everything else is streamed per pixel.
// No face detection, no smoothing, no soft focus, no paper tone, no halftone.
const clamp=(v:number,lo:number,hi:number)=>v<lo?lo:v>hi?hi:v

function boxBlur(src:Float32Array,w:number,h:number,rad:number){
  rad=Math.max(1,Math.round(rad));const tmp=new Float32Array(w*h),out=new Float32Array(w*h),k=1/(2*rad+1)
  for(let y=0;y<h;y++){const o=y*w;let s=0;for(let i=-rad;i<=rad;i++)s+=src[o+clamp(i,0,w-1)];for(let x=0;x<w;x++){tmp[o+x]=s*k;s+=src[o+Math.min(w-1,x+rad+1)]-src[o+Math.max(0,x-rad)]}}
  for(let x=0;x<w;x++){let s=0;for(let i=-rad;i<=rad;i++)s+=tmp[clamp(i,0,h-1)*w+x];for(let y=0;y<h;y++){out[y*w+x]=s*k;s+=tmp[Math.min(h-1,y+rad+1)*w+x]-tmp[Math.max(0,y-rad)*w+x]}}
  return out
}

export function purikuraPhoto(src:Uint8ClampedArray,w:number,h:number):Uint8ClampedArray{
  const n=w*h,out=new Uint8ClampedArray(n*4)
  let mean=0,sr=0,sg=0,sb=0,cnt=0
  for(let i=0;i<n;i++){const r=src[i*4]/255,g=src[i*4+1]/255,b=src[i*4+2]/255,y=.299*r+.587*g+.114*b;mean+=y;if(y>.25&&y<.8){sr+=r;sg+=g;sb+=b;cnt++}}
  mean/=n
  // gentle cast removal on mid-tones only (at most +-3 %)
  let gr=1,gg=1,gb=1
  if(cnt>n*.05){const m=(sr+sg+sb)/(3*cnt);gr=clamp(1+(m/(sr/cnt)-1)*.3,.97,1.03);gg=clamp(1+(m/(sg/cnt)-1)*.3,.97,1.03);gb=clamp(1+(m/(sb/cnt)-1)*.3,.97,1.03)}
  const gamma=1-.14*clamp((.55-mean)/.3,0,1)               // only dark pictures are lifted; bright ones stay as they are
  // highlight glow on a small grid
  const k=Math.max(1,Math.ceil(Math.max(w,h)/512)),gw=Math.ceil(w/k),gh=Math.ceil(h/k),hi=new Float32Array(gw*gh),cntg=new Float32Array(gw*gh)
  for(let y=0;y<h;y++){const gy=Math.floor(y/k)*gw;for(let x=0;x<w;x++){const i=(y*w+x)*4,yy=(.299*src[i]+.587*src[i+1]+.114*src[i+2])/255,j=gy+Math.floor(x/k);hi[j]+=Math.max(0,yy-.8)/.2;cntg[j]++}}
  for(let j=0;j<hi.length;j++)hi[j]/=cntg[j]||1
  const bl=boxBlur(boxBlur(hi,gw,gh,Math.max(2,w/90)/k),gw,gh,Math.max(2,w/90)/k)
  const glowAt=(x:number,y:number)=>{const fx=clamp(x/k-.5,0,gw-1),fy=clamp(y/k-.5,0,gh-1),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(gw-1,x0+1),y1=Math.min(gh-1,y0+1),tx=fx-x0,ty=fy-y0
    return (bl[y0*gw+x0]*(1-tx)+bl[y0*gw+x1]*tx)*(1-ty)+(bl[y1*gw+x0]*(1-tx)+bl[y1*gw+x1]*tx)*ty}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4
    let R=Math.pow(clamp(src[i]/255*gr,0,1),gamma),G=Math.pow(clamp(src[i+1]/255*gg,0,1),gamma),B=Math.pow(clamp(src[i+2]/255*gb,0,1),gamma)
    const yv=.299*R+.587*G+.114*B,mx=Math.max(R,G,B),mn=Math.min(R,G,B),s=mx>0?(mx-mn)/mx:0
    const v=1+.2*(1-s)*(1-s)+.04                           // vibrance: dull colours gain more than vivid ones
    R=yv+(R-yv)*v;G=yv+(G-yv)*v;B=yv+(B-yv)*v
    const hl=yv*yv;R+=.02*hl;B+=.006*hl;G-=.003*hl         // faint pink in the light tones
    B+=.008*(1-yv)*(1-yv)                                   // faint cool-pink in the shade (no lifted blacks)
    const gl=glowAt(x,y)*.14;R+=gl*(1-R);G+=gl*(1-G)*.97;B+=gl*(1-B)*.98
    out[i]=clamp(R,0,1)*255+.5;out[i+1]=clamp(G,0,1)*255+.5;out[i+2]=clamp(B,0,1)*255+.5;out[i+3]=255
  }
  return out
}
