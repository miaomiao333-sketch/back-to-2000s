import logo from './brand/aki-logo.webp'
export const akiLogoUrl=logo
export const OPEN_CREDITS='open-credits'
/** The page's fixed creator signature: the Aki logo alone (the "powered by" wording was removed on request), bottom-left. It is also the one entry to the Credits window (a real button: keyboard, focus and touch work; it is not a link to any site).
 *  Still not part of any device and not editable; it stays the first child of <main> so devices paint over it (see .akiSignature in release.css). */
export function Signature(){
 return <button type="button" className="akiSignature" title="Credits" aria-label="Credits (powered by Aki)" onClick={e=>{e.stopPropagation();window.dispatchEvent(new Event(OPEN_CREDITS))}}><img src={logo} alt="" draggable={false}/></button>
}
