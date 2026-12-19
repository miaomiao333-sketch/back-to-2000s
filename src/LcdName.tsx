import {useLayoutEffect,useRef} from 'react'

// Rasterize locally so user-named folders can include CJK and other system glyphs offline.
export function LcdName({name,center=false}:{name:string,center?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
  const canvas=ref.current!
  function draw(){
   const width=Math.max(1,Math.floor(canvas.clientWidth*12/canvas.clientHeight))
   canvas.width=width
   canvas.height=12
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   if(!ctx)return
   ctx.fillStyle=getComputedStyle(canvas).color
   // English names are wider than the old Chinese ones: step the size down (11 -> 9 px) before cutting a name short.
   for(const size of [11,10,9]){ctx.font=size+'px "Microsoft JhengHei", monospace';if(ctx.measureText(name).width<=width)break}
   let text=name
   if(ctx.measureText(name).width>width){
    text=''
    for(const ch of name){
     if(ctx.measureText(text+ch+'…').width>width)break
     text+=ch
    }
    text+='…'
   }
   ctx.fillText(text,center?Math.max(0,Math.floor((width-ctx.measureText(text).width)/2)):0,10)
   const pixels=ctx.getImageData(0,0,width,12)
   for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=Math.round(pixels.data[i]/85)*85
   ctx.putImageData(pixels,0,0)
  }
  draw()
  const observer=new ResizeObserver(draw)
  observer.observe(canvas)
  return ()=>observer.disconnect()
 },[name,center])
 return <canvas className="lcdName" ref={ref} role="img" aria-label={name} title={name}/>
}
