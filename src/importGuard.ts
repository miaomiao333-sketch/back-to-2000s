// Pure rules for importing pictures into the personal library (no DOM, so they can be unit-tested in Node).
// Only limits that were approved are enforced: 12 MB per picture and 20 pictures per folder. Nothing here ever changes a picture.
export const MAX_PER_FOLDER=20
export const MAX_FILE_BYTES=12*1024*1024

export function capacity(count:number){
  return {count,limit:MAX_PER_FOLDER,remaining:Math.max(0,MAX_PER_FOLDER-count),full:count>=MAX_PER_FOLDER}
}

/** The actual file format, from the first bytes (the file name and the browser-reported type can both be wrong or forged). SVG/text and anything unknown are refused. */
export type Sniffed={mime:string}|{refused:'svg'|'unknown'}
export function sniffImage(head:Uint8Array):Sniffed{
  const at=(i:number,s:string)=>[...s].every((c,k)=>head[i+k]===c.charCodeAt(0))
  if(head[0]===0x89&&at(1,'PNG'))return {mime:'image/png'}
  if(head[0]===0xff&&head[1]===0xd8&&head[2]===0xff)return {mime:'image/jpeg'}
  if(at(0,'GIF87a')||at(0,'GIF89a'))return {mime:'image/gif'}
  if(at(0,'RIFF')&&at(8,'WEBP'))return {mime:'image/webp'}
  if(at(0,'BM'))return {mime:'image/bmp'}
  if(at(4,'ftyp')&&(at(8,'avif')||at(8,'avis')))return {mime:'image/avif'}
  const text=new TextDecoder().decode(head).replace(/^\uFEFF/,'').trimStart().toLowerCase()
  if(text.startsWith('<svg')||text.startsWith('<?xml')||text.startsWith('<!doctype svg'))return {refused:'svg'}
  return {refused:'unknown'}
}

/** Cheap checks that need no file reading. Returns a short reason, or null when the file may be tried. */
export function precheck(f:{size:number,type:string}):string|null{
  if(f.type==='image/svg+xml')return 'SVG is not supported'
  if(f.size>MAX_FILE_BYTES)return 'Over 12 MB'
  if(f.size===0)return 'File is empty'
  return null
}

export class LibraryFull extends Error{}
export const folderFullText=(name?:string)=>(name?'“'+name+'”':'This folder')+' is full ('+MAX_PER_FOLDER+' photos). Delete or move some photos first.'

/** Short, plain messages for storage failures (no technical codes). Existing albums are untouched when any of these happen. */
export function explainStorageError(err:unknown):string{
  const name=(err as {name?:string})?.name??''
  if(err instanceof LibraryFull)return err.message
  if(name==='QuotaExceededError'||/quota/i.test(String((err as Error)?.message)))return 'Browser storage is full, so the photo was not added. Free up some space and try again.'
  if(name==='SecurityError'||name==='InvalidStateError'||name==='NotAllowedError'||name==='UnknownError'||name==='TypeError'||name==='ReferenceError')return 'This browser cannot store photos right now (private mode or restricted storage?).'
  return 'Could not save. The photo was not added and your library is unchanged.'
}

/** Builds the one-line result of an import: how many were saved, how many were not and why. */
export function summary(saved:number,failed:string[]):string{
  if(!failed.length)return 'Added '+saved+(saved===1?' photo.':' photos.')
  return saved+' added, '+failed.length+' failed: '+failed.slice(0,3).join(', ')+(failed.length>3?'…':'')
}
