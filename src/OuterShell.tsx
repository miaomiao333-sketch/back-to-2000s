import {material} from './material'
import {useState} from 'react'

const faces=['(＾▽＾)','(•‿•)','(≧▽≦)','(◕‿◕)','(｡•ᴗ•｡)','(・∀・)','(◡‿◡)','(￣▽￣)']
function pickFace(){
  let previous=''
  try{previous=localStorage.getItem('mt.cover.face')??''}catch{}
  const options=faces.filter(face=>face!==previous)
  const face=options[Math.floor(Math.random()*options.length)]
  try{localStorage.setItem('mt.cover.face',face)}catch{}
  return face
}
export function OuterShell({ratio=2.2}:{ratio?:number}={}){
  const h=229*ratio, extra=h-406
  const [face]=useState(pickFace)
  return <svg viewBox={`5 5 229 ${h}`} width="100%" height="100%" aria-hidden="true">
    <defs>
      <linearGradient id="rim"><stop stopColor="#762b4e"/><stop offset=".018" stopColor="#ffe4f3"/><stop offset=".045" stopColor="#a64b75"/><stop offset=".14" stopColor="#fdb8d6"/><stop offset=".87" stopColor="#b57791"/><stop offset=".96" stopColor="#ffe4f1"/><stop offset="1" stopColor="#852652"/></linearGradient>
      <linearGradient id="enamel" x1="0" y1="0" x2=".92" y2=".82"><stop stopColor="#ffe3ec"/><stop offset=".12" stopColor="#f77ab0"/><stop offset=".33" stopColor="#ed4b93"/><stop offset=".61" stopColor="#d6357e"/><stop offset=".89" stopColor="#c22170"/><stop offset="1" stopColor="#f16da2"/></linearGradient>
      <linearGradient id="spindle" x2="0" y2="1"><stop stopColor="#803550"/><stop offset=".14" stopColor="#edabc5"/><stop offset=".34" stopColor="#fff2f7"/><stop offset=".57" stopColor="#df9bb9"/><stop offset=".9" stopColor="#9c5476"/><stop offset="1" stopColor="#67324d"/></linearGradient>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".88" numOctaves="2" stitchTiles="stitch"/></filter>
      <clipPath id="panel"><rect x="16" y="24" width="207" height={365+extra} rx="22"/></clipPath>
    </defs>
    <g className="shellPigment"><rect x="3" y="123" width="6" height="40" rx="2" fill="url(#spindle)"/><rect x="231" y="154" width="5" height="23" rx="2" fill="url(#rim)"/>
    <rect x="7" y="9" width="226" height={401+extra} rx="28" fill="url(#rim)" stroke="#80234f"/>
    <rect x="9" y="7" width="222" height={397+extra} rx="26" fill="#8b2455"/>
    <rect x="10" y="5" width="219" height={392+extra} rx="25" fill="url(#enamel)" stroke="#fbb4ce"/>
    <rect x="16" y="24" width="207" height={365+extra} rx="22" fill="url(#enamel)" stroke="#b63d74" strokeWidth="1.2"/>
    <rect x="16" y="24" width="207" height={365+extra} clipPath="url(#panel)" opacity=".12" filter="url(#grain)"/>
    <g clipPath="url(#panel)"><svg className="stockSurface" x="10" y="6" width="219" height={390+extra} viewBox="42 62 482 450" preserveAspectRatio="xMidYMid slice"  opacity=".68"><image href={material("shell.webp")} width="567" height="582"/></svg></g><g clipPath="url(#panel)"><svg className="paintSurface" x="10" y="6" width="219" height={390+extra} viewBox="42 62 482 450" preserveAspectRatio="xMidYMid slice"  opacity=".68"><image href={material("paint-shell.webp")} width="567" height="582"/></svg></g></g><g clipPath="url(#panel)"><svg className="mirrorSurface" x="10" y="6" width="219" height={390+extra} viewBox="42 62 482 450" preserveAspectRatio="xMidYMid slice"  opacity="1"><image href={material("mirror-shell.webp")} width="567" height="582"/></svg></g><g className="shellPigment"><path d={`M18 ${350+extra}V56Q18 27 40 26h150`} fill="none" stroke="#ffe1ec" opacity=".69"/>
    </g><g className="hingePigment"><rect x="36" y="6" width="168" height="16" rx="6" fill="url(#spindle)" stroke="#a8557d"/>
    <path d="M57 7v14m126-14v14" stroke="#ae698a"/><path d="M59 8v12m126-12v12" stroke="#ffdaea"/>
    </g><g transform={`translate(0 ${extra*.48})`}>
    <rect x="75" y="179" width="90" height="57" rx="6" fill="url(#rim)" stroke="#a94978"/>
    <rect x="78" y="182" width="84" height="51" rx="4" fill="#401d3f" stroke="#743859"/>
    <path d="M81 200v-9q0-6 7-6h65" fill="none" stroke="#a67198" opacity=".55"/>
    <text className="coverFace" x="120" y="208" textAnchor="middle" dominantBaseline="central" fill="#ffe7fb" fontSize="18" fontFamily="system-ui,sans-serif" style={{filter:'drop-shadow(0 0 2px #ff9dea) drop-shadow(0 0 4px #ff64ce)'}}>{face}</text>
    </g><path transform={`translate(0 ${extra})`} d="M106 398q14 3 28 0" fill="none" stroke="#6e334b" strokeWidth="2"/>
  </svg>
}






