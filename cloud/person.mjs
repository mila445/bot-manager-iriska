export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function person(id,name,quiet=false){
 const label=escape(name||id)
 const url=quiet?(/^\w{1,32}$/.test(quiet)&&quiet!==true?'https://t.me/'+quiet:''):/^[1-9]\d*$/.test(id)?'tg://user?id='+id:''
 return url?'<a href="'+url+'">'+label+'</a>':label
}
// Convert our own links to Telegram entities. Offsets use UTF-16 units.
export function linked(html){
 let text='',entities=[],last=0
 const decode=s=>s.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
 for(const m of html.matchAll(/<a href="([^"]+)">([^<]*)<\/a>/g)){
   text+=decode(html.slice(last,m.index))
   const label=decode(m[2])
   entities.push({type:'text_link',url:m[1],offset:text.length,length:label.length})
   text+=label;last=m.index+m[0].length
 }
 return {text:text+decode(html.slice(last)),entities}
}
