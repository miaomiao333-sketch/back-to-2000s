import {useEffect,useState} from 'react'

// Keep a user-activated fallback available when a browser blocks automatic downloads.
export function useDownload(){
 const [file,setFile]=useState<{url:string,name:string}|null>(null)
 useEffect(()=>()=>{if(file)URL.revokeObjectURL(file.url)},[file])
 function download(blob:Blob,name:string){
  const url=URL.createObjectURL(blob)
  setFile({url,name})
  const anchor=document.createElement('a');anchor.href=url;anchor.download=name
  document.body.append(anchor);anchor.click();anchor.remove()
 }
 return {file,download}
}
