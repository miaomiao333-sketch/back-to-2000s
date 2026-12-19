import {WindowTitle} from './WindowTitle'
import {useEffect,useRef,useState} from 'react'
export function ToolDialog({title,initial,message,action,onSubmit,onClose}:{title:string,initial?:string,message?:string,action:string,onSubmit:(name:string)=>Promise<void>,onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),lock=useRef(false)
 const [name,set]=useState(initial??''),[error,report]=useState(''),[busy,pending]=useState(false)
 useEffect(()=>{const el=ref.current!;el.showModal();el.querySelector('input')?.select();return ()=>el.close()},[])
 return <dialog ref={ref} className="toolDialog" aria-label={title} onCancel={e=>{e.preventDefault();if(!lock.current)onClose()}} onKeyDown={e=>e.stopPropagation()}>
 <WindowTitle title={title} kind="folder" close={onClose} disabled={busy}/><form onSubmit={async e=>{e.preventDefault();if(lock.current||(!message&&!name.trim()))return;lock.current=true;pending(true);try{await onSubmit(name.trim());onClose()}catch(err){report(err instanceof Error?err.message:'Could not save. Please try again.')}finally{lock.current=false;pending(false)}}}>
 {message?<p>{message}</p>:<label>Folder name<input autoFocus value={name} onChange={e=>set(e.target.value)}/></label>}
 {error&&<p role="alert">{error}</p>}<footer><button type="button" disabled={busy} onClick={onClose}>Cancel</button><button disabled={busy||(!message&&!name.trim())}>{action}</button></footer></form></dialog>
}
