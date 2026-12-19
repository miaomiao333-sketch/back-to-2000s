import {PhotoPreview} from './PhotoPreview'
import {warmUpHandset} from './warmUp'
import {useFxPreview} from './useFxPreview'
import {PIXEL_DEFAULT} from './fx/looks'
import {Snapshot} from './Snapshot'
import {SnapshotLabel} from './SnapshotLabel'
import {Signature} from './Signature'
import {Credits} from './Credits'
import {UserGuide} from './UserGuide'
import {installImageRetry} from './imageRetry'
import {ToolDialog} from './ToolDialog'
import {LcdName} from './LcdName'
import {Scene,useThemes} from './themes/Themes'
import {PixelFolder,PixelTitle} from './PixelScreen'
import {Keypad} from './Keypad'
import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Frame,Hinge,Sample} from './Shell'

import {Photo,Library,useLibrary} from './Library'
import {pageCount,clampPage,moveFocus,folderIndex,menuMove,imageIndex,stepImage,FOLDERS_PER_PAGE} from './navigation'
import {Dress} from './Dress'
import './workshop.css'
import './style.css'
import {Player} from './Player'
import {OuterShell} from './OuterShell'
import './production-skin.css'
import './studio-player.css'
import './deco-box.css'
import './pink-windows.css'
import './release.css'
import './magic-pass.css'
import {MagicPass} from './MagicPass'
import {sfx} from './sfx'
import './crop-adjust.css'
import {CROP_KEY,parseCrops,serializeCrops,withCrop,cropCss,pruneCrops,type Crop} from './photoCrop'
const colors=['#e4cbd4','#dfc5cf','#e9d5dc','#d9bfc9','#e6cdd7','#e1c8d2','#dbc2cc','#e7d1d9','#e2ccd5']
// Review links exercise the same chassis geometry as the production opening animation.
const reviewRatio=Number(new URLSearchParams(location.search).get('ratio'))
const baseRatio=[2,2.2,2.4].includes(reviewRatio)?reviewRatio:2
const widthFactor=1.14
const ratio=baseRatio/widthFactor
function App(){
 const [mode,setMode]=useState<'closed'|'opening'|'open'|'player'>('closed'),[page,P]=useState(0),[focus,F]=useState(0),[zoom,Z]=useState(false)
 const [snapshot,takeSnapshot]=useState(false)
 const themeEditor=useThemes()
 const [sceneDevice,setSceneDevice]=useState<'phone'|'mp3'>('phone')
 const [destination,travel]=useState<'open'|'player'|null>(null)
 React.useEffect(()=>{
   if(!destination)return
   sfx.transition()   // slot for the chosen Kira Kira sound; does nothing until the file exists, never delays the animation
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
   const swap=window.setTimeout(()=>setMode(destination),reduced?0:200)
   const finish=window.setTimeout(()=>{setSceneDevice(destination==='player'?'mp3':'phone');travel(null)},reduced?40:440)
   return ()=>{clearTimeout(swap);clearTimeout(finish)}
 },[destination])
 const [menu,setMenu]=useState(false),[menuIndex,M]=useState(0),[settings,S]=useState(false)
 const [naming,setNaming]=useState(false)
 const {albums,save,create,problem,ready}=useLibrary()
 const [panel,setPanel]=useState<'library'|'import'|'dress'|null>(null)
 const folders=albums.map(a=>a.name)
 const pages=pageCount(albums.length)
 const activePage=Math.min(page,pages-1)
 const visible=[...folders.slice(activePage*FOLDERS_PER_PAGE,activePage*FOLDERS_PER_PAGE+FOLDERS_PER_PAGE),'+ New Folder']
 const activeFocus=Math.min(focus,visible.length-1)
 const album=albums[folderIndex(activePage,activeFocus,visible.length)],current=album.name
 const commands=['Library','Import Photos','Customize']   // “Settings” was removed: it opened the same Customize box (sound / vibration switches live in its Wallpapers tab)
 function command(i:number){setMenu(false);S(false);setPanel(i===0?'library':i===1?'import':'dress')}
 async function enter(i=activeFocus){
   if(menu){command(menuIndex);return}
   if(i!==visible.length-1){travel('player');return}
   setNaming(true)
 }
 React.useEffect(()=>{if(page!==activePage)P(activePage);if(focus!==activeFocus)F(activeFocus)},[page,focus,activePage,activeFocus])
 const [positions,setPositions]=useState<Record<string,string>>(()=>{try{return JSON.parse(localStorage.getItem('mt.lastImages')??'{}')??{}}catch{return {}}})
 // Per-picture framing on the MP3 screen (a CSS object-position per picture id). Missing = centred, i.e. the behaviour before this existed.
 const [crops,setCrops]=useState<Record<string,Crop>>(()=>{try{return parseCrops(localStorage.getItem(CROP_KEY))}catch{return {}}})
 React.useEffect(()=>{try{const s=serializeCrops(crops);if(s==='{}'&&localStorage.getItem(CROP_KEY)===null)return;localStorage.setItem(CROP_KEY,s)}catch{}},[crops])   // nothing is written until a picture is actually moved
 // Forget framing of pictures that were deleted (photo or whole folder). Only after the real library has loaded: before that `albums` is just the empty starter set and everything would look deleted.
 React.useEffect(()=>{if(ready)setCrops(old=>pruneCrops(old,albums.flatMap(a=>a.items.map(i=>i.id))))},[ready,albums])
 React.useEffect(()=>{warmUpHandset()},[])
 React.useEffect(()=>{try{localStorage.setItem('mt.lastImages',JSON.stringify(positions))}catch{}},[positions])
 const index=imageIndex(album.items.map(p=>p.id),positions[album.id])
  const [filter,applyFilter]=useState({id:'',value:0,level:PIXEL_DEFAULT})
 const photoId=album.items[index]?.id
 const look=filter.id===photoId?filter.value:0,level=filter.id===photoId?filter.level:PIXEL_DEFAULT
 const fx=useFxPreview(album.items[index]?.blob,look,level)
 const pictures=React.useMemo(()=>album.items.map((item,i)=>{const at=cropCss(crops[item.id]);return item.id==='cat'?<Sample key="cat"/>:i===index&&fx.url?<img key={item.id} src={fx.url} alt={item.name} style={{objectPosition:at}}/>:<Photo key={item.id} item={item} maxEdge={1200} position={at}/>}),[album.items,index,fx.url,crops])
 function showAlbum(id:string){
   const target=albums.findIndex(a=>a.id===id)
   if(target>=0){P(Math.floor(target/FOLDERS_PER_PAGE));F(target%FOLDERS_PER_PAGE)}
 }
 function step(delta:number){
   if(pictures.length<2)return
   setPositions(old=>{const id=stepImage(album.items.map(p=>p.id),old[album.id],delta);return id?{...old,[album.id]:id}:old})
 }
 function shift(dx:number,dy:number){if(menu){M(i=>menuMove(i,dy||dx,commands.length));return}
  if(moveFocus(activeFocus,visible.length,dx,dy)!==activeFocus)sfx.folder()
  F(i=>moveFocus(i,visible.length,dx,dy))}
 function flip(d:number){const np=clampPage(page,d,pages);if(np!==page)sfx.folder();P(np);F(0)}
 function key(e:React.KeyboardEvent){if(naming||panel||destination||mode!=='open'||e.altKey||e.ctrlKey)return
 const dirs:Record<string,[number,number]>={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}
 if(dirs[e.key]){e.preventDefault();e.currentTarget.querySelector<HTMLButtonElement>('.navring .arc'+['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key))?.click()}}
 return <><main className={panel??undefined} onKeyDown={key} onClickCapture={e=>{if(panel==='dress' && (e.target as Element).closest('.handset,.pocket') && !(e.target as Element).closest('.sticker')){e.stopPropagation();e.preventDefault()}}}>
 <Signature/><Credits/><UserGuide/>{problem&&<p role="alert">{problem}</p>}<div inert={zoom||!!destination||panel==='library'||panel==='import'}>{mode!=='player'?<section style={{'--half':ratio,'--base-half':baseRatio,'--width-factor':widthFactor} as React.CSSProperties} className={'phone handset '+mode}><div className="lid rotor" onAnimationEnd={e=>{if(mode==='opening' && e.target===e.currentTarget)setMode('open')}}>
 <button className="coverSide" disabled={mode!=='closed'} aria-label="Tap to open the phone" onClick={()=>setMode('opening')}><OuterShell ratio={ratio}/></button>
 <div className="insideSide" inert={mode!=='open'}><Frame ratio={ratio}/><div className="lcd"><div className="status"><PixelFolder color="var(--paper)" label=""/><small>{page+1} / {pages}</small></div>{menu?<div className="functionMenu">{commands.map((label,i)=><button key={label} aria-pressed={i===menuIndex} onClick={()=>command(i)}>{label}</button>)}</div>:<div className="grid">{visible.map((name,i)=><button key={i} aria-pressed={focus===i} aria-label={'Select '+name} onClick={()=>{if(i!==focus)sfx.folder();F(i);if(i===visible.length-1)void enter(i)}}><span className={'icon '+(focus===i?'selected':'')}><PixelFolder color={colors[i]} label={i===visible.length-1?"＋":String(activePage*FOLDERS_PER_PAGE+i+1)}/></span><LcdName name={name} center/></button>)}</div>}</div></div></div><Hinge/><div className="keys metal" inert={mode!=='open'}><Keypad count={menu?commands.length:visible.length} prev={page>0} next={page+1<pages} select={menu?M:(i:number)=>{if(i!==activeFocus)sfx.folder();F(i)}} shift={shift} enter={()=>void enter()} page={flip} decorate={()=>{S(false);setPanel('dress')}} help={()=>{setMenu(!menu);M(0)}}/></div>{mode==='closed'&&<button className="clickHint" onClick={()=>setMode('opening')} aria-label="click"><PixelTitle word="click"/></button>}</section>:<Player filter="none" onImport={()=>setPanel('import')} onDress={()=>setPanel('dress')} folder={current} pictures={pictures} index={index} onStep={step} onBack={()=>travel('open')} onZoom={()=>Z(true)}/>}
 </div>{<Dress lidOpen={mode!=='closed'} toggleLid={()=>setMode(m=>m==='closed'?'opening':'closed')} settings={settings} themes={themeEditor} key={mode==='player'?'mp3':'phone'} device={mode==='player'?'mp3':'phone'} editing={panel==='dress'} close={()=>setPanel(null)}/ >}{(panel==='library'||panel==='import')&&<Library onImported={(folderId,imageId)=>{
 showAlbum(folderId)
 setPositions(old=>({...old,[folderId]:imageId}))
 }} create={create} importing={panel==='import'} albums={albums} save={save} start={album.id} onClose={id=>{if(id)showAlbum(id);setPanel(null)}}/>}{destination&&<MagicPass dir={destination==='player'?'in':'out'}/>}{zoom&&<PhotoPreview original={album.items[index]?.blob} name={album.items[index]?.name} look={look} setLook={value=>applyFilter({id:photoId,value,level})} level={level} setLevel={v=>applyFilter({id:photoId,value:look,level:v})} fx={fx} crop={crops[photoId??'']} setCrop={album.items[index]?.blob&&album.items[index]?.id!=='cat'?(c=>setCrops(old=>withCrop(old,album.items[index].id,c))):undefined} close={()=>Z(false)}>{album.items[index]?.id==='cat'?<Sample/>:fx.url?<img src={fx.url} alt={album.items[index]?.name}/>:<Photo item={album.items[index]}/>}</PhotoPreview>}{naming&&<ToolDialog title="New Folder" action="Create" onClose={()=>setNaming(false)} onSubmit={async name=>{const {index}=await create(name);P(Math.floor(index/FOLDERS_PER_PAGE));F(index%FOLDERS_PER_PAGE)}}/>}{!zoom&&!panel&&!naming&&!destination&&mode!=='opening'&&<button className="snapshotTrigger" aria-label="Snapshot" onClick={()=>takeSnapshot(true)}><SnapshotLabel/></button>}{snapshot&&<Snapshot close={()=>takeSnapshot(false)}/>}</main><Scene id={(panel==='dress'?themeEditor.draft:themeEditor.saved)[sceneDevice]}/></>
}
installImageRetry()
createRoot(document.getElementById('root')!).render(<App/>)

















