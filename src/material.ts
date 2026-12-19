const sources=import.meta.glob<string>('./media/*',{eager:true,query:'?url',import:'default'})
export function material(file:string){return sources['./media/'+file]}
