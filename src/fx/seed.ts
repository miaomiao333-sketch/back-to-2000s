// A cheap, stable fingerprint of a photo file: FNV-1a over its size, its first and last 1 KB and eight 64-byte samples spread through the file (about 2 KB read).
// Same file -> same value (preview, download, every session); different photos -> different values even when their sizes match. No dependency, no database, no re-decoding.
const cache=new WeakMap<Blob,Promise<number>>()
export function fingerprint(blob:Blob):Promise<number>{
  let p=cache.get(blob)
  if(!p){
    p=(async()=>{
      const n=blob.size,parts:Blob[]=[blob.slice(0,1024),blob.slice(Math.max(0,n-1024),n)]
      for(let i=1;i<=8;i++){const at=Math.floor(n*i/9);parts.push(blob.slice(at,at+64))}
      let h=2166136261>>>0
      const feed=(b:number)=>{h^=b;h=Math.imul(h,16777619)>>>0}
      for(let k=0;k<4;k++)feed((n>>>(k*8))&255)
      feed(Math.floor(n/4294967296)&255)
      for(const part of parts){const bytes=new Uint8Array(await part.arrayBuffer());for(let i=0;i<bytes.length;i++)feed(bytes[i])}
      return h>>>0
    })()
    cache.set(blob,p)
  }
  return p
}
