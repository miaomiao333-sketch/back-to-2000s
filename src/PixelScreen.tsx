const letters:Record<string,string[]>={m:['00000','11010','10101','10101','10101','10101'],e:['0000','0110','1001','1111','1000','0111']}
Object.assign(letters,{c:['0000','0111','1000','1000','1000','0111'],l:['110','010','010','010','010','111'],i:['1','0','1','1','1','1'],k:['1000','1001','1010','1100','1010','1001']})
export function PixelTitle({word='meme'}:{word?:string}){
 let x=0
 const pixels=[...word].flatMap((letter,index)=>{
   const rows=letters[letter],start=x
   x+=rows[0].length+1
   return rows.flatMap((row,y)=>[...row].map((bit,col)=>bit==='1'?<rect key={index+'-'+y+'-'+col} x={start+col} y={y} width="1" height="1"/>:null))
 })
 return <svg width={x*2} height="12" viewBox={`0 0 ${x} 6`} fill="currentColor" shapeRendering="crispEdges" role="img" aria-label={word}><title>{word}</title>{pixels}</svg>
}
export function PixelFolder({color,label}:{color:string,label:string}){
 return <svg className="pixelFolder" viewBox="0 0 32 24" aria-hidden="true"><g shapeRendering="crispEdges">
 <path d="M1 3h10v1h2v2h16v1h2v14h-1v1H1z" fill="#917b87"/>
 <path d="M2 4h8v2h3v1h16v1H2z" fill="#f9ecf2"/>
 <path d="M2 8h28v13H2z" fill={color}/><path d="M2 8h27v1H3v11H2z" fill="#fff1f7"/><path d="M3 20h26v-9h1v11H3z" fill="#baa0ae"/>
 </g><text x="16" y="18" textAnchor="middle" fontSize="11" fontWeight="600" fill="#483744">{label}</text></svg>
}

