// A bundled picture (gem, device art, backdrop) that fails to load — a dropped connection on a slow or busy first visit — is tried once more, and if it still fails it is hidden,
// so the browser's broken-image icon never shows on the device. Pictures that come from the visitor (blob: / data: addresses) are handled by their own code and left alone.
// No service worker, no preloading of everything: it only reacts to a failed request.
const RETRY_MS=600
export function installImageRetry(){
  document.addEventListener('error',event=>{
    const img=event.target
    if(!(img instanceof HTMLImageElement))return
    const src=img.getAttribute('src')??''
    if(!src||/^(blob|data):/.test(src))return
    if(img.dataset.retried!=='1'){
      img.dataset.retried='1'
      setTimeout(()=>{if(img.isConnected&&img.getAttribute('src')===src){img.removeAttribute('src');img.setAttribute('src',src)}},RETRY_MS)
    }else img.style.visibility='hidden'
  },true)
  document.addEventListener('load',event=>{const img=event.target;if(img instanceof HTMLImageElement&&img.style.visibility==='hidden')img.style.visibility=''},true)
}
