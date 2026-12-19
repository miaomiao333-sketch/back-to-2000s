// Kira Kira star layout (pure, no DOM): EXACTLY three stars on a fixed, balanced composition. Two designed layouts (hero star upper-right or lower-right); the photo only
// picks which one (brighter, calmer spots win) and never moves a star. Nothing in the upper-left, nothing in the middle of the picture where faces are.
// x, y are fractions of width / height; size: 1 = the hero star.
export type Star={x:number,y:number,size:number}
export const KEEP={x0:.3,y0:.2,x1:.7,y1:.78}        // face keep-out zone (documented, enforced by tests)
export const LAYOUTS:{id:string,stars:Star[]}[]=[
  {id:'upper-hero',stars:[{x:.78,y:.15,size:1},{x:.15,y:.76,size:.64},{x:.87,y:.83,size:.42}]},    // triangle: top-right big, bottom-left medium, bottom-right small
  {id:'lower-hero',stars:[{x:.8,y:.82,size:1},{x:.85,y:.2,size:.62},{x:.14,y:.72,size:.42}]},      // triangle: bottom-right big, top-right medium, left-low small
]
const clamp=(v:number,a=0,b=1)=>v<a?a:v>b?b:v

/** L: luminance 0..255 of an analysis copy (aw x ah). A star reads best on a bright, quiet patch, so each layout is scored on its three spots. */
export function chooseStars(L:ArrayLike<number>,aw:number,ah:number):Star[]{
  let best=LAYOUTS[0],bestScore=-1
  for(const lay of LAYOUTS){
    let score=0
    for(const s of lay.stars){
      const ix=Math.min(aw-1,Math.round(s.x*aw)),iy=Math.min(ah-1,Math.round(s.y*ah)),r=Math.max(2,Math.round(Math.min(aw,ah)*.07))
      let sum=0,sq=0,c=0
      for(let y=Math.max(0,iy-r);y<=Math.min(ah-1,iy+r);y++)for(let x=Math.max(0,ix-r);x<=Math.min(aw-1,ix+r);x++){const v=L[y*aw+x];sum+=v;sq+=v*v;c++}
      const m=sum/c,sd=Math.sqrt(Math.max(0,sq/c-m*m))
      score+=s.size*(.65+.2*(m/255)+.15*(1-clamp(sd/70)))
    }
    if(score>bestScore+1e-9){best=lay;bestScore=score}
  }
  return best.stars.map(s=>({...s}))
}
