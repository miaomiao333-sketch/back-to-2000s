type Motif='folder'|'photo'|'album'|'bow'
const patterns:Record<Motif,string[]>={
 folder:['................','.ooooo..........','.ohhhh o.........'.replace(' ',''),'.oppppoooooooo..','.opppppppppppo..','.oooooooooooooo.','.ohhhhhhhhhhhho.','.ohpppppppppppo.','.ohpppwpwpppppo.','.ohpppwwwpppppo.','.ohppppwppppppo.','.oppppppppppppo.','.oooooooooooooo.'],
 photo:['................','..ooooooooooooo.','..owwwwwwwwwwwo.','..owbbbbbbhw bwo.'.replace(' ',''),'..owbbbbbwhwbwo.','..owbbbbbbhb bwo.'.replace(' ',''),'..owbbgbbbbb bwo.'.replace(' ',''),'..owbgggbbggbwo.','..owgggggggggwo.','..owwwwwwwwwwwo.','..owwwwwwwwwwwo.','..ooooooooooooo.'],
 album:['................','..ooooooooooo...','.ohhhhhhhhhhho..','.oppohhhhhhhpo..','.oppowwwwwwwpo..','.oppoowowowwpo..','.oppowooowwwpo..','.oppowwowwwwpo..','.oppoppppppppo..','.ooooooooooooo..','.owwwwwwwwwwwo..','..oooooooooooo..'],
 bow:['................','.ooo........ooo.','.ohho......ohho.','.ohppo.oo.oppho.','.ohpppohoopppho.','..opppohhopppo..','...oooopp oooo...'.replace(' ',''),'.....ooppoo.....','....oppooppo....','...oppo..oppo...','..oooo....oooo..']
}
const colors:Record<string,string>={o:'#893e70',h:'#ffd6ec',p:'#ea81b6',w:'#fff8ee',b:'#b2c8ea',g:'#859a85'}
export function PixelArt({kind}:{kind:Motif}){
 return <svg className="winPixel" viewBox="0 0 16 14" aria-hidden="true" shapeRendering="crispEdges">{patterns[kind].flatMap((row,y)=>Array.from(row,(c,x)=>colors[c]&&<rect key={y*20+x} x={x} y={y} width="1" height="1" fill={colors[c]}/>))}</svg>
}
export function WindowTitle({title,kind,close,disabled}:{title:string,kind:Motif,close:()=>void,disabled?:boolean}){
 return <h2 className="winTitle"><PixelArt kind={kind}/><span>{title}</span><button type="button" aria-label="Close" disabled={disabled} onClick={close}><svg aria-hidden="true" viewBox="0 0 9 9" shapeRendering="crispEdges"><path fill="currentColor" d="m1 0 3.5 3.5L8 0l1 1-3.5 3.5L9 8 8 9 4.5 5.5 1 9 0 8l3.5-3.5L0 1z"/></svg></button></h2>
}
