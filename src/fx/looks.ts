// Small, always-loaded FX constants. The heavy image code lives in ./engine (loaded on demand).
export const looks=['Original','Flip Phone','Pixelate','Kira Kira','Purikura'] as const
export type LookKind='original'|'flip'|'pixel'|'kira'|'puri'
export const lookKinds:LookKind[]=['original','flip','pixel','kira','puri']
export const PIXEL_DEFAULT=.5          // prototype value, awaiting art review
export const PREVIEW_EDGE=960          // long edge used for on-screen / MP3 / snapshot previews
export const DOWNLOAD_EDGE=4096        // long edge cap for saved files
