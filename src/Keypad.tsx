import './keypad.css'
import {sfx,pitchOf} from './sfx'
import {OPEN_GUIDE} from './UserGuide'

type Props={
  count:number,prev:boolean,next:boolean,
  select:(index:number)=>void,shift:(x:number,y:number)=>void,enter:()=>void,
  page:(delta:number)=>void,decorate:()=>void,help:()=>void
}
const arrows=[['Up',0,-1,'▲'],['Right',1,0,'▶'],['Down',0,1,'▼'],['Left',-1,0,'◀']] as const
const legends=['','ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ']
export function Keypad(p:Props){
  return <div className="keybed" onClickCapture={event=>{
    const key=(event.target as Element).closest('button')
    if(!key)return
    sfx.key(pitchOf(key))   // the same electronic beep for every key; a folder-select in this same press replaces it
    key.getAnimations().forEach(animation=>animation.cancel())
    key.animate([{translate:'0 1.5px',filter:'brightness(.85)'},{translate:'0 0',filter:'brightness(1)'}],{duration:120})
  }}>
    <div className="navdeck">
      <div className="sidepair"><button aria-label="Previous page" onClick={()=>p.prev && p.page(-1)}>◂◂</button><button aria-label="Open Customize" onClick={p.decorate}>♡</button></div>
      <div className="navring">{arrows.map(([name,x,y,icon],i)=><button key={name} className={'arc arc'+i} aria-label={name} onClick={()=>p.shift(x,y)}>{icon}</button>)}<button className="centerKey" onClick={p.enter}>OK</button></div>
      <div className="sidepair"><button aria-label="Next page" onClick={()=>p.next && p.page(1)}>▸▸</button><button aria-label="Menu" onClick={p.help}>MENU</button></div>
    </div>
    <div className="dialkeys">{legends.map((label,i)=><button key={i} aria-label={'Select slot '+(i+1)} onClick={()=>i<p.count && p.select(i)}>{i+1}<small>{label}</small></button>)}{['＊','0'].map(n=><button type="button" key={n}>{n}</button>)}<button type="button" aria-label="User Guide" onClick={()=>window.dispatchEvent(new Event(OPEN_GUIDE))}>?</button></div>
  </div>
}
