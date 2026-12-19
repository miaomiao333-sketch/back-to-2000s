import {useEffect,useState} from 'react'
// Pixel-art label for the Snapshot button: a small camera + the word "Snapshot", drawn cell by cell as crisp SVG rects, the same method as the "meme click" title in PixelScreen.tsx.
// (The project has no pixel font file, only hand-drawn bit-grid letters, so the missing letters were drawn here in that style: 4 cells wide, 5-row x-height, 1-row descender.) No emoji, no icon font, no external service.
const GLYPHS:Record<string,string[]>={
 S:['0111','1000','1000','0110','0001','1110','0000'],
 n:['0000','1110','1001','1001','1001','1001','0000'],
 a:['0000','0110','0001','0111','1001','0111','0000'],
 p:['0000','1110','1001','1001','1110','1000','1000'],
 s:['0000','0111','1000','0110','0001','1110','0000'],
 h:['1000','1000','1110','1001','1001','1001','0000'],
 o:['0000','0110','1001','1001','1001','0110','0000'],
 t:['010','111','010','010','010','011','000']}
const WORD='Snapshot'
// camera, 11 x 8 cells. O outline (same plum as the label), B pink body, L light lens ring, D lens core, W flash highlight.
const CAMERA=['...OOOO....','OOOOOOOOOOO','OBBBBBBBBWO','OBBOOOOOBBO','OBOLLDLLOBO','OBOLDDDLOBO','OBBOOOOOBBO','OOOOOOOOOOO']
const COLOUR:Record<string,string>={O:'#733c62',B:'#f4a9cd',L:'#ffe3f1',D:'#8f63b5',W:'#ffffff'}
const wordWidth=[...WORD].reduce((w,c)=>w+GLYPHS[c][0].length+1,-1)
// Cell size in CSS px, the same on every device (the Snapshot is a quiet helper, about 75-85 x 20-24 CSS px in total): about 1.4-1.5, snapped to WHOLE device pixels on dense screens (e.g. 4 device px per cell at 3x) so every pixel of the lettering has the same size.
const cell=()=>{const dpr=window.devicePixelRatio||1;return dpr>=1.5?Math.max(1,Math.round(1.4*dpr))/dpr:1.5}
function useCell(){
 const [u,setU]=useState(cell)
 useEffect(()=>{const on=()=>setU(cell());window.addEventListener('resize',on);return()=>window.removeEventListener('resize',on)},[])
 return u
}
export function SnapshotLabel(){
 const u=useCell()
 const cam=CAMERA.flatMap((row,y)=>[...row].map((c,x)=>c==='.'?null:<rect key={x+'-'+y} x={x} y={y} width="1" height="1" fill={COLOUR[c]}/>))
 let x=0
 const word=[...WORD].flatMap((c,i)=>{const rows=GLYPHS[c],start=x;x+=rows[0].length+1;return rows.flatMap((row,y)=>[...row].map((bit,col)=>bit==='1'?<rect key={i+'-'+y+'-'+col} x={start+col} y={y} width="1" height="1"/>:null))})
 return <>
  <svg className="snapIcon" width={11*u} height={8*u} viewBox="0 0 11 8" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{cam}</svg>
  <svg className="snapWord" width={wordWidth*u} height={7*u} viewBox={`0 0 ${wordWidth} 7`} fill="currentColor" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{word}</svg>
 </>
}
