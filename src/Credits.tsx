import {useEffect,useRef,useState} from 'react'
import {WindowTitle} from './WindowTitle'
import {OPEN_CREDITS} from './Signature'
import {currentKind,onInstallChange,promptInstall,type InstallKind} from './install'

// Release information + required third-party notices. Shipped inside the page (hosted and portable), so the attribution travels with every copy of the site.
// Opened from the small "Credits" link at the top-right; no login, no consent, no network request (links open only when the visitor clicks them).
const MIT=`MIT License

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`
const link=(href:string,text:string)=><a href={href} target="_blank" rel="noopener noreferrer">{text}</a>
export const RELEASE='Version 1.0 · Release Candidate'

function InstallSection(){
 const [kind,setKind]=useState<InstallKind>(currentKind)
 useEffect(()=>onInstallChange(()=>setKind(currentKind())),[])
 if(kind==='unavailable'||kind==='installed')return null           // portable file, or already running as an installed app: no invitation
 return <><h3>Install App</h3>
  {kind==='prompt'&&<p>Your browser can install it now. <button type="button" className="installBtn" onClick={()=>{void promptInstall()}}>Install App</button></p>}
  <h4>iPhone / iPad</h4>
  <p>Open Back to 2000s in Safari or Chrome. Tap the Share button, then choose “Add to Home Screen.” The menu looks different between browsers and iOS versions; if you do not see it, try Safari.</p>
  <p>If available, enable “Open as Web App.”</p>
  <h4>Android</h4>
  <p>Open Back to 2000s in Chrome. Tap the browser menu (⋮), then choose “Install app,” “Install and create shortcut” or “Add to Home screen,” depending on your browser.</p>
  <h4>Opening from social media?</h4>
  <p>If the installation option is unavailable, open this website directly in Safari or Chrome instead of using an in-app browser.</p>
  <p className="installNote">Install first, then start your collection.</p>
  <p className="installNote">Pictures and customization settings are stored locally. Collections may not carry over between browsers and installed web apps. Keep your original image files.</p>
  <p className="installNote">No account is required. Installing the app does not enable offline functionality.</p>
 </>
}
function CreditsDialog({close}:{close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{dialog.current?.showModal()},[])
 return <dialog ref={dialog} className="creditsDialog sheet utility" aria-label="Credits" onCancel={e=>{e.preventDefault();close()}}>
  <WindowTitle title="Credits" kind="bow" close={close}/>
  <div className="creditsBody">
   <p className="creditsName"><b>Back to 2000s</b><br/>Created by Aki<br/><small>{RELEASE}</small></p>
   <h3>Sound</h3>
   <p>Transition sound: “Onoma-Sparkle13-5(Fast)” by {link('https://otologic.jp','OtoLogic')}, licensed under {link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}. Terms: {link('https://otologic.jp/free/license','otologic.jp/free/license')}. The sound file is used as downloaded (not edited); only its first moment is played, with a short fade-out.</p>
   <p className="creditsCredit">OtoLogic (https://otologic.jp) CC BY 4.0</p>
   <h3>Software</h3>
   <p>Built with React and React DOM (MIT License, © Meta Platforms, Inc. and affiliates).</p>
   <details><summary>MIT License text</summary><pre>{MIT}</pre></details>
   <InstallSection/>
   <h3>Your pictures</h3>
   <p>Pictures you import stay in this browser’s local database. They are processed on your device and never uploaded. Clearing the site’s data (or using another browser) removes or hides them, so keep your original files.</p>
   <h3>Artwork</h3>
   <p>The artwork (devices, gems, charms, backgrounds, Purikura text and stickers, and the Aki logo) was generated with ChatGPT (AI) and in part processed by code. Art direction, design decisions and final approval by Aki. This site’s use of the artwork does not grant anyone the right to reuse it.</p>
  </div>
  <div className="creditsActions"><button type="button" onClick={close}>OK</button></div>
 </dialog>
}
export function Credits(){
 const [open,setOpen]=useState(false)
 useEffect(()=>{const show=()=>setOpen(true);window.addEventListener(OPEN_CREDITS,show);return()=>window.removeEventListener(OPEN_CREDITS,show)},[])   // opened from the Aki logo signature
 return open?<CreditsDialog close={()=>setOpen(false)}/>:null
}
