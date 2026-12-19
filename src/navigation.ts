// The navigation rules of the device, as pure functions. main.tsx calls exactly these (nothing is re-implemented there), and tests/navigation.test.mjs tests them.
// Folder screen: three folders per page plus a "+ New Folder" cell, laid out two per row. `cells` below = folders on this page + 1 (the add cell).
export const FOLDERS_PER_PAGE=3

/** Number of folder pages. */
export const pageCount=(folders:number)=>Math.ceil(folders/FOLDERS_PER_PAGE)

/** The page after turning by `delta`, never outside 0..pages-1. */
export const clampPage=(page:number,delta:number,pages:number)=>Math.max(0,Math.min(pages-1,page+delta))

/** Number of cells on a page (its folders plus the add cell). */
export const cellsOnPage=(folders:number,page:number)=>Math.min(FOLDERS_PER_PAGE,folders-page*FOLDERS_PER_PAGE)+1

/** D-pad on the folder grid: moves by (dx,dy) in the two-per-row layout; stays put at an edge, off the last cell, or when left/right would change row. */
export function moveFocus(focus:number,cells:number,dx:number,dy:number){
  const n=focus+dx+2*dy
  return n>=0&&n<cells&&!(dx&&Math.floor(n/2)!==Math.floor(focus/2))?n:focus
}

/** Index (into all folders) of the folder the focus is on; the add cell counts as the last real folder on that page. */
export const folderIndex=(page:number,focus:number,cells:number)=>page*FOLDERS_PER_PAGE+Math.min(focus,cells-2)

/** MENU list: moves and stops at both ends. */
export const menuMove=(index:number,delta:number,length:number)=>Math.max(0,Math.min(length-1,index+delta))

/** Position of the remembered picture in a folder; falls back to the first when it is missing (deleted, or never set). */
export const imageIndex=(ids:string[],saved:string|undefined)=>Math.max(0,ids.findIndex(id=>id===saved))

/** MP3 left/right: the id to show after stepping `delta` pictures from `current`. It wraps around at both ends; one picture or none = nothing to do (returns undefined). */
export function stepImage(ids:string[],current:string|undefined,delta:number){
  if(ids.length<2)return undefined
  const i=imageIndex(ids,current),n=ids.length
  return ids[((i+delta)%n+n)%n]
}
