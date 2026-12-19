import {ColorStudio,MaterialFilters,defaultPaint,legacyPaint,ink,type Paint} from './ColorStudio'
import {WindowTitle} from './WindowTitle'
import {material} from './material'
import {ThemePicker,type ThemeEditor} from './themes/Themes'
import {useRef,useState,useLayoutEffect,Fragment} from 'react'
import {createPortal} from 'react-dom'
type Device='phone'|'mp3'
// Picker offers six shapes. 花朵/星星 were retired from the picker and defaults, but stay renderable so saved decorations keep working.
// Picker (3x2): 圓鑽 橢圓鑽 愛心 / 蝴蝶結 水滴 馬眼鑽 — all faceted gems with the same material. Retired types (小圓鑽 方鑽 果凍圓點 珍珠) only remain as input names for old saved
// data and are mapped by retiredTo(); 花朵/星星 are older retired shapes that stay renderable.
const designs=['水鑽','橢圓鑽','愛心','蝴蝶結','水滴','馬眼鑽'] as const
type Shape=typeof designs[number]|'小圓鑽'|'方鑽'|'果凍圓點'|'珍珠'|'花朵'|'星星'
type Sticker={side?:'cover'|'inside',id:string,type:Shape,color?:number,size?:number,x:number,y:number,rot?:number}
type Style={defaults?:number,baseline?:Paint|null,paint?:Paint,charmType?:string,mount?:'A'|'B',bezel?:boolean,hue:number,ring:number,charm:boolean,stickers:Sticker[]}
const plain:Style={hue:0,ring:0,charm:false,stickers:[]}
// Default Decoden gems: only existing gem shapes and the 8 existing gem colours (0 淺粉紅 1 桃紅 2 淺紫 3 深紫 4 湖水藍 5 寶石藍 6 銀白 7 香檳金).
// Each is an independent, editable Sticker. ids start with "factory-" so the whole default set can be removed or restored together.
type G=[Shape,number,number,number,number,number?]   // type, colour, x%, y%, size%, optional slight rotation in degrees
function gems(prefix:string,side:'cover'|'inside',list:G[]):Sticker[]{return list.map(([type,color,x,y,size,rot],i)=>({id:'factory-'+prefix+i,type,color,x,y,size,side,...(rot?{rot}:{})}))}
// Defaults were replaced on 2026-11-28 with the owner's own saved arrangement (phone cover/inside, MP3). Older note: hand-placed compositions: a hero gem, small clusters, uneven density, deliberate empty space. Not symmetric.
// Bedazzled Y2K: many big mixed-colour gems with medium/small ones filling gaps (hand-tuned hero gems + seeded fill).
const playerGems=gems('mp3','inside',[
 ['愛心',1,84.8,91.2,21.5],
 ['馬眼鑽',0,88.4,55.9,12,-1],
 ['蝴蝶結',1,76,2.6,7.5],
 ['馬眼鑽',0,10.2,83.3,16.3,-14],
 ['愛心',3,11.8,60.2,13],
 ['橢圓鑽',4,91.5,69.6,9.9,-23],
 ['橢圓鑽',4,37.3,94.3,9.7,-68],
 ['水鑽',3,10.9,92.8,6.9],
 ['水鑽',7,20.3,88.9,6.6],
 ['水鑽',7,8.3,72.6,6],
 ['水鑽',0,74.8,53.3,5.7],
 ['水鑽',0,65.2,93.6,5.7],
 ['水鑽',7,44.8,2.4,4],
 ['水鑽',4,18.9,54,5.4],
 ['水鑽',7,72.3,95.5,5.4],
 ['水鑽',0,56.7,95.6,5.4],
 ['水鑽',7,26.7,53.6,5.1],
 ['水鑽',3,65.6,2.4,4],
 ['水鑽',2,34.4,2.4,4],
 ['水鑽',0,93,76.5,4.8],
 ['水鑽',4,17.5,94.1,4.8],
 ['水鑽',1,93.2,64,4.5],
 ['水鑽',3,89.5,3,3.4],
 ['水鑽',0,4.3,43.3,4.2],
 ['水鑽',3,7.9,68,4.2],
 ['水鑽',4,55.2,2.4,4],
 ['水鑽',5,4.8,48.3,3.9],
 ['水鑽',7,94.5,16.5,3.6],
 ['水鑽',1,94.7,30.4,3],
 ['水鑽',3,94.7,40.1,3],
 ['水鑽',4,94.7,22,2.7],
 ['水鑽',5,48,95.9,2.7],
 ['水鑽',4,91.2,81.1,1.8],
 ['水鑽',3,4.3,13.1,5],
 ['橢圓鑽',4,4.3,21,6],
 ['馬眼鑽',1,4.8,27.5,5],
 ['蝴蝶結',1,24,2.6,7.5],
 ['水滴',4,4.5,35,5],
 ['水鑽',6,10.5,3,3.4]
])
const phoneCoverGems=gems('cover','cover',[
 ['愛心',1,31,79.1,31.3],
 ['愛心',1,69.9,19.5,28],
 ['蝴蝶結',1,31.7,29,22],
 ['蝴蝶結',1,77.5,72.4,22],
 ['馬眼鑽',0,86.7,57.9,13.9,18],
 ['橢圓鑽',4,63.5,32.8,12.5,-76],
 ['橢圓鑽',4,42.4,66.3,12.5,-80],
 ['愛心',3,73.6,84.8,12.5],
 ['馬眼鑽',0,53.9,87,12.1,34],
 ['馬眼鑽',3,17,57.5,11.1,-32],
 ['愛心',3,32.6,11.9,10.4],
 ['馬眼鑽',4,13.4,15.1,10.3],
 ['馬眼鑽',0,83.5,30.5,8.8],
 ['馬眼鑽',2,12.5,41.7,8.8,28],
 ['水鑽',4,87,12.3,7.4],
 ['水鑽',6,50.5,10,6.9],
 ['水鑽',6,24.9,37.1,6.9],
 ['水鑽',6,83.7,80.1,6.9],
 ['水鑽',7,27.5,63.5,6.8],
 ['水鑽',6,33.3,91.7,6.7],
 ['水鑽',3,75.2,64.3,6.6],
 ['水鑽',7,46.1,16.4,6.3],
 ['水鑽',7,12.4,49.6,6.3],
 ['水鑽',1,18.5,68.3,6.3],
 ['水鑽',7,56,74.6,6.3],
 ['水鑽',5,17.8,89.6,6.3],
 ['水鑽',7,89.8,25.3,6],
 ['水鑽',0,13.5,35.2,6],
 ['水鑽',0,50.3,35.7,6],
 ['水鑽',3,77,35.8,6],
 ['水鑽',1,84,38.7,6],
 ['水鑽',3,12.7,63.7,6],
 ['水鑽',0,55.7,68.2,6],
 ['水鑽',1,62.9,79.7,6],
 ['水鑽',0,10.7,85.6,6],
 ['水鑽',0,87.2,89.5,6],
 ['水鑽',0,20.8,9.6,5.7],
 ['水鑽',0,25.5,19.3,5.7],
 ['水鑽',6,89.4,48.4,5.4],
 ['水鑽',1,74.5,10.2,4.5],
 ['水鑽',3,36.6,21.4,4.5],
 ['水鑽',3,89.2,42.2,4.5],
 ['水鑽',4,66.7,9.3,4.2],
 ['水鑽',2,90,66.6,4.2],
 ['水鑽',3,43.5,92.3,4.2],
 ['水鑽',2,90.3,19.2,3]
])
const phoneInsideGems=gems('inside','inside',[
 ['蝴蝶結',1,17,9.9,17],
 ['愛心',1,83.2,8.4,16],
 ['愛心',1,50.9,94.6,14.2],
 ['橢圓鑽',4,6.1,30.1,11.6,1],
 ['馬眼鑽',0,94.5,39.5,10.9,4],
 ['橢圓鑽',4,25,95,10.5,-79],
 ['橢圓鑽',4,79.3,94.9,9.2,71],
 ['水鑽',7,32.3,14.3,4.8],
 ['水鑽',0,70.7,11.6,4.8],
 ['水鑽',3,92.8,16.2,6],
 ['水鑽',2,6.8,18.9,6],
 ['水鑽',0,5.9,41.3,6],
 ['水鑽',7,94.4,53.6,6],
 ['水鑽',3,37.3,5.9,5.7],
 ['水鑽',3,67,6.1,5.7],
 ['水鑽',4,94.6,70.1,5.7],
 ['水鑽',3,6,84.6,5.7],
 ['水鑽',1,94.6,85,5.7],
 ['水鑽',7,91.4,93.1,5.7],
 ['水鑽',7,12.8,94.2,5.7],
 ['水鑽',0,66.4,95.4,5.7],
 ['水鑽',0,5.8,49.2,5.3],
 ['水鑽',3,94.3,62.1,5.3],
 ['水鑽',0,35.8,94.6,5.3],
 ['水鑽',0,31,6.9,5],
 ['水鑽',0,5.7,75.1,5],
 ['水鑽',4,58.2,5.9,4.6],
 ['水鑽',3,26.6,15.4,4.6],
 ['水鑽',0,95.2,31.9,4.6],
 ['水鑽',0,5.1,67.3,4.3],
 ['水鑽',3,94.3,47.3,3.9],
 ['水鑽',5,4.7,55.4,2.8]
])
const defaultGems=(device:Device)=>device==='mp3'?playerGems:[...phoneCoverGems,...phoneInsideGems]
function isFactoryGem(s:Sticker){return s.id.startsWith('factory-')}
const DEFAULTS_VERSION=16
// The default layouts before v7 (the owner's earlier arrangement; cover / phone inside / MP3). A saved cover whose factory gems still equal this list exactly was never
// customised, so it is upgraded to the new composition; anything else (moved / removed / added gems) is left exactly as the user made it.
type L=[string,number,number,number,number,number?][]
const legacyV6:{cover:L,inside:L,mp3:L}={
 cover:[['愛心',4,22.8,87.7,9],['蝴蝶結',2,83.2,69.7,16],['愛心',4,19.9,11.2,11],['愛心',1,35.6,65.6,14],['水鑽',3,64.6,89.8,14],['水滴',4,36.3,28.9,9],['水鑽',0,54.8,75.5,11],['水鑽',5,76.6,10,11],['水滴',7,13.8,71,10.5],['水鑽',1,14.1,27.7,10],['蝴蝶結',5,55.1,35,10],['愛心',3,13.9,58.9,9.5],['水鑽',4,85.8,88,9],['小圓鑽',7,62.7,64.1,6],['小圓鑽',0,86.1,37,6],['小圓鑽',1,53.9,22.4,5.5],['小圓鑽',2,46,86.1,5.5],['小圓鑽',2,72.1,79.5,5.5],['小圓鑽',0,77.9,57.9,5],['小圓鑽',3,36.1,77.2,5],['小圓鑽',7,30.2,19.2,5],['小圓鑽',0,59.9,15.5,5],['小圓鑽',5,25.9,36.3,4.5],['小圓鑽',1,84,79.9,4.5],['小圓鑽',1,42.5,93,4.5],['小圓鑽',2,11.2,79.4,4.5],['小圓鑽',4,69.5,35.3,4.5],['愛心',5,84.8,46.6,14],['小圓鑽',1,42.3,11.3,5],['小圓鑽',1,85.5,16.3,5],['愛心',2,78.4,24.9,10],['小圓鑽',7,15.0,42.8,5]],
 inside:[['方鑽',1,88.7,12.1,12],['愛心',2,67.6,7.7,13],['水鑽',3,72.9,94.6,9],['水鑽',0,22.9,94.4,9],['水鑽',4,28.2,12.7,8.5],['水滴',0,76.7,12.6,8.5],['愛心',7,48.4,6.0,8],['愛心',4,83.2,94.2,7.5],['水鑽',3,85.1,5.9,7],['愛心',2,13,93.6,7],['水鑽',1,9.4,13.3,7],['小圓鑽',0,17.7,13.9,5],['小圓鑽',1,32.6,6.3,5],['水鑽',5,5,31,6.5],['小圓鑽',2,4.4,43.5,5],['愛心',0,5.2,56.5,7],['小圓鑽',7,4.2,68,5],['水滴',4,5,79.5,7],['小圓鑽',0,95.2,35,5],['水鑽',3,94.8,47.5,6.5],['小圓鑽',4,95.6,59.5,5],['愛心',5,94.8,71.5,7],['小圓鑽',1,95.2,84.5,5],['愛心',1,48.7,95.7,9],['蝴蝶結',0,18.7,6.1,12]],
 mp3:[['愛心',1,87.3,56.6,11],['愛心',1,23.8,93.5,10],['蝴蝶結',0,71.7,92.3,9],['水鑽',3,65,49,9],['小圓鑽',3,65,49,5],['水滴',2,25,49,9],['水鑽',0,89.0,81.3,13],['水滴',1,55.8,94.4,8],['愛心',1,12.6,58.7,10],['方鑽',3,10.1,80.3,10],['愛心',4,11.8,89.4,9],['愛心',5,90.7,71.5,9],['小圓鑽',4,39.4,93.3,6],['小圓鑽',5,21.7,54.8,6],['小圓鑽',0,89,63.9,5.5],['小圓鑽',7,7.9,71.6,5.5],['小圓鑽',0,11.1,63.7,5],['小圓鑽',4,81.7,87.4,5],['小圓鑽',3,75.5,54.2,4.5],['小圓鑽',2,86.2,93.2,4.5],['小圓鑽',0,14.5,3.2,4.5],['水鑽',4,22,2.8,5.5],['小圓鑽',7,41,3,4],['小圓鑽',2,47.5,3.3,4.5],['水鑽',5,63,2.8,5.5],['小圓鑽',1,79,3.1,4],['小圓鑽',3,85.5,2.7,5],['小圓鑽',4,4.9,10.5,4.2],['小圓鑽',0,4.7,18,4],['小圓鑽',3,5.1,21.5,4.5],['小圓鑽',5,4.8,33,4],['小圓鑽',7,5,46.5,4.2],['小圓鑽',2,94.9,13,4.2],['小圓鑽',1,95.1,26.5,4],['小圓鑽',7,94.8,30,4.5],['小圓鑽',4,95,40.5,4],['小圓鑽',3,94.9,48,4.2],['小圓鑽',1,45,49,5],['小圓鑽',1,55,49,5]]}
// The jelly / pearl era defaults (v7) and the first faceted-only defaults (v8), kept so an untouched copy can be upgraded too.
const legacyV7:{cover:L,inside:L,mp3:L}={
 cover:[['愛心',2,20.8,81.3,23],['愛心',1,69.2,33.1,19.5],['愛心',7,81.1,68.1,19.5],['水鑽',1,18.7,14.0,19],['水鑽',3,60.7,87.5,19],['蝴蝶結',0,17.5,47.0,15.5],['蝴蝶結',2,65.0,11.6,15.5],['水鑽',4,48.2,68.0,14.5],['水鑽',5,35.1,32.2,14.5],['水滴',0,83.9,49.2,14.5],['水滴',1,16.1,63.8,14.5],['愛心',0,42.9,19.7,14],['愛心',0,83.9,88.6,14],['水滴',4,16.1,35.8,11],['果凍圓點',5,86.8,15.2,11],['果凍圓點',3,50.1,36.3,11],['果凍圓點',3,62.1,63.7,11],['珍珠',0,86.8,25.2,11],['珍珠',4,86.2,40.9,11],['水鑽',4,59.0,22.8,10.5],['水鑽',1,80.0,57.5,10.5],['水鑽',4,38.3,90.1,10.5],['果凍圓點',3,12.4,26.3,9],['果凍圓點',1,44.8,80.5,9],['果凍圓點',6,78.8,79.4,9],['珍珠',5,63.2,76.1,9],['珍珠',6,34.1,63.2,9],['珍珠',3,18.8,56.1,9],['水鑽',5,13.4,91.0,7.5],['水鑽',7,49.0,9.4,7.5],['水鑽',2,87.3,33.8,7.5],['珍珠',6,25.3,24.2,7.5],['珍珠',5,35.9,9.1,7.5],['果凍圓點',0,31.7,70.6,7],['果凍圓點',6,75.0,21.3,7],['水鑽',7,11.7,71.9,5.5]],
 inside:[['珍珠',1,88.7,12.1,13.8],['愛心',2,67.6,7.7,13],['水鑽',3,72.9,94.6,9],['水鑽',0,22.9,94.4,9],['水鑽',4,28.2,12.7,8.5],['水滴',0,76.7,12.6,8.5],['愛心',7,48.4,6.0,8],['愛心',4,83.2,94.2,7.5],['水鑽',3,85.1,5.9,7],['愛心',2,13,93.6,7],['水鑽',1,9.4,13.3,7],['果凍圓點',0,17.7,13.9,6.2],['果凍圓點',1,32.6,6.3,6.2],['水鑽',5,5,31,6.5],['果凍圓點',2,4.4,43.5,6.2],['愛心',0,5.2,56.5,7],['果凍圓點',7,4.2,68,6.2],['水滴',4,5,79.5,7],['果凍圓點',0,95.2,35,6.2],['水鑽',3,94.8,47.5,6.5],['果凍圓點',4,95.6,59.5,6.2],['愛心',5,94.8,71.5,7],['果凍圓點',1,95.2,84.5,6.2],['愛心',1,48.7,95.7,9],['蝴蝶結',0,18.7,6.1,12]],
 mp3:[['愛心',1,87.3,56.6,11],['愛心',1,23.8,93.5,10],['蝴蝶結',0,71.7,92.3,9],['水鑽',3,65,49,9],['果凍圓點',3,65,49,6.2],['水滴',2,25,49,9],['水鑽',0,89.0,81.3,13],['水滴',1,55.8,94.4,8],['愛心',1,12.6,58.7,10],['珍珠',3,10.1,80.3,11.5],['愛心',4,11.8,89.4,9],['愛心',5,90.7,71.5,9],['果凍圓點',4,39.4,93.3,7.5],['果凍圓點',5,21.7,54.8,7.5],['果凍圓點',0,89,63.9,6.9],['果凍圓點',7,7.9,71.6,6.9],['果凍圓點',0,11.1,63.7,6.2],['果凍圓點',4,81.7,87.4,6.2],['果凍圓點',3,75.5,54.2,5.6],['果凍圓點',2,86.2,93.2,5.6],['果凍圓點',0,14.5,3.2,5.6],['水鑽',4,22,2.8,5.5],['果凍圓點',7,41,3,5],['果凍圓點',2,47.5,3.3,5.6],['水鑽',5,63,2.8,5.5],['果凍圓點',1,79,3.1,5],['果凍圓點',3,85.5,2.7,6.2],['果凍圓點',4,4.9,10.5,5.2],['果凍圓點',0,4.7,18,5],['果凍圓點',3,5.1,21.5,5.6],['果凍圓點',5,4.8,33,5],['果凍圓點',7,5,46.5,5.2],['果凍圓點',2,94.9,13,5.2],['果凍圓點',1,95.1,26.5,5],['果凍圓點',7,94.8,30,5.6],['果凍圓點',4,95,40.5,5],['果凍圓點',3,94.9,48,5.2],['果凍圓點',1,45,49,6.2],['果凍圓點',1,55,49,6.2]]}

const legacyV8:{cover:L,inside:L,mp3:L}={cover:[['愛心',2,23.2,76.4,21,1],['愛心',1,64.3,31.1,18.1,-9],['愛心',0,82.4,87.4,17.6,2],['愛心',3,21.9,19.4,12.1,-6],['愛心',5,62.3,10.8,11.6,8],['水鑽',4,16.4,56.3,11.6],['水鑽',7,83.6,69.1,11.2],['愛心',0,85.1,50.3,10.1,-1],['蝴蝶結',4,35.7,35.6,10,-10],['蝴蝶結',2,55.5,77,10,10],['愛心',1,86.2,17.8,9.8,-1],['橢圓鑽',6,45.8,90.1,9.5,-8],['橢圓鑽',7,45,64.2,9.5,30],['橢圓鑽',6,13,41.1,9.2,-4],['水鑽',7,45.1,20.9,8.3],['水鑽',3,13.3,90.5,8.1],['水鑽',5,86.3,38.5,8],['馬眼鑽',4,38.9,8.9,7.1,14],['馬眼鑽',5,12.2,30.2,7,29],['水鑽',0,14.4,9.3,6.9],['水滴',1,65.4,63.5,6.6,8],['水滴',2,88.2,29,6.4,-9],['水滴',7,61,86.4,6.2],['水鑽',6,80.3,9,5.7],['水鑽',3,70.1,20.1,5.7],['橢圓鑽',4,78.6,59.1,5.7,37],['橢圓鑽',3,73.6,77,5.6,-29],['水鑽',1,43.5,82.1,5.5],['水鑽',2,25.4,29,5.5],['水滴',5,29.2,89.3,5.4,11],['馬眼鑽',6,28.6,63.7,5.4,29],['水鑽',0,56.9,68.5,5.2],['橢圓鑽',4,78.6,24.9,5.2,-2],['橢圓鑽',1,26.8,11.7,5.2,-25],['水滴',0,11.4,65.3,5.1,5],['水鑽',7,49.3,37.3,5],['馬眼鑽',5,69.2,69.9,5,-13],['水鑽',5,35.3,15.4,5],['馬眼鑽',0,36.2,26.3,5,18],['水鑽',2,74.6,14.2,5],['水滴',7,57.7,19,4.8,30],['水滴',4,67.1,81.5,4.8,-1],['水鑽',1,66.7,91.7,4.7],['馬眼鑽',2,21.7,47.6,4.6,32],['水鑽',3,42.8,72.9,4.4],['水鑽',7,21.2,35.2,4.4],['馬眼鑽',6,45.8,29.2,4.3,17],['馬眼鑽',6,89.3,77.2,4,27],['水鑽',6,48,13.3,4],['水鑽',5,35.2,68.1,4]],inside:[['橢圓鑽',1,88.7,12.1,7.5,-18],['愛心',2,67.6,7.7,14.9],['水鑽',3,72.9,94.6,9],['水鑽',0,22.9,94.4,9],['水鑽',4,28.2,12.7,8.5],['水滴',0,76.7,12.6,6],['愛心',7,48.4,6,9.2],['愛心',4,83.2,94.2,8.6],['水鑽',3,85.1,5.9,7],['愛心',2,13,93.6,8],['水鑽',1,9.4,13.3,7],['水鑽',0,17.7,13.9,5],['水鑽',1,32.6,6.3,5],['水鑽',5,5,31,6.5],['水鑽',2,4.4,43.5,5],['愛心',0,5.2,56.5,8],['水鑽',7,4.2,68,5],['水滴',4,5,79.5,6],['水鑽',0,95.2,35,5],['水鑽',3,94.8,47.5,6.5],['水鑽',4,95.6,59.5,5],['愛心',5,94.8,71.5,8],['水鑽',1,95.2,84.5,5],['愛心',1,48.7,95.7,10.3],['蝴蝶結',0,18.7,6.1,9]],mp3:[['愛心',1,87.3,56.6,15.4],['愛心',1,23.8,93.5,14],['蝴蝶結',0,71.7,92.3,8.4],['水鑽',3,65,49,8.4],['水鑽',3,65,49,5],['水滴',2,25,49,5.6],['水鑽',0,89,81.3,8.4],['水滴',1,55.8,94.4,5.6],['愛心',1,12.6,58.7,14],['橢圓鑽',3,10.1,80.3,7,-13],['愛心',4,11.8,89.4,12.6],['愛心',5,90.7,71.5,12.6],['水鑽',4,39.4,93.3,6],['水鑽',5,21.7,54.8,6],['水鑽',0,89,63.9,5.5],['水鑽',7,7.9,71.6,5.5],['水鑽',0,11.1,63.7,5],['水鑽',4,81.7,87.4,5],['水鑽',3,75.5,54.2,4.5],['水鑽',2,86.2,93.2,4.5],['水鑽',0,14.5,3.2,4.5],['水鑽',4,22,2.8,5.5],['水鑽',7,41,3,4],['水鑽',2,47.5,3.3,4.5],['水鑽',5,63,2.8,5.5],['水鑽',1,79,3.1,4],['水鑽',3,85.5,2.7,5],['水鑽',4,4.9,10.5,4.2],['水鑽',0,4.7,18,4],['水鑽',3,5.1,21.5,4.5],['水鑽',5,4.8,33,4],['水鑽',7,5,46.5,4.2],['水鑽',2,94.9,13,4.2],['水鑽',1,95.1,26.5,4],['水鑽',7,94.8,30,4.5],['水鑽',4,95,40.5,4],['水鑽',3,94.9,48,4.2],['水鑽',1,45,49,5],['水鑽',1,55,49,5]]}
const legacyV9:{cover:L,inside:L,mp3:L}={cover:[['愛心',2,23.2,76.4,21,1],['愛心',1,64.3,31.1,18.1,-9],['愛心',0,82.4,87.4,17.6,2],['愛心',3,21.9,19.4,12.1,-6],['愛心',5,62.3,10.8,11.6,8],['水鑽',4,16.4,56.3,11.6],['水鑽',7,83.6,69.1,11.2],['愛心',0,85.1,50.3,10.1,-1],['蝴蝶結',4,35.7,35.6,10,-10],['蝴蝶結',2,55.5,77,10,10],['愛心',1,86.2,17.8,9.8,-1],['橢圓鑽',6,45.8,90.1,9.5,-8],['橢圓鑽',7,45,64.2,9.5,30],['橢圓鑽',6,13,41.1,9.2,-4],['水鑽',7,45.1,20.9,8.3],['水鑽',3,13.3,90.5,8.1],['水鑽',5,86.3,38.5,8],['馬眼鑽',4,38.9,8.9,7.1,14],['馬眼鑽',5,12.2,30.2,7,29],['水鑽',0,14.4,9.3,6.9],['水滴',1,65.4,63.5,6.6,8],['水滴',2,88.2,29,6.4,-9],['水滴',7,61,86.4,6.2],['水鑽',6,80.3,9,5.7],['水鑽',3,70.1,20.1,5.7],['橢圓鑽',4,78.6,59.1,5.7,37],['橢圓鑽',3,73.6,77,5.6,-29],['水鑽',1,43.5,82.1,5.5],['水鑽',2,25.4,29,5.5],['水滴',5,29.2,89.3,5.4,11],['馬眼鑽',6,28.6,63.7,5.4,29],['水鑽',0,56.9,68.5,5.2],['橢圓鑽',4,78.6,24.9,5.2,-2],['橢圓鑽',1,26.8,11.7,5.2,-25],['水滴',0,11.4,65.3,5.1,5],['水鑽',7,49.3,37.3,5],['馬眼鑽',5,69.2,69.9,5,-13],['水鑽',5,35.3,15.4,5],['馬眼鑽',0,36.2,26.3,5,18],['水鑽',2,74.6,14.2,5],['水滴',7,57.7,19,4.8,30],['水滴',4,67.1,81.5,4.8,-1],['水鑽',1,66.7,91.7,4.7],['馬眼鑽',2,21.7,47.6,4.6,32],['水鑽',3,42.8,72.9,4.4],['水鑽',7,21.2,35.2,4.4],['馬眼鑽',6,45.8,29.2,4.3,17],['馬眼鑽',6,89.3,77.2,4,27],['水鑽',6,48,13.3,4],['水鑽',5,35.2,68.1,4]],inside:[],mp3:[['愛心',1,87.3,56.6,15.4],['愛心',1,23.8,93.5,14],['蝴蝶結',0,71.7,92.3,8.4],['水鑽',3,65,49,7.2],['馬眼鑽',3,65,49,5,-10],['水滴',2,25,49,3.6],['橢圓鑽',0,89,81.3,7.1,-10],['水滴',1,55.8,94.4,3.6],['愛心',1,12.6,58.7,14],['橢圓鑽',3,10.1,80.3,7,11],['愛心',4,11.8,89.4,12.6],['愛心',5,90.7,71.5,12.6],['水鑽',4,39.4,93.3,6],['馬眼鑽',5,21.7,54.8,5.2,-8],['水鑽',0,89,63.9,5.5],['水鑽',7,7.9,71.6,5.5],['橢圓鑽',0,11.1,63.7,5,-8],['馬眼鑽',4,81.7,87.4,5,96],['馬眼鑽',3,75.5,54.2,4.5,7],['水鑽',2,86.2,93.2,4.5],['水鑽',0,14.5,3.2,4.5],['橢圓鑽',4,22,2.8,5.5,96],['水鑽',7,41,3,4],['馬眼鑽',2,47.5,3.3,4.5,84],['馬眼鑽',5,63,2.8,5.2,95],['水鑽',1,79,3.1,4],['橢圓鑽',3,85.5,2.7,5,84],['水鑽',4,4.9,10.5,4.2],['馬眼鑽',0,4.7,18,4,2],['水鑽',3,5.1,21.5,4.5],['水鑽',5,4.8,33,4],['橢圓鑽',7,5,46.5,4.2,-6],['水鑽',2,94.9,13,4.2],['馬眼鑽',1,95.1,26.5,4,-11],['水鑽',7,94.8,30,4.5],['水鑽',4,95,40.5,4],['橢圓鑽',3,94.9,48,4.2,4],['水鑽',1,45,49,5],['馬眼鑽',1,55,49,5,-8]]}
const legacyV10:{cover:L,inside:L,mp3:L}={cover:[['愛心',2,20.8,81.3,16],['愛心',1,69.2,33.1,16],['愛心',7,81.1,68.1,14],['水鑽',1,18.7,14,7],['水鑽',3,63.2,86.9,10],['蝴蝶結',0,17.5,47,13],['蝴蝶結',0,66.6,10.9,12],['水鑽',4,48.2,68,14.5],['水鑽',5,35.1,32.2,11],['水滴',0,85.8,49.3,11],['愛心',0,39.6,20.3,8],['愛心',5,83.9,88.6,13],['水滴',4,16.1,35.8,9],['水鑽',5,86.8,15.2,8.8],['水鑽',3,50.1,36.3,7],['水鑽',2,66.3,64.5,7],['水鑽',0,86.8,25.2,8.8],['水鑽',4,78.7,41.4,4],['水鑽',4,59,22.8,10.5],['水鑽',1,80.1,56.8,8],['水鑽',4,38.3,90.1,8],['水鑽',3,12.4,26.3,7.2],['水鑽',1,44.8,80.5,7.2],['水鑽',6,78.8,79.4,7.2],['水鑽',5,63.2,76.1,7.2],['水鑽',6,34.1,63.2,7.2],['水鑽',3,18.8,56.1,7.2],['水鑽',5,13.4,91,7.5],['水鑽',7,49,9.4,7.5],['水鑽',2,89.8,34.7,7.5],['水鑽',6,25.3,24.2,6],['水鑽',5,35.9,9.1,6],['水鑽',0,31.7,70.6,5.6],['水鑽',6,75,21.3,5.6],['水鑽',7,11.7,71.9,5.5],['橢圓鑽',5,18.4,65.2,9]],inside:[['橢圓鑽',1,88.7,12.1,6.8,-3],['愛心',2,67.6,7.7,14.9],['水鑽',3,72.9,94.6,7],['馬眼鑽',0,22.9,94.4,5,89],['橢圓鑽',4,28.2,12.7,6.8,97],['水滴',0,76.7,12.6,3.5],['愛心',7,48.4,6,9.2],['愛心',4,83.2,94.2,8.6],['水鑽',3,85.1,5.9,7],['愛心',2,13,93.6,8],['馬眼鑽',1,9.4,13.3,5,-3],['水鑽',0,17.7,13.9,5],['水鑽',1,32.6,6.3,5],['橢圓鑽',5,5,31,6.5,-4],['馬眼鑽',2,4.4,43.5,5,5],['愛心',0,5.2,56.5,8],['馬眼鑽',7,4.2,68,5,5],['水滴',4,5,79.5,3.5],['水鑽',0,95.2,35,5],['水鑽',3,94.8,47.5,6.5],['橢圓鑽',4,95.6,59.5,5,-5],['愛心',5,94.8,71.5,8],['水鑽',1,95.2,84.5,5],['愛心',1,48.7,95.7,10.3],['蝴蝶結',0,18.7,6.1,8.2]],mp3:[['愛心',6,87.3,56.6,9],['愛心',2,23.8,93.5,9],['蝴蝶結',0,71.7,92.3,8.4],['水鑽',3,65,49,7.2],['馬眼鑽',3,65,49,5,-10],['水滴',2,25,49,3.6],['橢圓鑽',0,89,81.3,7.1,-10],['水滴',1,55.8,94.4,3.6],['愛心',1,10.4,57.2,16],['橢圓鑽',3,10.1,80.3,7,11],['愛心',4,11.8,89.4,12.6],['愛心',5,90.7,71.5,8],['水鑽',4,39.4,93.3,6],['馬眼鑽',5,21.7,54.8,5.2,-8],['水鑽',0,89,63.9,5.5],['水鑽',7,7.9,71.6,5.5],['橢圓鑽',0,11.1,63.7,5,-8],['馬眼鑽',4,81.7,87.4,5,96],['馬眼鑽',3,75.5,54.2,4.5,7],['水鑽',2,86.2,93.2,4.5],['水鑽',0,14.5,3.2,4.5],['橢圓鑽',4,22,2.8,5.5,96],['水鑽',7,41,3,4],['馬眼鑽',2,47.5,3.3,4.5,84],['馬眼鑽',5,63,2.8,5.2,95],['水鑽',1,79,3.1,4],['橢圓鑽',3,85.5,2.7,5,84],['水鑽',4,4.9,10.5,4.2],['馬眼鑽',0,4.7,18,4,2],['水鑽',3,5.1,21.5,4.5],['水鑽',5,4.8,33,4],['橢圓鑽',7,5,46.5,4.2,-6],['水鑽',2,94.9,13,4.2],['馬眼鑽',1,95.1,26.5,4,-11],['水鑽',7,94.8,30,4.5],['水鑽',4,95,40.5,4],['橢圓鑽',3,94.9,48,4.2,4],['水鑽',1,45,49,5],['馬眼鑽',1,55,49,5,-8]]}
const legacyV11:{cover:L,inside:L,mp3:L}={cover:[['愛心',1,30.7,80.2,31],['愛心',1,68,18.2,27.7],['蝴蝶結',1,31.4,26.9,21.8],['蝴蝶結',1,75.3,74.3,21.8],['馬眼鑽',0,84.2,61.4,13.8,18],['愛心',3,71.5,85.3,12.4],['橢圓鑽',4,61.9,30.4,12.3,-76],['橢圓鑽',4,41.6,68.8,12.3,-80],['馬眼鑽',0,52.7,87.2,12,34],['馬眼鑽',3,17.3,61.1,11,-32],['愛心',3,32.2,11.2,10.3],['馬眼鑽',4,13.7,14.1,10.2],['馬眼鑽',0,81,28.3,8.7],['馬眼鑽',2,12.9,38.5,8.7,28],['水鑽',4,84.5,11.6,7.4],['水鑽',7,27.4,66.3,6.8],['水鑽',6,49.4,9.4,6.8],['水鑽',6,24.8,34.4,6.8],['水鑽',6,81.3,81.1,6.8],['水鑽',6,32.9,91.3,6.6],['水鑽',3,73.1,67.1,6.5],['水鑽',7,45.2,15.3,6.2],['水鑽',7,12.8,49.8,6.2],['水鑽',1,18.7,70.5,6.2],['水鑽',7,54.6,76.1,6.2],['水鑽',5,18.1,89.4,6.2],['水鑽',7,87.2,23.4,5.9],['水鑽',0,13.9,32.6,5.9],['水鑽',0,49.2,33,5.9],['水鑽',3,74.8,33.1,5.9],['水鑽',1,81.5,35.8,5.9],['水鑽',3,13.1,66.5,5.9],['水鑽',0,54.4,70.4,5.9],['水鑽',1,61.2,80.7,5.9],['水鑽',0,11.2,85.9,5.9],['水鑽',0,84.6,89.4,5.9],['水鑽',0,20.9,9,5.6],['水鑽',0,25.4,17.9,5.6],['水鑽',6,86.7,47.9,5.3],['水鑽',1,25.5,73.3,5],['水鑽',1,72.4,9.6,4.4],['水鑽',3,36.1,19.9,4.4],['水鑽',3,86.6,38.9,4.4],['水鑽',4,64.9,8.9,4.1],['水鑽',2,87.3,69.1,4.1],['水鑽',3,42.7,91.8,4.1],['水鑽',2,87.6,17.9,3]],inside:[['蝴蝶結',1,17.8,11.9,21],['愛心',1,80.9,10.3,17.9],['愛心',1,50.1,95.9,13.8],['橢圓鑽',4,7.1,32.6,11.3,1],['馬眼鑽',0,92.4,41.9,10.6,5],['橢圓鑽',4,25.4,96.3,10.2,-79],['橢圓鑽',4,77.2,96.1,8.9,71],['水鑽',7,32.4,16.5,6.2],['水鑽',0,69,16.8,5.9],['水鑽',3,90.6,18.6,5.9],['水鑽',2,7.9,21.2,5.9],['水鑽',0,7,43.7,5.9],['水鑽',7,92.3,56,5.9],['水鑽',3,37.1,7.8,5.5],['水鑽',3,65.5,8,5.5],['水鑽',4,92.6,72.4,5.5],['水鑽',3,7.1,87.1,5.5],['水鑽',1,92.5,87.4,5.5],['水鑽',7,89.1,94.8,5.5],['水鑽',7,13.8,95.6,5.5],['水鑽',0,64.9,96.5,5.5],['水鑽',0,6.9,51.7,5.2],['水鑽',3,92.1,64.4,5.2],['水鑽',0,35.8,95.9,5.2],['水鑽',0,31,8.7,4.8],['水鑽',0,6.8,77.4,4.8],['水鑽',4,57.2,7.8,4.5],['水鑽',3,23.2,17.9,4.5],['水鑽',0,93.1,34.3,4.5],['水鑽',0,6.1,69.7,4.1],['水鑽',3,92.1,49.8,3.8],['水鑽',5,5.7,57.7,2.8]],mp3:[['愛心',1,83.6,90.1,20.6],['馬眼鑽',0,87,58.2,19.2,-1],['蝴蝶結',1,78.3,2.2,8.5],['愛心',1,19.3,2.4,7.5],['馬眼鑽',0,11.7,82.9,15.7,-14],['愛心',3,13.1,62.1,12.5],['橢圓鑽',4,90,70.5,9.5,-24],['橢圓鑽',4,37.7,93.3,9.3,-68],['水鑽',3,12.3,91.7,6.7],['水鑽',7,21.4,88,6.4],['水鑽',7,9.8,73.3,5.8],['水鑽',0,73.8,55.9,5.5],['水鑽',0,64.6,92.6,5.5],['水鑽',7,41.9,1.6,5.2],['水鑽',4,20,56.5,5.2],['水鑽',7,71.5,94.8,5.2],['水鑽',0,56.3,94.9,5.2],['水鑽',7,27.6,56.1,4.9],['水鑽',3,64.1,1.5,4.6],['水鑽',2,33.4,2,4.6],['水鑽',3,92,3.8,4.6],['水鑽',7,94,16.1,4.6],['水鑽',0,91.7,65.4,4.6],['水鑽',0,91.5,76.9,4.6],['水鑽',4,18.6,93.2,4.6],['水鑽',0,7.2,46.8,4.1],['水鑽',3,9.4,69.2,4.1],['水鑽',4,56.2,1.5,3.8],['水鑽',0,93.9,31.1,3.8],['水鑽',5,9.1,54.4,3.8],['水鑽',4,93.7,22,3.5],['水鑽',3,93.5,41.5,3.5],['水鑽',5,48.1,95,2.6],['水鑽',4,89.7,81,1.7]]}
// v13 cover (before the owner removed the small pink stone stuck on the big lower-left heart); an untouched copy is upgraded to v14.
const legacyV13:{cover:L,inside:L,mp3:L}={cover:[['愛心',1,31,79.1,31.3],['愛心',1,69.9,19.5,28],['蝴蝶結',1,31.7,29,22],['蝴蝶結',1,77.5,72.4,22],['馬眼鑽',0,86.7,57.9,13.9,18],['橢圓鑽',4,63.5,32.8,12.5,-76],['橢圓鑽',4,42.4,66.3,12.5,-80],['愛心',3,73.6,84.8,12.5],['馬眼鑽',0,53.9,87,12.1,34],['馬眼鑽',3,17,57.5,11.1,-32],['愛心',3,32.6,11.9,10.4],['馬眼鑽',4,13.4,15.1,10.3],['馬眼鑽',0,83.5,30.5,8.8],['馬眼鑽',2,12.5,41.7,8.8,28],['水鑽',4,87,12.3,7.4],['水鑽',6,50.5,10,6.9],['水鑽',6,24.9,37.1,6.9],['水鑽',6,83.7,80.1,6.9],['水鑽',7,27.5,63.5,6.8],['水鑽',6,33.3,91.7,6.7],['水鑽',3,75.2,64.3,6.6],['水鑽',7,46.1,16.4,6.3],['水鑽',7,12.4,49.6,6.3],['水鑽',1,18.5,68.3,6.3],['水鑽',7,56,74.6,6.3],['水鑽',5,17.8,89.6,6.3],['水鑽',7,89.8,25.3,6],['水鑽',0,13.5,35.2,6],['水鑽',0,50.3,35.7,6],['水鑽',3,77,35.8,6],['水鑽',1,84,38.7,6],['水鑽',3,12.7,63.7,6],['水鑽',0,55.7,68.2,6],['水鑽',1,62.9,79.7,6],['水鑽',0,10.7,85.6,6],['水鑽',0,87.2,89.5,6],['水鑽',0,20.8,9.6,5.7],['水鑽',0,25.5,19.3,5.7],['水鑽',6,89.4,48.4,5.4],['水鑽',1,25.6,71.4,5.1],['水鑽',1,74.5,10.2,4.5],['水鑽',3,36.6,21.4,4.5],['水鑽',3,89.2,42.2,4.5],['水鑽',4,66.7,9.3,4.2],['水鑽',2,90,66.6,4.2],['水鑽',3,43.5,92.3,4.2],['水鑽',2,90.3,19.2,3]],inside:[],mp3:[]}
// v14 (cover without the stone on the big heart; phone inside before the owner shrank the upper bow / heart and nudged three gems); untouched copies upgrade to v15.
const legacyV14:{cover:L,inside:L,mp3:L}={cover:[['愛心',1,31,79.1,31.3],['愛心',1,69.9,19.5,28],['蝴蝶結',1,31.7,29,22],['蝴蝶結',1,77.5,72.4,22],['馬眼鑽',0,86.7,57.9,13.9,18],['橢圓鑽',4,63.5,32.8,12.5,-76],['橢圓鑽',4,42.4,66.3,12.5,-80],['愛心',3,73.6,84.8,12.5],['馬眼鑽',0,53.9,87,12.1,34],['馬眼鑽',3,17,57.5,11.1,-32],['愛心',3,32.6,11.9,10.4],['馬眼鑽',4,13.4,15.1,10.3],['馬眼鑽',0,83.5,30.5,8.8],['馬眼鑽',2,12.5,41.7,8.8,28],['水鑽',4,87,12.3,7.4],['水鑽',6,50.5,10,6.9],['水鑽',6,24.9,37.1,6.9],['水鑽',6,83.7,80.1,6.9],['水鑽',7,27.5,63.5,6.8],['水鑽',6,33.3,91.7,6.7],['水鑽',3,75.2,64.3,6.6],['水鑽',7,46.1,16.4,6.3],['水鑽',7,12.4,49.6,6.3],['水鑽',1,18.5,68.3,6.3],['水鑽',7,56,74.6,6.3],['水鑽',5,17.8,89.6,6.3],['水鑽',7,89.8,25.3,6],['水鑽',0,13.5,35.2,6],['水鑽',0,50.3,35.7,6],['水鑽',3,77,35.8,6],['水鑽',1,84,38.7,6],['水鑽',3,12.7,63.7,6],['水鑽',0,55.7,68.2,6],['水鑽',1,62.9,79.7,6],['水鑽',0,10.7,85.6,6],['水鑽',0,87.2,89.5,6],['水鑽',0,20.8,9.6,5.7],['水鑽',0,25.5,19.3,5.7],['水鑽',6,89.4,48.4,5.4],['水鑽',1,74.5,10.2,4.5],['水鑽',3,36.6,21.4,4.5],['水鑽',3,89.2,42.2,4.5],['水鑽',4,66.7,9.3,4.2],['水鑽',2,90,66.6,4.2],['水鑽',3,43.5,92.3,4.2],['水鑽',2,90.3,19.2,3]],inside:[['蝴蝶結',1,17,9.9,21.6],['愛心',1,83.2,8.4,18.4],['愛心',1,50.9,94.6,14.2],['橢圓鑽',4,6.1,30.1,11.6,1],['馬眼鑽',0,94.5,39.5,10.9,4],['橢圓鑽',4,25,95,10.5,-79],['橢圓鑽',4,79.3,94.9,9.2,71],['水鑽',7,32.3,14.3,6.4],['水鑽',0,70.7,14.6,6],['水鑽',3,92.8,16.2,6],['水鑽',2,6.8,18.9,6],['水鑽',0,5.9,41.3,6],['水鑽',7,94.4,53.6,6],['水鑽',3,37.3,5.9,5.7],['水鑽',3,67,6.1,5.7],['水鑽',4,94.6,70.1,5.7],['水鑽',3,6,84.6,5.7],['水鑽',1,94.6,85,5.7],['水鑽',7,91.4,93.1,5.7],['水鑽',7,12.8,94.2,5.7],['水鑽',0,66.4,95.4,5.7],['水鑽',0,5.8,49.2,5.3],['水鑽',3,94.3,62.1,5.3],['水鑽',0,35.8,94.6,5.3],['水鑽',0,31,6.9,5],['水鑽',0,5.7,75.1,5],['水鑽',4,58.2,5.9,4.6],['水鑽',3,22.7,15.7,4.6],['水鑽',0,95.2,31.9,4.6],['水鑽',0,5.1,67.3,4.3],['水鑽',3,94.3,47.3,3.9],['水鑽',5,4.7,55.4,2.8]],mp3:[]}
// v15 MP3 (before the top row of bows and gems was evened out); an untouched copy upgrades to v16.
const legacyV15:{cover:L,inside:L,mp3:L}={cover:[],inside:[],mp3:[['愛心',1,84.8,91.2,21.5],['馬眼鑽',0,88.4,55.9,12,-1],['蝴蝶結',1,78.4,2.7,7],['馬眼鑽',0,10.2,83.3,16.3,-14],['愛心',3,11.8,60.2,13],['橢圓鑽',4,91.5,69.6,9.9,-23],['橢圓鑽',4,37.3,94.3,9.7,-68],['水鑽',3,10.9,92.8,6.9],['水鑽',7,20.3,88.9,6.6],['水鑽',7,8.3,72.6,6],['水鑽',0,74.8,53.3,5.7],['水鑽',0,65.2,93.6,5.7],['水鑽',7,44.1,2.4,4],['水鑽',4,18.9,54,5.4],['水鑽',7,72.3,95.5,5.4],['水鑽',0,56.7,95.6,5.4],['水鑽',7,26.7,53.6,5.1],['水鑽',3,66.7,2.5,4],['水鑽',2,32.8,2.4,4],['水鑽',0,93,76.5,4.8],['水鑽',4,17.5,94.1,4.8],['水鑽',1,93.2,64,4.5],['水鑽',3,93.7,3.3,4.2],['水鑽',0,4.3,43.3,4.2],['水鑽',3,7.9,68,4.2],['水鑽',4,54.7,2.4,3.9],['水鑽',5,4.8,48.3,3.9],['水鑽',7,94.5,16.5,3.6],['水鑽',1,94.7,30.4,3],['水鑽',3,94.7,40.1,3],['水鑽',4,94.7,22,2.7],['水鑽',5,48,95.9,2.7],['水鑽',4,91.2,81.1,1.8],['水鑽',3,4.3,13.1,5],['橢圓鑽',4,4.3,21,6],['馬眼鑽',1,4.8,27.5,5],['蝴蝶結',1,17.6,2.4,8],['水滴',4,4.5,35,5],['水鑽',6,6.2,3.7,3]]}
const legacyV12:{cover:L,inside:L,mp3:L}={cover:[],inside:[],mp3:[['愛心',1,84.8,91.2,21.5],['馬眼鑽',0,88.4,55.9,20,-1],['蝴蝶結',1,79.4,2.7,8.5],['愛心',1,18.2,2.8,7.5],['馬眼鑽',0,10.2,83.3,16.3,-14],['愛心',3,11.8,60.2,13],['橢圓鑽',4,91.5,69.6,9.9,-23],['橢圓鑽',4,37.3,94.3,9.7,-68],['水鑽',3,10.9,92.8,6.9],['水鑽',7,20.3,88.9,6.6],['水鑽',7,8.3,72.6,6],['水鑽',0,74.8,53.3,5.7],['水鑽',0,65.2,93.6,5.7],['水鑽',7,41.6,1.9,5.4],['水鑽',4,18.9,54,5.4],['水鑽',7,72.3,95.5,5.4],['水鑽',0,56.7,95.6,5.4],['水鑽',7,26.7,53.6,5.1],['水鑽',3,64.6,1.9,4.8],['水鑽',2,32.8,2.4,4.8],['水鑽',0,93,76.5,4.8],['水鑽',4,17.5,94.1,4.8],['水鑽',1,93.2,64,4.5],['水鑽',3,93.4,4.5,4.2],['水鑽',0,5.7,44.9,4.2],['水鑽',3,7.9,68,4.2],['水鑽',4,56.4,1.9,3.9],['水鑽',5,7.6,51.7,3.9],['水鑽',7,94.5,16.5,3.6],['水鑽',1,94.7,30.4,3],['水鑽',3,94.7,40.1,3],['水鑽',4,94.7,22,2.7],['水鑽',5,48,95.9,2.7],['水鑽',4,91.2,81.1,1.8]]}
function readRaw(device:Device):Style{
 const paint=defaultPaint(device)
 // Phone and MP3 both ship mirror-silver for every installation that has not saved a colour of its own.
 const base:Style={...plain,paint,baseline:paint}
 const fresh:Style={...base,defaults:DEFAULTS_VERSION,stickers:defaultGems(device),...(device==='phone'?{bezel:false}:{})}
 let saved:Style|null=null
 try{saved=JSON.parse(localStorage.getItem('mt.style.'+device)??'null')}catch{}
 if(!saved)return fresh
 // Older saved styles: refresh only the generated "factory-" gems (and a never-painted phone colour). User-added gems and chosen colours are untouched.
 if(saved.defaults!==DEFAULTS_VERSION){
  const hadFactory=saved.stickers?.some(isFactoryGem)
  const migrated:Style={...saved,defaults:DEFAULTS_VERSION}
  // v6: the default layout was taken from the owner's own saved arrangement, so their loose (non-"factory-") copies of those exact gems are
  // now part of the defaults. Drop them, otherwise “Remove default gems” would leave them behind. Gems that differ from every default are kept.
  const withSide=(l:L,side:string)=>l.map(g=>({g,side}))
  const legacyList=device==='mp3'?withSide(legacyV6.mp3,'inside'):[...withSide(legacyV6.cover,'cover'),...withSide(legacyV6.inside,'inside')]
  const sameAsDefault=(s:Sticker)=>defaultGems(device).some(d=>d.type===s.type&&d.color===s.color&&d.side===(s.side??'inside')&&Math.abs(d.x-s.x)<.06&&Math.abs(d.y-s.y)<.06&&Math.abs((d.size??9)-(s.size??9))<.06)||legacyList.some(({g,side})=>g[0]===s.type&&g[1]===s.color&&side===(s.side??'inside')&&Math.abs(g[2]-s.x)<.06&&Math.abs(g[3]-s.y)<.06&&Math.abs(g[4]-(s.size??9))<.06)
  if(saved.stickers&&(saved.defaults??0)<6)migrated.stickers=saved.stickers.filter(s=>isFactoryGem(s)||!sameAsDefault(s))
  if(hadFactory&&(saved.defaults??0)<6){migrated.stickers=[...migrated.stickers.filter(s=>!isFactoryGem(s)),...defaultGems(device)];if(device==='phone'&&saved.bezel===undefined)migrated.bezel=false}
  // v9: a set of factory gems (phone inside / MP3) is replaced by the current layout ONLY if it is still exactly one of the earlier defaults (v6, v7, v8) in
  // either its original form or its retired-type-mapped form (earlier versions saved the mapped copy), i.e. the user never moved or removed any of it.
  // Customised sets stay exactly as the user left them. All three defaults are the layout traced from the owner's approved reference image.
  const mapG=(g:L[number]):L[number]=>{const m=retiredTo({id:'',type:g[0] as Shape,color:g[1],x:g[2],y:g[3],size:g[4]});return [m.type,g[1],g[2],g[3],m.size??g[4],g[5]??0] as unknown as L[number]}
  const sets:{side:'cover'|'inside',prefix:string,fresh:Sticker[],old:L[]}[]=device==='phone'
   ?[{side:'cover',prefix:'cover',fresh:phoneCoverGems,old:[legacyV6.cover,legacyV7.cover,legacyV8.cover,legacyV9.cover,legacyV10.cover,legacyV11.cover,legacyV13.cover,legacyV14.cover]},{side:'inside',prefix:'inside',fresh:phoneInsideGems,old:[legacyV6.inside,legacyV7.inside,legacyV8.inside,legacyV10.inside,legacyV11.inside,legacyV14.inside]}]
   :[{side:'inside',prefix:'mp3',fresh:playerGems,old:[legacyV6.mp3,legacyV7.mp3,legacyV8.mp3,legacyV9.mp3,legacyV10.mp3,legacyV11.mp3,legacyV12.mp3,legacyV15.mp3]}]
  for(const set of sets){
   const cur=(migrated.stickers??[]).filter(s=>(s.side??'inside')===set.side&&isFactoryGem(s)&&s.id.startsWith('factory-'+set.prefix))
   const near=(s:Sticker,g:L[number])=>s.type===g[0]&&s.color===g[1]&&Math.abs(s.x-g[2])<.06&&Math.abs(s.y-g[3])<.06&&Math.abs((s.size??9)-g[4])<.06
   const same=(list:L)=>cur.length===list.length&&list.every((g,i)=>cur.some(s=>s.id==='factory-'+set.prefix+i&&(near(s,g)||near(s,mapG(g)))))
   if(cur.length&&set.old.some(same))migrated.stickers=[...migrated.stickers.filter(s=>!cur.includes(s)),...set.fresh]
  }
  if(!saved.paint){migrated.paint=paint;migrated.baseline=paint}
  return migrated
 }
 return saved
}
// Retired materials are mapped to their faceted replacements everywhere (saved data, defaults, restore-defaults), keeping id, position, colour, rotation and layer order;
// only size is adjusted so the apparent size stays: 小圓鑽 -> 水鑽 (same size), 果凍圓點 / 珍珠 -> 水鑽 (domes only filled ~77 % of their box: size x0.8), 方鑽 -> 橢圓鑽 (x0.9).
const retiredTypes=['小圓鑽','方鑽','果凍圓點','珍珠']
const round1=(v:number)=>Math.round(v*10)/10
const retiredTo=(s:Sticker):Sticker=>s.type==='小圓鑽'?{...s,type:'水鑽'}:s.type==='果凍圓點'||s.type==='珍珠'?{...s,type:'水鑽',size:round1((s.size??8)*.8)}:s.type==='方鑽'?{...s,type:'橢圓鑽',size:round1((s.size??10)*.9)}:s
function read(device:Device):Style{
 const style=readRaw(device)
 const mapped:Style=style.stickers?.some(s=>retiredTypes.includes(s.type))?{...style,stickers:style.stickers.map(retiredTo)}:style
 // Persist the upgraded copy once (same content the user would see anyway), so stored data never keeps retired materials or an old defaults version.
 try{const key='mt.style.'+device,raw=localStorage.getItem(key);if(raw&&(mapped!==style||JSON.parse(raw).defaults!==DEFAULTS_VERSION))localStorage.setItem(key,JSON.stringify(mapped))}catch{/* storage unavailable: the mapping still applies in memory */}
 return mapped
}
const assets=import.meta.glob<string>('./gems/*.webp',{eager:true,query:'?url',import:'default'})
// Size slider range per shape (% of the device width). Only the hearts can be big; round gems go down to 3 (they replace the retired 小圓鑽).
// Size of a newly added gem: the heart is the focal piece, the rest are small (like the sticker sheets).
const defaultSize:Partial<Record<Shape,number>>={愛心:10,蝴蝶結:8,水鑽:6,橢圓鑽:6,水滴:5,馬眼鑽:5}
const halfHeight=(type:Shape)=>type==='水滴'?.7:type==='蝴蝶結'?.4:type==='橢圓鑽'||type==='馬眼鑽'?.5:type==='愛心'?.48:.5
const sizeRange=(type?:Shape):[number,number]=>type==='愛心'?[4,22]:type==='蝴蝶結'?[4,18]:[3,16]
const gemColors=['Light Pink','Hot Pink','Lilac','Deep Purple','Aqua','Sapphire','Silver','Champagne']
// Display names only: the Chinese type names above are the stored values inside saved decorations and must never change.
const gemName:Record<string,string>={水鑽:'Round',橢圓鑽:'Oval',愛心:'Heart',蝴蝶結:'Bow',水滴:'Drop',馬眼鑽:'Marquise'}
const chips=['#ff82be','#e80f78','#a573fa','#7d23cd','#00c8cd','#196df5','#b9c8de','#fab219']
// Picker lists. Gyaru replaces the MP3 star (first slot) and the phone's bead bracelet. The retired star/beads art stays renderable
// (charmArt) so a decoration saved with them keeps working; it is shown as one extra, selected-only entry (see below).
const charmsFor=(phone:boolean):[string|undefined,string][]=>phone?[[undefined,'Drop Charm'],['cherry','Cherry'],['bear','Bear'],['gyaru','Gyaru']]:[['gyaru','Gyaru'],['cherry','Cherry'],['bear','Bear'],['beads','Beaded Strap']]
function charmArt(kind:string|undefined,phone:boolean){return assets['./gems/'+kind+'.webp']??(phone?assets['./gems/charm-drop.webp']:material('star.png'))}
function StickerArt({type,color}:{type:Shape,color?:number}){
 if(type==='花朵')return <span className="decoFlower">{[0,1,2,3,4].map(i=><i key={i} style={{transform:'rotate('+i*72+'deg)'}}><StickerArt type="水滴" color={color}/></i>)}<StickerArt type="水鑽" color={7}/></span>
 const key={水鑽:'round',小圓鑽:'round',愛心:'heart',蝴蝶結:'bow',星星:'star',水滴:'drop',橢圓鑽:'oval',馬眼鑽:'marquise',方鑽:'oval',果凍圓點:'round',珍珠:'round'}[type]
 return <img draggable={false} alt="" className="part" src={assets['./gems/'+key+'-'+color+'.webp']??material(key+(type==='星星'?'.png':'.webp'))}/>
}
export function Dress({device,editing,close,themes,settings,lidOpen,toggleLid}:{lidOpen:boolean,toggleLid:()=>void,settings:boolean,themes:ThemeEditor,device:Device,editing:boolean,close:()=>void}){
 const [saved,S]=useState(()=>read(device)),[draft,D]=useState(saved),[history,H]=useState<{style:Style,background:ThemeEditor["draft"]}[]>([]),[selected,select]=useState(''),[error,E]=useState(''),[host,hostSet]=useState<Element|null>(null),[lid,lidSet]=useState<Element|null>(null)
 const [tab,T]=useState<'Colors'|'Stickers'|'Charms'|'Wallpapers'>('Colors')
 useLayoutEffect(()=>{if(editing)T(settings?'Wallpapers':'Stickers')},[editing,settings])
 const [shape,shapeTo]=useState<Shape>('愛心'),[color,colorTo]=useState(1)
 const chosen=draft.stickers.find(s=>s.id===selected)
 const drag=useRef(false)
 function checkpoint(){H(old=>[...old.slice(-49),{style:draft,background:themes.draft}])}
 function selectSticker(s:Sticker){select(s.id);if((designs as readonly string[]).includes(s.type))shapeTo(s.type);colorTo(s.color??1);T('Stickers')}
 const style=editing?draft:saved,phone=device==='phone'
 useLayoutEffect(()=>{hostSet(document.querySelector(phone?'.insideSide':'.pocket'));lidSet(phone?document.querySelector('.handset .lid'):null)},[phone])
 useLayoutEffect(()=>{const root=document.querySelector<HTMLElement>(phone?'.handset':'.pocket');if(root)root.dataset.tint=String(style.hue);root?.style.setProperty('--shell-tone',style.hue+'deg');root?.style.setProperty('--dial-tone',style.ring+'deg');root?.style.setProperty('--bezel-gems',style.bezel===false?'none':'inline')},[phone,style])
 useLayoutEffect(()=>{
  if(!editing)return
  const off=(e:PointerEvent)=>{if(!(e.target as Element).closest('.sticker,.rotHandle'))select('')}
  const els=[host,lid].filter(Boolean) as Element[]
  els.forEach(el=>el.addEventListener('pointerdown',off as EventListener))
  return ()=>els.forEach(el=>el.removeEventListener('pointerdown',off as EventListener))
 },[editing,host,lid])
 useLayoutEffect(()=>{
  if(!editing||!host)return
  const root=phone?host.closest('.handset'):host
  const controls=root?.querySelectorAll<HTMLElement>('.keybed,.lcd,.scrollRing,.photoWell')
  controls?.forEach(el=>{el.inert=true})
  return ()=>controls?.forEach(el=>{el.inert=false})
 },[host,editing,phone])
 useLayoutEffect(()=>{
  const root=document.querySelector<HTMLElement>(phone?'.handset':'.pocket')
  if(!root)return
  root.toggleAttribute('data-painted',!!style.paint)
  root.toggleAttribute('data-silver',style.paint?.shell?.toUpperCase()==='#C2C7CF')
  root.toggleAttribute('data-silver-panel',['#9AA2AB','#C2C7CF'].includes(style.paint?.panel?.toUpperCase()??''))
  for(const [part,value] of Object.entries(style.paint??{})){
   root.style.setProperty('--part-'+part,value)
   root.style.setProperty('--text-'+part,ink(value))
  }
 },[phone,style.paint,host])
 const baseline=draft.baseline===undefined?saved.paint:draft.baseline??undefined
 const colorChanged=JSON.stringify(baseline)!==JSON.stringify(draft.paint)
 function undo(){
  if(tab==='Colors'){D({...draft,paint:baseline});return}
  const last=history[history.length-1]
  D({...last.style,paint:draft.paint,baseline:draft.baseline});themes.update(last.background)
  select('');H(history.slice(0,-1))
 }
 function change(next:Style){checkpoint();D(next)}
 function finish(save:boolean){if(save){try{localStorage.setItem('mt.style.'+device,JSON.stringify(draft));themes.finish(true);S(draft)}catch{E('Could not save your customization');return}}else {D(saved);themes.finish(false)};H([]);select('');close()}

 function place(type:Shape){const side=phone&&!lidOpen?'cover':'inside',size=defaultSize[type]??6,{x,y}=freeSpot(size,side);const s:Sticker={id:crypto.randomUUID(),type,color,size,x,y,side};change({...draft,stickers:[...draft.stickers,s]});select(s.id)}
 function valid(x:number,y:number,side?:string){if(x<2||x>98||y<2||y>98)return false
  if(phone&&side==='cover')return !(x>29&&x<71&&y>41&&y<59)
  return phone? !(x>8&&x<92&&y>21&&y<89):!(x>8&&x<92&&y>4&&y<50.5)&&Math.hypot(x-50,(y-71)*1.84)>36}
 // New gems: scan the surface for the spot that is allowed by valid() for the WHOLE gem (so it never sits under the LCD / photo / dial / keys),
 // preferring the spot farthest from gems already on that side (so consecutive additions spread out instead of stacking).
 function freeSpot(size:number,side:'cover'|'inside'){
  const r=((side==='cover'?lid:host)?.querySelector(':scope > .stickers')??(side==='cover'?lid:host))?.getBoundingClientRect()
  const asp=r&&r.width&&r.height?r.width/r.height:.55            // layer width/height: converts a vertical % into width-% units
  const ring=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]]
  const fits=(x:number,y:number,k:number)=>{const hw=size/2*k*1.15,hh=hw*asp;return x-hw>=0&&x+hw<=100&&y-hh>=0&&y+hh<=100&&ring.every(([a,b])=>valid(x+a*hw,y+b*hh,side))}
  const others=draft.stickers.filter(s=>(s.side??'inside')===side)
  for(const k of [1,0]){   // whole gem inside the allowed area; if the area is too crowded/narrow, at least its centre
   let best=-1e9,bx=0,by=0
   for(let y=3;y<=97;y+=2)for(let x=3;x<=97;x+=2){
    if(!fits(x,y,k))continue
    let m=6;for(const o of others)m=Math.min(m,Math.hypot(x-o.x,(y-o.y)/asp)-(size+(o.size??9))/2*.8)
    m-=0.02*Math.hypot(x-50,y-50)+(x<7||x>93||y<7||y>93?3:0)   // gentle pull to the middle, and keep off the rounded corners / outer edge
    if(m>best){best=m;bx=x;by=y}
   }
   if(best>-1e9)return {x:bx,y:by}
  }
  return {x:50,y:phone?(side==='cover'?20:8):97}
 }
 const turn=useRef(false)
 function rotateTo(id:string,deg:number){D(v=>({...v,stickers:v.stickers.map(p=>p.id===id?{...p,rot:deg}:p)}))}
 const layer=(side:'cover'|'inside',cls:string)=><div className={'stickers '+cls+(editing?' editing':'')}>{style.stickers.filter(s=>(s.side??'inside')===side).map(s=><Fragment key={s.id}><button disabled={!editing} className={'sticker '+(editing&&selected===s.id?'chosen':'')} aria-label={gemName[s.type]??s.type} style={{width:(s.size??9)+'%',left:s.x+'%',top:s.y+'%',...(s.rot?{transform:'translate(-50%,-50%) rotate('+s.rot+'deg)'}:{})}} onClick={()=>selectSticker(s)} onPointerDown={e=>{selectSticker(s);drag.current=false;e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.parentElement!.getBoundingClientRect(),x=100*(e.clientX-r.left)/r.width,y=100*(e.clientY-r.top)/r.height;if(valid(x,y,s.side)){if(!drag.current){checkpoint();drag.current=true}D(v=>({...v,stickers:v.stickers.map(p=>p.id===s.id?{...p,x,y}:p)}))}}}><StickerArt type={s.type} color={s.color}/></button>
  {editing&&selected===s.id&&<span className="rotHandle" style={{width:(s.size??9)+'%',left:s.x+'%',top:s.y+'%',transform:'translate(-50%,-50%) rotate('+(s.rot??0)+'deg)',['--hh' as string]:halfHeight(s.type)} as React.CSSProperties}>
   <i className="rotKnob" role="slider" aria-label="Rotation angle" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(((s.rot??0)%360+360)%360)}
    onPointerDown={e=>{e.stopPropagation();e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);checkpoint();turn.current=true}}
    onPointerMove={e=>{if(!turn.current||!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.parentElement!.getBoundingClientRect(),a=Math.atan2(e.clientY-(r.top+r.height/2),e.clientX-(r.left+r.width/2))*180/Math.PI+90;rotateTo(s.id,Math.round(((a%360)+360)%360))}}
    onPointerUp={()=>{turn.current=false}} onPointerCancel={()=>{turn.current=false}}/>
  </span>}</Fragment>)}</div>
 return <>{style.paint&&<MaterialFilters paint={style.paint}/>} {host&&createPortal(layer('inside',''),host)}{lid&&createPortal(layer('cover','coverLayer'),lid)}
 {style.charm&&host&&createPortal(<span className={'tether '+(phone?'phoneTether':'playerTether')} data-kind={style.charmType??(phone?'amethyst':'star')} aria-hidden="true">
 <svg viewBox="0 0 40 78">{phone&&<path d="M39 3Q44 3 53 8M37 7Q43 6 51 10" fill="none" stroke="#483f46" strokeWidth="1.6"/>}<path d="M39 3Q34 3 32 7C17 14 9 38 8 60Q7 68 9 69Q15 65 21 44Q28 19 37 7" fill="none" stroke="#483f46" strokeWidth="1.6"/><path d="M38 4Q34 4 32 8C18 16 11 39 9 59" fill="none" stroke="#e8dce2" strokeWidth=".65"/><path d="m7 66 5 1-1 3-5-1z" fill="#705c67"/><ellipse cx="9" cy="72" rx="3.1" ry="4.6" fill="none" stroke="#645b65" strokeWidth="1.8"/><path d="M6.5 72q0-5 3.2-4" stroke="white" fill="none"/></svg><img src={charmArt(style.charmType,phone)} alt=""/></span>,phone?(style.charmType==='gyaru'&&!lidOpen?host.closest('.handset')!:host.closest('.handset')!.querySelector('.keys')!):host)}
 {editing&&<aside className="decoDrawer" aria-label="Customize drawer">
 <WindowTitle title="Customize" kind="bow" close={()=>finish(false)}/>{phone&&<button className="lidToggle" onClick={toggleLid}>{lidOpen?'Close phone (decorate the cover)':'Open phone (decorate the inside)'}</button>}<div className="drawerTabs">{(['Colors','Stickers','Charms','Wallpapers'] as const).map((name,i)=><button key={name} aria-pressed={tab===name} onClick={()=>T(name)}><span aria-hidden="true">{['◉','✧','♧','▧'][i]}</span>{name}</button>)}</div>
 <div className="drawerBody">{tab==='Wallpapers'&&<ThemePicker editor={{...themes,update:next=>{checkpoint();themes.update(next)}}} device={device}/>}
 {tab==='Colors'&&<ColorStudio device={device} paint={style.paint??legacyPaint(device,draft.hue,draft.ring)} apply={(paint,preset)=>D({...draft,paint,baseline:preset?paint:baseline??null})}/>}
 {tab==='Stickers'&&<fieldset><legend>✧ Choose a gem</legend><div className="gemTray">{designs.map(type=><button key={type} aria-label={gemName[type]} aria-pressed={shape===type} onClick={()=>{shapeTo(type);select('')}}><span className="fullPreview"><StickerArt type={type} color={shape===type&&chosen&&chosen.color===undefined?undefined:(shape===type&&chosen?chosen.color:color)}/></span>{gemName[type]}</button>)}</div>
 <div className="gemCaption"><b>✧ Gem color</b><small>{gemName[shape]} · {chosen&&chosen.color===undefined?'Original':gemColors[color]}</small></div><div className="gemPalette">{gemColors.map((name,i)=><button key={name} aria-label={name} aria-pressed={(chosen?chosen.color:color)===i} onClick={()=>{colorTo(i);if(chosen&&chosen.color!==i)change({...draft,stickers:draft.stickers.map(s=>s.id===selected?{...s,color:i}:s)})}}><i style={{backgroundColor:chips[i]}}/></button>)}</div>
 <button className="addGem" onClick={()=>place(shape)}>+ Add Gem</button>
 <button className="originalGems" onClick={()=>{
  const has=draft.stickers.some(isFactoryGem)
  change({...draft,stickers:has?draft.stickers.filter(s=>!isFactoryGem(s)):[...draft.stickers,...defaultGems(device)],...(phone?{bezel:false}:{})});select('')
 }}>{draft.stickers.some(isFactoryGem)?'Remove':'Restore'} default gems</button>
 </fieldset>}
 {tab==='Charms'&&<fieldset><legend>Charms</legend><div className="itemGrid">{charmsFor(phone).map(([k,name])=><button key={k??'default'} aria-pressed={draft.charm && draft.charmType===k} onClick={()=>change({...draft,charm:!(draft.charm&&draft.charmType===k),charmType:k})}><img className="part" src={charmArt(k,phone)} alt=""/>{name}</button>)}
 {draft.charm&&(phone?draft.charmType==='beads':!draft.charmType)&&<button aria-pressed="true" onClick={()=>change({...draft,charm:false})}><img className="part" src={charmArt(draft.charmType,phone)} alt=""/>{phone?'Beaded Strap (old)':'Star Charm (old)'}</button>}</div></fieldset>}
 {tab==='Stickers'&&selected&&<label className="sizeControl">Size <input aria-label="Gem size" type="range" min={sizeRange(chosen?.type)[0]} max={sizeRange(chosen?.type)[1]} value={draft.stickers.find(s=>s.id===selected)?.size??9} onChange={e=>change({...draft,stickers:draft.stickers.map(s=>s.id===selected?{...s,size:Number(e.target.value)}:s)})}/></label>}</div><footer><button disabled={!chosen} onClick={()=>{change({...draft,stickers:draft.stickers.filter(s=>s.id!==selected)});select('')}}>Remove</button><button disabled={tab==='Colors'?!colorChanged:!history.length} onClick={undo}>Undo</button><button onClick={()=>finish(false)}>Cancel</button><button className="commit" onClick={()=>finish(true)}>Save</button></footer>{error}</aside>}</>
}







