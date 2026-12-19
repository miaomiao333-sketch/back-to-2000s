import {useEffect,useRef,useState} from 'react'
import {useDownload} from './useDownload'
import {WindowTitle} from './WindowTitle'
import {akiLogoUrl} from './Signature'
import {absolutizeCssUrls,fetchableUrls,isSelfContained,resolveAgainst} from './snapshotUrl'

const formats=[[1080,1920],[1080,1350],[1080,1080],[1920,1080]]
const labels=['9:16','4:5','1:1','16:9']
function dataUrl(blob:Blob){
 return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)})
}
async function localUrl(url:string){
 if(url.startsWith('data:'))return url
 const locationUrl=new URL(url,location.href)
 if(locationUrl.protocol!=='blob:' && locationUrl.origin!==location.origin)throw Error('Cannot read external artwork')
 const result=await fetch(locationUrl);if(!result.ok)throw Error('Cannot read artwork')
 return dataUrl(await result.blob())
}
async function compose(width:number,height:number){
 const source=document.querySelector<HTMLElement>('main .handset,main .studioPlayer')!
 const device=source.cloneNode(true) as HTMLElement
 const closed=source.classList.contains('closed')
 const size=source.getBoundingClientRect()
 const w=size.width,h=closed?w*Number(getComputedStyle(source).getPropertyValue('--half')):size.height
 const charm=!!device.querySelector('.tether')
 // Pink Webcore is a browser window: the device must sit inside its page area (below the title/menu/toolbar/address rows, above the status bar, between the window edge and the scrollbar), never over them.
 // U = export pixels per source pixel of that artwork; the area insets below are in export pixels (all zero for every other wallpaper).
 const pink=!!document.querySelector('.world.pink-webcore')
 const U=Math.min(width/1200,height/1400),area=pink?{t:266*U,b:62*U,l:12*U,r:52*U}:{t:0,b:0,l:0,r:0}
 const availW=width-area.l-area.r,availH=height-area.t-area.b
 const scale=Math.min(availW/(w*(charm?1.55:1.15)),availH/(h*1.12))
 const vw=width/scale,vh=height/scale
 const wrapper=document.createElement('div'),stage=document.createElement('main')
 wrapper.style.cssText='position:relative;overflow:hidden;width:100%;height:100%;isolation:isolate;background:white'
 const world=document.querySelector<HTMLElement>('.world')!.cloneNode(true) as HTMLElement
 world.style.cssText+=';position:absolute;inset:0;z-index:0;'
 if(pink)world.querySelector<HTMLElement>('.pw')?.style.setProperty('--u',(U/scale)+'px')
 const bg=world.style.getPropertyValue(width<height?'--tall':'--wide').trim()
 const bgUrl=/url\(["']?([^"')]+)["']?\)/.exec(bg)?.[1]
 if(bgUrl){world.style.setProperty('background-image','url("'+await localUrl(bgUrl)+'")','important');world.style.setProperty('background-size','cover','important');world.style.setProperty('background-repeat','no-repeat','important');world.style.setProperty('background-position','center','important')}
 else world.style.setProperty('background-image','none','important')
 stage.style.cssText='position:absolute;inset:0;min-height:0;padding:0;display:block;'
 device.style.cssText+=';position:absolute!important;transform:none!important;margin:0!important;width:'+w+'px!important;max-width:none!important;left:'+((area.l+(availW-w*scale)/2)/scale+(charm?w*.12:0))+'px!important;top:'+((area.t+(availH-h*scale)/2)/scale)+'px!important'
 device.querySelector('.clickHint')?.remove()
 device.querySelectorAll('.orbitSlot:not(.active)').forEach(n=>n.remove())
 device.querySelector('.orbit')?.setAttribute('data-state','view')
 const selected=device.querySelector<HTMLElement>('.orbitSlot.active');if(selected)selected.style.transform='none'
 const originals=source.querySelectorAll('canvas')
 device.querySelectorAll('canvas').forEach((c,i)=>{const img=new Image();img.className=c.className;img.src=originals[i].toDataURL();c.replaceWith(img)})
 for(const img of Array.from(device.querySelectorAll('img')))if(img.src)img.src=await localUrl(img.src)
 // SVG <image> elements (body textures, bezel jewels, sample art) are rendered inside an SVG that is used as an image, where external files are blocked:
 // inline them as data: URLs too (the portable build already has data: URLs there, so it is unchanged).
 for(const im of Array.from(device.querySelectorAll('image'))){const href=im.getAttribute('href')??im.getAttributeNS('http://www.w3.org/1999/xlink','href');if(href&&!isSelfContained(href))im.setAttribute('href',await localUrl(resolveAgainst(href,document.baseURI)))}
 // Each stylesheet's relative url()s are made absolute against that stylesheet's own URL first (see snapshotUrl.ts); inline <style> uses the document URL.
 const rules=Array.from(document.styleSheets,sheet=>{const base=sheet.href??document.baseURI;return Array.from(sheet.cssRules,rule=>absolutizeCssUrls(rule.cssText,base)).join('\n')}).join('\n')
 const style=document.createElement('style')
 // Production embeds artwork. Resolve same-origin asset URLs as well for the Vite dev entry.
 const urls=fetchableUrls(rules)
 let inline=rules
 for(const url of urls)inline=inline.split(url).join(await localUrl(url))
 style.textContent=inline+'\n*{animation:none!important;transition:none!important}.snapshot-root .photoWell .emptyPlayer button{display:none}'
 // small creator signature, bottom-left of the memorial photo (the page itself shows the same logo; the "powered by" wording was removed on request)
 const sig=document.createElement('div');sig.className='snapshot-signature'
 sig.style.cssText='position:absolute;left:'+((area.l/scale)+vw*.03)+'px;bottom:'+((area.b/scale)+vh*.022)+'px;z-index:9;display:flex;align-items:center;gap:'+(vw*.012)+'px;color:#fff;font:500 '+(vw*.021)+'px/1 system-ui,"Segoe UI",sans-serif;letter-spacing:.02em;text-shadow:0 0 '+(vw*.001)+'px rgba(74,40,96,.95),0 0 '+(vw*.003)+'px rgba(74,40,96,.55)'
 const sigLogo=document.createElement('img');sigLogo.src=await localUrl(akiLogoUrl);sigLogo.style.cssText='display:block;width:'+(vw*.086)+'px;height:auto'
 sig.append(sigLogo)
 wrapper.className='snapshot-root';wrapper.append(style,world,stage,sig)
 // Filter definitions living outside the device are copied along; the idle warm-up copy of the handset (data-warm-up, see warmUp.ts) is NOT one of them.
 document.querySelectorAll('svg:has(filter)').forEach(svg=>{if(!source.contains(svg)&&!svg.closest('dialog')&&!svg.closest('[data-warm-up]'))stage.append(svg.cloneNode(true))})
 stage.append(device)
 const xml='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+vw+' '+vh+'"><foreignObject width="100%" height="100%">'+new XMLSerializer().serializeToString(wrapper)+'</foreignObject></svg>'
 const img=new Image();img.src=await dataUrl(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));await img.decode()
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
 canvas.getContext('2d')!.drawImage(img,0,0)
 return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'))
}
export function Snapshot({close}:{close:()=>void}){
 const {file,download}=useDownload()
 const dialog=useRef<HTMLDialogElement>(null)
 const [format,F]=useState(0),[busy,B]=useState(false),[error,E]=useState('')
 useEffect(()=>{dialog.current?.showModal()},[])
 async function save(){B(true);E('');try{const [w,h]=formats[format];const blob=await compose(w,h);download(blob,'snapshot-'+w+'x'+h+'.png')}catch{E('Could not create the snapshot. Please try again in your system browser.')}finally{B(false)}}
 return <dialog ref={dialog} className="snapshotDialog sheet utility" onCancel={e=>{e.preventDefault();if(!busy)close()}}><WindowTitle title="Snapshot" kind="photo" close={close} disabled={busy}/><label>Photo ratio <select value={format} onChange={e=>F(Number(e.target.value))}>{formats.map(([w,h],i)=><option key={i} value={i}>{labels[i]} {w} × {h}</option>)}</select></label><button disabled={busy} onClick={save}>{busy?'Creating…':'Save Snapshot'}</button>{file&&<a href={file.url} target="_blank" rel="noopener">Open snapshot to save it</a>}{error&&<p role="alert">{error}</p>}</dialog>
}
