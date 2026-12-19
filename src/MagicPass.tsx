// Flip Phone <-> MP3 transition: a short "magical-girl transformation" flash (Heisei x Y2K). Pure CSS animation on transform/opacity,
// inline SVG, no libraries, no blur filters, no images. It only exists while the transition runs (main.tsx mounts it for ~460 ms).
// dir="in" = Flip Phone -> MP3 (light sweeps left-to-right and gathers); dir="out" = MP3 -> Flip Phone (mirrored, and the glow collapses inward).
type Star={x:number,y:number,s:number,d:number,c:string}
// Stars follow the diagonal of the rainbow ribbons (lower-left to upper-right); different sizes, delays and pastel tints. Fixed positions: not random scatter.
const stars:Star[]=[
 {x:10,y:76,s:16,d:30,c:'#ffb3d1'},{x:22,y:66,s:30,d:60,c:'#fff2b0'},{x:31,y:73,s:12,d:110,c:'#bfe6ff'},{x:40,y:58,s:44,d:90,c:'#ffffff'},
 {x:49,y:50,s:20,d:150,c:'#b8f2d8'},{x:57,y:60,s:14,d:170,c:'#ffd0b8'},{x:64,y:40,s:34,d:140,c:'#d9c8ff'},{x:73,y:47,s:12,d:200,c:'#ffb3d1'},
 {x:80,y:30,s:26,d:180,c:'#ffffff'},{x:88,y:36,s:14,d:230,c:'#fff2b0'},{x:93,y:20,s:18,d:210,c:'#bfe6ff'},{x:54,y:30,s:10,d:120,c:'#b8f2d8'},
]
const path='M12 0C12.7 7 17 11.3 24 12C17 12.7 12.7 17 12 24C11.3 17 7 12.7 0 12C7 11.3 11.3 7 12 0Z'

export function MagicPass({dir}:{dir:'in'|'out'}){
  return <div className="magicPass" data-dir={dir} aria-hidden="true">
    <svg width="0" height="0" className="magicDefs"><defs>
      <radialGradient id="mp-halo"><stop offset="0" stopColor="currentColor" stopOpacity=".8"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></radialGradient>
    </defs></svg>
    <i className="mpVeil"/>
    <i className="mpRibbon r1"/><i className="mpRibbon r2"/><i className="mpRibbon r3"/>
    <i className="mpCore"/>
    {stars.map((s,i)=><svg key={i} className="mpStar" viewBox="0 0 24 24" style={{left:s.x+'%',top:s.y+'%',width:Math.round(s.s*1.55)+'px',height:Math.round(s.s*1.55)+'px',color:s.c,animationDelay:s.d+'ms'} as React.CSSProperties}>
      <circle cx="12" cy="12" r="12" fill="url(#mp-halo)"/><path d={path} fill="#fffafd"/>
    </svg>)}
  </div>
}
