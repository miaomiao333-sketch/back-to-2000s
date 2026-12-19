// Keep the implicit defaults used by installations predating the release marker.
function readGeneration(){
 try{
  const key='mt.defaults.v1'
  const saved=localStorage.getItem(key)
  if(saved==='legacy'||saved==='release')return saved
  const generation=['mt.lastImages','mt.background.v1','mt.style.phone','mt.style.mp3'].some(k=>localStorage.getItem(k)!==null)?'legacy':'release'
  localStorage.setItem(key,generation)
  return generation
 }catch{return 'release'}
}
export const priorVisit=readGeneration()
