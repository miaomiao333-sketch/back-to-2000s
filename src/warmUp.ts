// PERF-01: the first lid-open paints the keypad/inside/cover layers at a new size, which cost ~0.9 s (median, cold) in the
// first frames. Rendering a throw-away, invisible, inert copy of the handset in its "opening" state once while idle
// pre-loads image decodes/GPU uploads/glyphs so the real tap is ~2x faster. Nothing is stored; the copy is removed.
export function warmUpHandset(){
  const run=()=>{
    const real=document.querySelector<HTMLElement>('main .handset.closed');if(!real)return
    const c=real.cloneNode(true) as HTMLElement
    c.classList.remove('closed');c.classList.add('opening')
    c.setAttribute('inert','');c.setAttribute('aria-hidden','true');c.setAttribute('data-warm-up','')   // data-warm-up: other code (the snapshot) must ignore this throw-away copy
    c.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'))
    c.style.cssText='position:fixed;left:0;top:0;opacity:.02;pointer-events:none;z-index:-1'
    document.body.appendChild(c)
    setTimeout(()=>c.remove(),1500)
  }
  const idle=(window as any).requestIdleCallback as undefined|((f:()=>void,o?:{timeout:number})=>void)
  const go=()=>setTimeout(()=>idle?idle(run,{timeout:3000}):run(),1200)
  document.readyState==='complete'?go():window.addEventListener('load',go,{once:true})
}
