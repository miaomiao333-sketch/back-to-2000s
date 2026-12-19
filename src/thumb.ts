// Down-scaled copies for the MP3 carousel. A browser decodes an <img> at full size (a 24 MP photo = ~96 MB), and the
// carousel shows up to 8 at once, so big photos get a <=1200px JPEG instead. Originals are never modified or replaced.
const cache=new WeakMap<Blob,Promise<Blob>>()
let queue:Promise<unknown>=Promise.resolve()   // one decode at a time keeps peak memory at a single full-size bitmap
export function thumbBlob(blob:Blob,maxEdge=1200):Promise<Blob>{
  if(blob.size<250_000)return Promise.resolve(blob)
  let hit=cache.get(blob)
  if(!hit){
    hit=new Promise<Blob>((ok)=>{queue=queue.then(async()=>{
      try{
        const full=await createImageBitmap(blob),k=Math.min(1,maxEdge/Math.max(full.width,full.height))
        if(k>=1){full.close();ok(blob);return}
        const w=Math.round(full.width*k),h=Math.round(full.height*k),c=document.createElement('canvas');c.width=w;c.height=h
        c.getContext('2d')!.drawImage(full,0,0,w,h);full.close()
        ok(await new Promise<Blob>(done=>c.toBlob(b=>done(b??blob),'image/jpeg',.9)));c.width=c.height=0
      }catch{ok(blob)}
    })})
    cache.set(blob,hit)
  }
  return hit
}
/** Decodes once through the same one-at-a-time queue just to prove the file is a real, readable picture. Returns its size, or null. */
export function probeImage(blob:Blob):Promise<{width:number,height:number}|null>{
  return new Promise(ok=>{queue=queue.then(async()=>{try{const b=await createImageBitmap(blob),r={width:b.width,height:b.height};b.close();ok(r)}catch{ok(null)}})})
}
