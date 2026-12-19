import {useState} from 'react'
import './color-studio.css'

type Device='phone'|'mp3'
const labels={shell:'Outer shell',panel:'Inner screen panel',plate:'Keypad plate',caps:'Number & function keys',dial:'Navigation dial',hub:'Center OK key',hinge:'Hinge',bezel:'Screen bezel',rim:'Dial metal ring'}
type Part=keyof typeof labels
export type Paint=Partial<Record<Part,string>>
const parts:Record<Device,Part[]>={phone:['shell','panel','plate','caps','dial','hub','hinge'],mp3:['shell','bezel','dial','rim','hub']}
const silver='#C2C7CF'
const classic=[
 ['Mirror Silver',silver,'#9AA2AB','#EBEEF2'],
 ['Hot Pink','#D62980','#E9B3CD',silver],
 ['Lavender','#AD83CD','#CFB5DD',silver],
 ['Lake Blue','#81C6D2','#B7DADE',silver],
 ['Peach','#ECA388','#F2CAB4',silver],
 ['Pearl White','#F1ECE8','#E5DFE5',silver]
] as const
const creative=[
 ['Mint Chocolate','#94D6D2','#49302D',silver],
 ['Electric Bubblegum','#69C8E3','#E94E9E',silver],
 ['Moonlight Mermaid',silver,'#80D5C9','#AA8FDB']
] as const
function scheme(device:Device,main:string,secondary:string,accent:string):Paint{
 if(device==='mp3'&&main===silver&&accent==='#AA8FDB')return {shell:main,bezel:secondary,dial:secondary,rim:silver,hub:accent}
 return device==='phone'?{shell:main,panel:secondary,plate:secondary,caps:secondary,dial:main,hub:accent,hinge:main}:{shell:main,bezel:secondary,dial:secondary,rim:accent,hub:main}
}
// New-install default: both devices ship in the existing Mirror Silver preset.
export function defaultPaint(device:Device){const [,body,panel,accent]=classic[0];return scheme(device,body,panel,accent)}
export function legacyPaint(device:Device,hue:number,ring:number){
 const tones:Record<number,string>={0:'#D62980','-60':'#AD83CD','-135':'#81C6D2',45:'#ECA388'}
 return {...scheme(device,tones[hue]??tones[0],device==='phone'?'#D9A4BF':'#454047',silver),dial:device==='mp3'?(ring?tones[ring]:silver):silver,hub:silver}
}
export function ink(hex:string){
 const rgb=channels(hex)
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.53?'#231F26':'#FFF8FB'
}
function channels(hex:string){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)}
// Map the luminance of each original part to shell pigment, retaining deep relief and neutral specular highlights.
export function MaterialFilters({paint}:{paint:Paint}){
 return <svg width="0" height="0" style={{position:'absolute',pointerEvents:'none'}} aria-hidden="true"><defs>{Object.entries(paint).map(([part,color])=>{
 const levels=channels(color).map(c=>[.015,c*.48,c*.88,c, c+(1-c)*.48,.997].join(' '))
 return <filter key={part} id={'paint-'+part} colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" tableValues={levels[0]}/><feFuncG type="table" tableValues={levels[1]}/><feFuncB type="table" tableValues={levels[2]}/></feComponentTransfer></filter>
 })}</defs></svg>
}
export function ColorStudio({device,paint,apply}:{device:Device,paint:Paint,apply:(p:Paint,preset?:boolean)=>void}){
 const [free,F]=useState(false),[part,P]=useState<Part>('shell')
 const active=paint[part]??silver
 return <fieldset className="colorStudio"><legend>{device==='phone'?'Flip phone':'MP3'} colors</legend><div className="paintModes">{['Presets','Custom'].map((s,i)=><button key={s} aria-pressed={free===!!i} onClick={()=>F(!!i)}>{s}</button>)}</div>
 {free?<><label>Part<select value={part} onChange={e=>P(e.target.value as Part)}>{parts[device].map(k=><option key={k} value={k}>{device==='mp3'&&k==='dial'?'Dial area':labels[k]}</option>)}</select></label><label className="partPicker">Part color <input type="color" value={active} onChange={e=>apply({...paint,[part]:e.target.value})}/><code>{active.toUpperCase()}</code></label></>:<><p className="schemeHint">Applies a full color set to the shell, panel and keys.</p>
 {([['Classic',classic],['Two-tone',creative]] as const).map(([heading,options])=><fieldset className="schemeGroup" key={heading}><legend>{heading}</legend><div className="schemeList">{options.map(([name,a,b,c])=>{
  const next=scheme(device,a,b,c)
  return <button key={name} aria-pressed={Object.entries(next).every(([key,value])=>paint[key as Part]===value)} onClick={()=>apply(next,true)}><span aria-hidden="true" style={{background:'linear-gradient(110deg,'+a+' 50%,'+b+' 50% 80%,'+c+' 80%)'}}/>{name}</button>
 })}</div></fieldset>)}</>}</fieldset>
}
