// URL resolution for the snapshot composer. Pure functions, no DOM access, so they can be unit-tested in Node.
//
// Why this exists: the snapshot copies the page's CSS into an SVG and inlines every asset as a data: URL. A relative url() inside a stylesheet is
// relative to THAT STYLESHEET, not to the page. In the hosted build the CSS lives in <base>/assets/ and says url(./paint-shell-xxx.webp), while the page is
// <base>/index.html — resolving it against the page gave <base>/paint-shell-xxx.webp (404) and the whole snapshot failed. In the portable build every
// asset is already a data: URL, and in the dev server urls are absolute paths, so neither of those ever showed the problem.

/** Values that must never be rewritten or fetched: already self-contained (data:, blob:), or a same-document fragment (url(#gradient)). */
export const isSelfContained=(u:string)=>/^(data:|blob:|about:|#)/i.test(u.trim())

/** Resolve one url() value against the URL of the stylesheet that contains it. Returns the input unchanged when it cannot or must not be resolved. */
export function resolveAgainst(raw:string,base:string):string{
  const u=raw.trim();if(!u||isSelfContained(u))return raw
  try{return new URL(u,base).href}catch{return raw}
}

/** Rewrite every url(...) in a piece of CSS text to an absolute URL, using `base` (the stylesheet's own URL, or the document URL for inline <style>). */
export function absolutizeCssUrls(css:string,base:string):string{
  return css.replace(/url\(\s*(["']?)([^)"']*?)\1\s*\)/gi,(whole,quote:string,value:string)=>{
    const abs=resolveAgainst(value,base);return abs===value?whole:'url('+(quote||'"')+abs+(quote||'"')+')'
  })
}

/** All distinct fetchable url() values in (already absolutized) CSS text. */
export function fetchableUrls(css:string):string[]{
  return [...new Set(Array.from(css.matchAll(/url\(\s*["']?([^)"']+?)["']?\s*\)/gi),m=>m[1].trim()).filter(u=>u&&!isSelfContained(u)))]
}
