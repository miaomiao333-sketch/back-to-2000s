// Purikura composition planner (pure functions, no DOM): decides which supplied stickers go where, at what size and angle, for ONE photo and ONE layout.
// Everything is in units of the output size, so the preview (<= 960 px) and the 4096 px download of the same photo get the same composition; the seed comes from
// the caller (the photo's own size), never from the pixel size, so the word and the stagger do not change between preview and download.
// Rules (accepted art lock): 5 % safe margin on the ROTATED sticker including its glow; a sticker never covers the lettering; stickers stay off hard-edged
// lettering (meme captions); anything that does not fit is shrunk to 80 % / 64 % and then omitted; accessories prefer the title's outer end (no face detection exists).
export const WORDS=['kawaii','daisuki','nakayoshi','saikyo','tenshi','saikou'] as const
export const SAFE=.05
export type Item={id:string,cx:number,cy:number,width:number,deg:number,text:boolean}
type Rect={x0:number,y0:number,x1:number,y1:number}

export function rng(seed:number){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v

/** Edge energy of the four corner regions and of corner-anchored footprints, from a luminance thumbnail (0..255, row-major, W x H; the engine uses 64 px wide). */
export function cornerFeatures(Yd:ArrayLike<number>,W:number,H:number){
  const Y=(x:number,y:number)=>Yd[y*W+x]
  const e=(x0:number,y0:number,x1:number,y1:number)=>{let s=0,n=0;for(let y=Math.max(1,y0);y<Math.min(H-1,y1);y++)for(let x=Math.max(1,x0);x<Math.min(W-1,x1);x++){s+=Math.abs(Y(x+1,y)-Y(x-1,y))+Math.abs(Y(x,y+1)-Y(x,y-1));n++}return n?s/n:0}
  const cw=Math.round(W*.32),ch=Math.round(H*.32)
  const rect=(c:number,fw:number,fh:number)=>{const x0=c%2===0?0:Math.round(W*(1-fw)),x1=c%2===0?Math.round(W*fw):W,y0=c<2?0:Math.round(H*(1-fh)),y1=c<2?Math.round(H*fh):H;return e(x0,y0,x1,y1)}
  return {corner:[e(0,0,cw,ch),e(W-cw,0,W,ch),e(0,H-ch,cw,H),e(W-cw,H-ch,W,H)],rect,mean:e(0,0,W,H)}
}
/** Share of strong hard edges (caption text, grids, outlines) in a rectangle given in fractions, from a luminance thumbnail (128 px wide). Not semantic. */
export function strongFeatures(Yd:ArrayLike<number>,W:number,H:number){
  const Y=(x:number,y:number)=>Yd[y*W+x]
  return (x0:number,y0:number,x1:number,y1:number)=>{const a=Math.max(1,Math.floor(x0*W)),b=Math.max(1,Math.floor(y0*H)),c=Math.min(W-1,Math.ceil(x1*W)),e=Math.min(H-1,Math.ceil(y1*H));let s=0,n=0
    for(let y=b;y<e;y++)for(let x=a;x<c;x++){n++;if(Math.abs(Y(x+1,y)-Y(x-1,y))+Math.abs(Y(x,y+1)-Y(x,y-1))>140)s++}
    return n?s/n:0}
}

/** The middle of the picture (where the subject usually is): stickers may only graze it, text even less. No face detection: this is only a geometric keep-out zone. */
export const CENTER={x0:.27,y0:.22,x1:.73,y1:.78}
const TEXT_CENTER=.2   // share of a text sticker allowed inside the keep-out zone
const centerShare=(rc:Rect,w:number,h:number)=>{const ix=Math.max(0,Math.min(rc.x1,CENTER.x1*w)-Math.max(rc.x0,CENTER.x0*w)),iy=Math.max(0,Math.min(rc.y1,CENTER.y1*h)-Math.max(rc.y0,CENTER.y0*h));return ix*iy/((rc.x1-rc.x0)*(rc.y1-rc.y0))}
const rotHalf=(cw:number,ch:number,r:number)=>({hw:(Math.abs(cw*Math.cos(r))+Math.abs(ch*Math.sin(r)))/2,hh:(Math.abs(cw*Math.sin(r))+Math.abs(ch*Math.cos(r)))/2})
const overlap=(a:Rect,b:Rect)=>a.x0<b.x1&&b.x0<a.x1&&a.y0<b.y1&&b.y0<a.y1
const shrink=(r:Rect,k:number):Rect=>{const dx=(r.x1-r.x0)*k,dy=(r.y1-r.y0)*k;return {x0:r.x0+dx,y0:r.y0+dy,x1:r.x1-dx,y1:r.y1-dy}}

export type PlanInput={
  w:number,h:number,seed:number,
  ratio:(id:string)=>number,                                         // asset height / width, 0 when the asset is missing
  corner:ReturnType<typeof cornerFeatures>,strong:ReturnType<typeof strongFeatures>
}
/** The single Purikura composition (formerly "Magazine", rebalanced): a big word in a top corner (right first), a smaller word in the bottom corner of the SAME side,
 *  the angel-heart doodle at the other end of the big word's edge (top-left when the word is top-right), the pink heart in the bottom corner of the other side
 *  (bottom-left), and a little star / sparkle as accents. Priority when space is short: big word (always present) > small word > stickers.
 *  Returns the stickers in drawing order. Rect = rotated bounding box incl. glow (exposed for tests). */
export function planLayout(inp:PlanInput):(Item&{rc:Rect})[]{
  const {w,h,ratio,corner:E,strong}=inp,u=Math.min(w,h),M=u*SAFE,quiet=E.mean*1.25
  const rand=rng((inp.seed^0x9E3779B1)>>>0)
  const key=WORDS[inp.seed%WORDS.length],key2=WORDS[(inp.seed%WORDS.length+2)%WORDS.length]
  const taken:(Rect&{text?:boolean})[]=[],plan:(Item&{rc:Rect})[]=[]
  /** keeps the rotated sticker + glow inside the safe margin, off other stickers and off hard-edged lettering; shrinks to 80 % / 64 % before giving up.
   *  relax = the big word: only margin and overlap rules apply (it must always appear). */
  const place=(id:string,size:number,anchors:[number,number][],deg:number,protectCore=.14,maxCenter=.2,relax=false)=>{
    const r=ratio(id);if(!r)return null
    for(const k of [1,.8,.64])for(const [ax,ay] of anchors){
      const cw=size*k,ch=cw*r,rad=deg*Math.PI/180,{hw,hh}=rotHalf(cw,ch,rad)
      if(2*hw>w-2*M||2*hh>h-2*M)continue
      const cx=clamp(ax,M+hw,w-M-hw),cy=clamp(ay,M+hh,h-M-hh),rc:Rect={x0:cx-hw,y0:cy-hh,x1:cx+hw,y1:cy+hh}
      if(taken.some(t=>overlap(shrink(rc,protectCore),shrink(t,t.text?.02:.14))))continue   // text keeps a nearly full protected area: nothing may cover the lettering
      if(!relax&&centerShare(rc,w,h)>maxCenter)continue
      if(!relax&&strong(rc.x0/w,rc.y0/h,rc.x1/w,rc.y1/h)>.05)continue
      const text=id.startsWith('text/');taken.push({...rc,text});plan.push({id,cx,cy,width:cw,deg,text,rc});return {cx,cy,cw,ch,rc}
    }
    return null}
  const side=(c:number)=>c%2===0?1:-1
  const spot=(c:number,fw:number,fh:number)=>{const {hw,hh}=rotHalf(fw,fh,8*Math.PI/180);return {hw,hh,x:c%2===0?M+hw:w-M-hw,y:c<2?M+hh:h-M-hh}}
  const strongAt=(c:number,fw:number,fh:number)=>strong(c%2===0?0:1-(fw+M)/w,c<2?0:1-(fh+M)/h,c%2===0?(fw+M)/w:1,c<2?(fh+M)/h:1)
  /** footprint of a text sticker in a corner (rotation bound 8 degrees). 'strict' = quiet corner + off hard edges + off the middle; null when none qualifies. */
  const fitText=(id:string,wantW:number,order:number[],minK:number)=>{
    const r=ratio(id);if(!r)return null
    for(const k of [1,.86,.74,.62,.54].filter(k=>k>=minK))for(const c of order){
      const fw=wantW*k,fh=fw*r,{hw,hh,x,y}=spot(c,fw,fh)
      if(2*hw>w-2*M||2*hh>h-2*M)continue
      if(centerShare({x0:x-hw,y0:y-hh,x1:x+hw,y1:y+hh},w,h)>TEXT_CENTER)continue
      if(E.rect(c,(fw+M)/w,(fh+M)/h)<=quiet*(k===1?.8:1)&&strongAt(c,fw,fh)<=.04)return {c,k,fw,fh,x,y}}
    return null}
  /** the big word must exist: when no corner is quiet enough (busy picture, captions in every corner) take the spot where it disturbs least - the four corners and four side positions,
   *  at several sizes, scored by the share of the middle it covers, the hard edges (captions) it covers, and a small preference for size. */
  const fallbackTitle=(id:string,wantW:number)=>{
    const r=ratio(id);if(!r)return null
    let best:{c:number,fw:number,fh:number,x:number,y:number,score:number}|null=null
    for(const k of [.86,.74,.62,.54,.42,.32,.24]){
      const fw=wantW*k,fh=fw*r,{hw,hh}=rotHalf(fw,fh,8*Math.PI/180);if(2*hw>w-2*M||2*hh>h-2*M)continue
      const spots:{c:number,x:number,y:number}[]=[0,1,2,3].map(c=>({c,x:c%2===0?M+hw:w-M-hw,y:c<2?M+hh:h-M-hh}))
      for(const [c,fy] of [[0,.35],[2,.65],[1,.35],[3,.65]] as const)spots.push({c,x:c%2===0?M+hw:w-M-hw,y:clamp(h*fy,M+hh,h-M-hh)})
      for(const sp of spots){const rc:Rect={x0:sp.x-hw,y0:sp.y-hh,x1:sp.x+hw,y1:sp.y+hh}
        const score=centerShare(rc,w,h)*3+strong(rc.x0/w,rc.y0/h,rc.x1/w,rc.y1/h)*6+(1-k)*.15
        if(!best||score<best.score)best={c:sp.c,fw,fh,x:sp.x,y:sp.y,score}}}
    return best}
  const rot=(c:number,deg:number)=>deg*side(c)
  const wTitle=Math.min(w*.54,u*.78)
  const order=[1,0,3,2]                                              // top-right first (the accepted look), then top-left, then the bottom corners
  const T=fitText('text/'+key,wTitle,order,.54)??fitText('text/'+key,wTitle,[...order].sort((a,b)=>E.corner[a]-E.corner[b]),.54)??fallbackTitle('text/'+key,wTitle)
  let tx=0,ty=0,tc=1,tw=0,Tok=false
  if(T){
    tc=T.c;tw=T.fw
    tx=T.x+side(tc)*rand()*u*.02;ty=T.y+(tc<2?1:-1)*rand()*u*.03          // stagger: only ever moves INWARD, never toward the edge
    const p=place('text/'+key,tw,[[tx,ty]],rot(tc,-8),0,TEXT_CENTER,true);if(p){tx=p.cx;ty=p.cy;tw=p.cw;Tok=true}
  }
  const corner=(c:number,fx:number,fy:number):[number,number]=>[c%2===0?w*fx:w*(1-fx),c<2?h*fy:h*(1-fy)]
  const sameSide=tc^2,otherTop=tc^1,otherBottom=(tc^2)^1                // bottom of the same side / the other end of the big word's edge / the opposite diagonal
  // small word: bottom corner of the same side as the big word (far away vertically); clear hierarchy: 55-62 % of the big word, never below 20 % of the short side
  const mainW=Tok?tw:wTitle,sw=Math.min(Math.max(mainW*.55,u*.2),w*.3,u*.36)
  const S=sw<=mainW*.62?fitText('text/'+key2,sw,[sameSide,otherBottom],.86):null
  let sx0=0,sy0=0,sw0=0,sh0=0,sc=sameSide,Sok=false
  if(S){const p=place('text/'+key2,S.fw,[[S.x,S.y]],rot(S.c,7),0,TEXT_CENTER);if(p){Sok=true;sx0=p.cx;sy0=p.cy;sw0=p.cw;sh0=p.ch;sc=S.c}}
  // angel heart at the other end of the big word's edge (top-left)
  place('sticker/doodle-wing-heart',u*.2,[corner(otherTop,.16,.1),corner(otherTop,.2,.17)],6*side(otherTop))
  // pink heart on the other side of the small word, at the bottom (bottom-left)
  const Hc=sc^1;place('sticker/resin-heart',u*.15,[corner(Hc,.16,.12),corner(Hc,.22,.2)],12*side(Hc))
  // accents: one small star and a sparkle by the small word (or in its corner when the word is absent)
  if(Sok){const sx=side(sc),sy=sc<2?1:-1
    place('sticker/metal-star',u*.085,[[sx0+sx*sw0*.6,sy0+sy*sh0*.6],[sx0-sx*sw0*.6,sy0+sy*sh0*.6]],-10*sx)
    place('sticker/sparkles',u*.11,[[sx0+sx*sw0*.1,sy0-sy*sh0*1.0],[sx0+sx*sw0*.5,sy0-sy*sh0*.95]],0)}
  else{place('sticker/metal-star',u*.085,[corner(sc,.16,.12),corner(sc,.24,.2)],-10*side(sc));place('sticker/sparkles',u*.11,[corner(sc,.3,.1)],0)}
  return plan
}
