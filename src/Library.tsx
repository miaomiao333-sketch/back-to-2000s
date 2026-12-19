import {WindowTitle,PixelArt} from './WindowTitle'
import {Sample} from './Shell'
import {ToolDialog} from './ToolDialog'
import {useEffect,useRef,useState} from 'react'
import {thumbBlob,probeImage} from './thumb'
import {MAX_PER_FOLDER,capacity,sniffImage,precheck,LibraryFull,folderFullText,explainStorageError,summary} from './importGuard'

export type Item={id:string,name:string,blob?:Blob}
type Album={id:string,name:string,items:Item[]}
type Data=Album[]
const seed:Data=['Untitled 01','Untitled 02','Untitled 03'].map((name,i)=>({id:'folder'+i,name,items:[]}))
export function Photo({item,maxEdge,position}:{item:Item,maxEdge?:number,position?:string}){
 const [url,set]=useState('')
 useEffect(()=>{
  if(!item.blob)return
  let dead=false,u=''
  void (maxEdge?thumbBlob(item.blob,maxEdge):Promise.resolve(item.blob)).then(b=>{if(dead)return;u=URL.createObjectURL(b);set(u)})
  return ()=>{dead=true;if(u)URL.revokeObjectURL(u)}
 },[item.blob,maxEdge])
 const src=item.blob?url:undefined   // (early prototypes stored bundled sample photos by asset id; those samples no longer ship, so such an item asks to be re-linked)
 const [broken,markBroken]=useState('')
 return src&&src!==broken?<img src={src} alt={item.name} style={position?{objectPosition:position}:undefined} onError={()=>markBroken(src)}/>:item.blob&&!src?null:<small>Open Library to relink the original</small>
}
let connection:Promise<IDBDatabase>|undefined
// A failed open (restricted storage, private browsing) is not cached, so the next try can succeed.
function database(){return connection??=new Promise<IDBDatabase>((resolve,reject)=>{const fail=(e:unknown)=>{connection=undefined;reject(e)};try{const r=indexedDB.open('mt-personal-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('library');r.onsuccess=()=>resolve(r.result);r.onerror=()=>fail(r.error);r.onblocked=()=>fail(new Error('blocked'))}catch(e){fail(e)}})}
export function useLibrary(){
 const [albums,set]=useState(seed),[problem,error]=useState(''),[ready,setReady]=useState(false)   // ready = the saved library has really been read (until then `albums` is only the empty starter set)
 useEffect(()=>{database().then(db=>{const r=db.transaction('library').objectStore('library').get('albums');r.onsuccess=()=>{if(r.result)set(r.result);setReady(true)};r.onerror=()=>error('Could not read the local library')}).catch(()=>error('Could not open the local library'))},[])
 async function save(edit:(a:Data)=>Data){
  const db=await database()
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction('library','readwrite'),store=tx.objectStore('library'),r=store.get('albums');let next:Data
   r.onsuccess=()=>{try{next=edit(r.result??seed);store.put(next,'albums')}catch(err){tx.abort();reject(err)}};tx.oncomplete=()=>{set(next);resolve()};tx.onabort=()=>reject(tx.error)})
 }
 async function create(name:string){
  const id=crypto.randomUUID();let index=0
  await save(a=>{if(!name.trim()||a.some(v=>v.name===name.trim()))throw new Error('Enter a folder name that is not already used');index=a.length;return [...a,{id,name:name.trim(),items:[]}]})
  return {id,index}
 }
 return {albums,save,create,problem,ready}
}
export function Library({albums,save,create,start,onClose,onImported,importing=false}:{onImported:(folderId:string,imageId:string)=>void,create:ReturnType<typeof useLibrary>["create"],importing?:boolean,albums:Data,save:(fn:(a:Data)=>Data)=>Promise<void>,start:string,onClose:(folderId?:string)=>void}){
 const [id,choose]=useState(start),[note,msg]=useState(''),[busy,B]=useState(false)
 const album=albums.find(a=>a.id===id)??albums[0]
 const working=useRef(false)   // synchronous guard: a double click / second picker result can never start a second import while one is running
 async function run(task:()=>Promise<void>){if(working.current)return;working.current=true;B(true);msg('');try{await task()}catch(e){msg(explainStorageError(e))}finally{working.current=false;B(false)}}
 const cap=capacity(album.items.length)
 async function importFiles(files:File[]){
  if(cap.full){msg(folderFullText());return}
  if(files.length>cap.remaining){msg('You chose '+files.length+' photos, but this folder has room for only '+cap.remaining+' more ('+cap.count+' / '+cap.limit+'). Please choose again.');return}
  await run(async()=>{
   const items:Item[]=[],failed:string[]=[]
   for(const f of files){
    const why=precheck(f);if(why){failed.push(f.name+' ('+why+')');continue}
    try{
     const kind=sniffImage(new Uint8Array(await f.slice(0,32).arrayBuffer()))
     if('refused' in kind){failed.push(f.name+' ('+(kind.refused==='svg'?'SVG is not supported':'Not an image file')+')');continue}
     const blob=new Blob([await f.arrayBuffer()],{type:kind.mime})
     if(!await probeImage(blob)){failed.push(f.name+' (File is damaged or unreadable)');continue}
     items.push({id:crypto.randomUUID(),name:f.name,blob})
    }catch{failed.push(f.name+' (Could not be read)')}
   }
   if(!items.length){msg(summary(0,failed));return}
   try{
    await change(old=>{if(old.length+items.length>MAX_PER_FOLDER)throw new LibraryFull('This folder has room for only '+Math.max(0,MAX_PER_FOLDER-old.length)+' more photos. Please choose again.');return [...old,...items]})
   }catch(e){msg(explainStorageError(e)+' (0 added, '+(items.length+failed.length)+' failed)');return}
   onImported(album.id,items[0].id)
   const low=await (navigator.storage?.estimate?.().then(e=>e.quota!=null&&e.usage!=null&&e.quota-e.usage<100*1024*1024,()=>false)??false)   // an estimate only: a hint, never a limit
   msg(summary(items.length,failed)+(low?' Browser storage is running low.':''))
  })
 }
 function change(fn:(items:Item[])=>Item[]){return save(a=>{if(!a.some(v=>v.id===album.id))throw Error('That folder no longer exists');return a.map(v=>v.id===album.id?{...v,items:fn(v.items)}:v)})}
 const [task,ask]=useState<'add'|'rename'|'delete'|Item|null>(null)
 const file=useRef<HTMLInputElement>(null)
 const title=importing?'Import Photos':'Library'
 return <section className="sheet utility" role="dialog" aria-label={title}><WindowTitle title={title} kind={importing?"photo":"album"} close={()=>onClose()} disabled={busy}/><fieldset disabled={busy}><label>Current folder <select value={album.id} onChange={e=>choose(e.target.value)}>{albums.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {!importing&&<div><button onClick={()=>ask('add')}>New Folder</button><button onClick={()=>ask('rename')}>Rename</button><button disabled={albums.length<2} onClick={()=>ask('delete')}>Delete Folder</button></div>}
 <div className="importZone"><PixelArt kind="photo"/><div><b>Import Photos</b><small>Choose several at once, up to 12 MB each; up to {MAX_PER_FOLDER} per folder</small></div><button autoFocus={importing} disabled={cap.full} onClick={()=>file.current?.click()}>Choose Photos</button><input hidden ref={file} type="file" multiple accept="image/*" onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';if(files.length)void importFiles(files)}}/></div>
 <small>Photos are stored in this browser. If you clear site data, import them again from your own files.</small>{/Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent)&&<p>If you cannot choose or download photos here, open this page in your system browser.</p>}<p className="listCount">{cap.count} / {cap.limit} photos · {cap.full?'Full, no more can be added':cap.remaining+' more can be added'}</p>{!album.items.length&&<p className="emptyAlbum"><PixelArt kind="album"/>No images yet</p>}<div className="photoList">{album.items.map((item,i)=><div className="libraryRow" key={item.id}><div className="thumb">{item.id==='cat'?<Sample/>:<Photo item={item}/>}</div><span>{item.name}{!item.blob&&item.id!=='cat'&&<label>Relink original<input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(!f)return;run(async()=>{if(!f.type.startsWith('image/')||f.type==='image/svg+xml'||f.size>12*1024*1024)throw Error();const url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();await change(items=>items.map(v=>v.id===item.id?{...v,blob:f}:v))}finally{URL.revokeObjectURL(url)}})}}/></label>}</span>{[-1,1].map(d=><button key={d} aria-label={d<0?'Move earlier':'Move later'} disabled={!album.items[i+d]} onClick={()=>run(()=>change(items=>{const list=[...items],at=list.findIndex(p=>p.id===item.id);if(at>=0&&list[at+d])[list[at],list[at+d]]=[list[at+d],list[at]];return list}))}>{d<0?'↑':'↓'}</button>)}<select aria-label="Move photo" value="" onChange={e=>{const dest=e.target.value;run(()=>save(a=>{const source=a.find(v=>v.id===album.id)?.items.find(p=>p.id===item.id),target=a.find(v=>v.id===dest);if(!source||!target)return a;if(target.items.length>=MAX_PER_FOLDER)throw new LibraryFull(folderFullText(target.name));return a.map(v=>v.id===dest?{...v,items:[...v.items,source]}:v.id===album.id?{...v,items:v.items.filter(p=>p.id!==item.id)}:v)}))}}><option value="">Move…</option>{albums.filter(v=>v.id!==album.id).map(v=><option key={v.id} value={v.id} disabled={v.items.length>=MAX_PER_FOLDER}>{v.name}{v.items.length>=MAX_PER_FOLDER?' (full)':''}</option>)}</select><button aria-label="Delete photo" onClick={()=>ask(item)}>×</button></div>)}
 </div></fieldset><p role="status">{note}</p><button disabled={busy} onClick={()=>onClose(album.id)}>Done</button>{task&&<ToolDialog title={task==='add'?'New Folder':task==='rename'?'Rename':task==='delete'?'Delete Folder':'Delete Photo'} initial={task==='rename'?album.name:''} message={task==='delete'?'Delete “'+album.name+'” and all its photos?':typeof task==='object'?'Delete “'+task.name+'”?':undefined} action={task==='add'?'Create':task==='rename'?'Save':'Delete'} onClose={()=>ask(null)} onSubmit={async name=>{
 if(task==='add'){choose((await create(name)).id);return}
 if(task==='rename'){await save(a=>{if(a.some(v=>v.id!==album.id&&v.name===name))throw new Error('A folder with that name already exists');return a.map(v=>v.id===album.id?{...v,name}:v)});return}
 if(task==='delete'){await save(a=>a.length>1?a.filter(v=>v.id!==album.id):a);return}
 await change(items=>items.filter(v=>v.id!==task.id))
 }}/>}</section>
}

