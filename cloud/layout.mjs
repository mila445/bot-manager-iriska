const short=new Map([
 ['Всем есть 18, включить','Всем есть 18 · да'],['Усім є 18, увімкнути','Усім є 18 · так'],['Everyone is 18+, turn on','All 18+ · confirm'],
 ['Да, сделать владельцем','Да, дать права'],['Так, зробити власником','Так, надати права'],['Yes, make owner','Yes, grant rights'],
 ['Головний адміністратор','Головний адмін'],['Главный администратор','Главный админ'],
 ['🔍 Заборонені слова','🔍 Заборона слів'],['🖼 Картинки профиля','🖼 Фото профиля'],
 ['Приветствие · не удалять','Приветствие · ∞'],['🧹 Очистка сообщений','🧹 Очистка']
])
export function compact(text){
 const s=short.get(text)||text
 return [...s].length<=18?s:[...s].slice(0,17).join('').trimEnd()+'…'
}
export const quote=s=>'<blockquote>'+s+'</blockquote>'
const tidy=s=>s.replace(/^[ \t]+|[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n').trim()
function html(text){
 const [first,...lines]=tidy(text).split('\n')
 if(!first)return text
 const title=first.includes('<b>')?first:'<b>'+first+'</b>'
 const body=lines.join('\n').trim()
 if(!body)return title
 if(!body.includes('<blockquote'))return title+'\n\n'+quote(body)
 return title+'\n\n'+body.replace(/<\/blockquote>\n+(?!$)/g,'</blockquote>\n\n')
}
// Keep Telegram's UTF-16 offsets for links, custom emoji and plain-text replies.
function plain(p){
 const i=p.text.indexOf('\n')
 if(i<0)return {...p,entities:[...(p.entities||[]),{type:'bold',offset:0,length:p.text.length}]}
 if(!i||p.text.length>=4096)return p
 const gap=p.text[i+1]==='\n'?0:1
 const text=p.text.slice(0,i)+'\n'.repeat(gap)+p.text.slice(i)
 const entities=(p.entities||[]).map(e=>e.offset>i?{...e,offset:e.offset+gap}:e)
 entities.push({type:'bold',offset:0,length:i})
 if(text.length>i+2)entities.push({type:'blockquote',offset:i+2,length:text.length-i-2})
 return {...p,text,entities}
}
export function layout(method,p,j){
 if(!['sendMessage','sendPhoto','editMessageText','editMessageCaption'].includes(method)||j.bookView||j.draft)return p
 if(p.reply_markup?.inline_keyboard){
   const rows=p.reply_markup.inline_keyboard.map(row=>row.map(b=>({...b,text:compact(b.text)})))
   p={...p,reply_markup:{...p.reply_markup,inline_keyboard:rows}}
 }
 if(j.ask?.kind==='about'||j.cmd?.cmd==='play'||j.cmd?.cmd==='greet'||j.cmd?.cmd==='post'||j.cmd?.cmd==='draft'||j.hit?.action?.startsWith('reply '))return p
 const field=p.caption?'caption':'text'
 if(!p[field])return p
 if(p.parse_mode==='HTML')return {...p,[field]:html(p[field])}
 if(field==='text'&&!p.parse_mode)return plain(p)
 return p
}
