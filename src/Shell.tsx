import {material} from './material'
import art from './approved.webp'
// All coordinates are in the original concept painting's 1254px canvas.
const bezelStones=[
 ['heart.webp',861,108,87],['bow.webp',341,96,98],['round.webp',221,369,45],
 ['drop.webp',228,457,39],['round.webp',240,557,23],['star.png',784,932,62]
] as const
export function Frame({ratio=2.2}:{ratio?:number}){
 const extra=1015*(ratio/1.56-1)
 return <svg className="frame" preserveAspectRatio="none" viewBox={`192 25 862 ${1015+extra}`} aria-hidden="true"><defs>
 <clipPath id="shell"><rect x="195" y="30" width="855" height={1007+extra} rx="126" ry="96"/></clipPath>
 <linearGradient id="lacquer" x2=".9" y2="1"><stop stopColor="#ff9ed2"/><stop offset=".13" stopColor="#d71479"/><stop offset=".45" stopColor="#f62f98"/><stop offset=".8" stopColor="#ca096d"/><stop offset="1" stopColor="#fa68b4"/></linearGradient>
 <linearGradient id="lip" x2=".45" y2="1"><stop stopColor="#fff0fa"/><stop offset=".2" stopColor="#ae0056"/><stop offset=".55" stopColor="#ffb2de"/><stop offset=".95" stopColor="#9e0451"/></linearGradient>
 <clipPath id="details"><rect x="525" y="138" width="212" height="45" rx="20"/><path d="M603 930h50v68h-50z"/><rect x="193" y="1040" width="857" height="162"/></clipPath>
 </defs><g clipPath="url(#shell)">
 <g className="panelPigment"><rect x="198" y="32" width="851" height={1022+extra} rx="147" fill="url(#lacquer)" stroke="#b00a62" strokeWidth="12"/>
 <svg className="stockSurface" x="195" y="30" width="852" height={1007+extra} viewBox="42 62 482 450" preserveAspectRatio="xMidYMid slice" ><image href={material("shell.webp")} width="567" height="582"/></svg><svg className="paintSurface" x="195" y="30" width="852" height={1007+extra} viewBox="42 62 482 450" preserveAspectRatio="xMidYMid slice" ><image href={material("paint-shell.webp")} width="567" height="582"/></svg></g><svg className="mirrorSurface" x="195" y="30" width="852" height={1007+extra} viewBox="42 62 482 450" preserveAspectRatio="xMidYMid slice" ><image href={material("mirror-shell.webp")} width="567" height="582"/></svg><g className="panelPigment"><rect x="208" y="42" width="829" height={1003+extra} rx="138" fill="none" stroke="url(#lip)" strokeWidth="13"/>
 <rect x="227" y="65" width="791" height={966+extra} rx="116" fill="none" stroke="#ff96c8" strokeWidth="5"/>
 </g><g><rect className="lcdSocket" x="259" y={25+(1015+extra)*.157} width="728" height={(1015+extra)*.765} rx="56" fill="#281e29" stroke="url(#lip)" strokeWidth="13"/>
 </g><rect x="530" y="140" width="204" height="41" rx="21" fill="#4c3345" stroke="#ff97c9" strokeWidth="4"/>
 {Array.from({length:16},(_,i)=><circle key={i} cx={549+i*11} cy="160" r="6" fill="#211923"/>)}
 <g className="bezelJewels">{bezelStones.map(([file,x,y,size])=><image key={y} href={material(file)} x={x} y={y+extra*(y/1015)} width={size} height={size} style={{filter:'drop-shadow(1px 3px 2px #52253699)'}}/>)}</g>
 </g></svg>
}
export function Sample({fill=false}:{fill?:boolean}){return <svg preserveAspectRatio={fill?"xMidYMid slice":"xMidYMid meet"} viewBox="320 290 608 578" aria-label="Low battery: an orange cat lying on a keyboard" role="img"><image href={art} width="1254" height="1254"/></svg>}




export function Hinge(){
  return <div className="hingeBar" aria-hidden="true"><i/><i/></div>
}



