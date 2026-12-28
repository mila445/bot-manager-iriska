import {rank} from './ranks.mjs'
import {enabled,permitted} from './features.mjs'
import {working} from './journal.mjs'
export function bookCommand(text){
 const [head,...body]=text.split('\n')
 const m=head.trim().match(/^([+-])(?:правила|rules)(?: (ещ[её]|ще|more))?$/iu)
 if(!m)return
 if(m[1]==='-'&&(body.length||m[2]))return
 return {cmd:'rules',book:m[1]==='-'?'erase':m[2]?'append':'set',direct:true}
}
function part(m){
 const raw=m.text||m.caption||'',start=(raw.indexOf('\n')+1)||raw.length
 const entities=[]
 for(const e of m.entities||m.caption_entities||[]){
   const a=Math.max(e.offset,start),b=Math.min(raw.length,e.offset+e.length)
   if(b>a)entities.push({...e,offset:a-start,length:b-a})
 }
 return {text:raw.slice(start),entities,photos:m.photo?[m.photo.at(-1).file_id]:[]}
}
// Collect the owner's album even if the caption arrives last. No captions from
// unrelated albums are retained. A single scheduled job survives eviction.
export async function collect(db,id,m,cmd){
 const k='album:'+m.chat.id+':'+m.from.id+':'+m.media_group_id
 const x=db.get(k,{id,photos:{}})
 x.photos[m.message_id]=m.photo.at(-1).file_id
 if(cmd?.book){x.part=part(m);x.cmd=cmd}
 db.set(k,x)
 if(x.id!==id)return
 const stamp=Math.floor(Date.now()/1000)
 db.persist({id,album:k,m:{chat:m.chat,from:m.from,date:stamp,message_id:m.message_id,message_thread_id:m.message_thread_id}},3)
 await db.schedule(stamp+3)
}
export function parts(cfg){
 return cfg.rulebook|| (cfg.rulesText?[{text:'📋 '+cfg.rulesText,entities:[],photos:[]}]:[])
}
export async function show(ctx,book=parts(ctx.db.cfg(ctx.chat))){
 const {chat,m,call,send,j}=ctx
 j.bookView??=book
 for(const {text,entities,photos} of j.bookView){
   const data={chat_id:chat,message_thread_id:m.message_thread_id}
   const caption=text&&text.length<=1024?{caption:text,caption_entities:entities}:{}
   if(photos.length===1)await call('sendPhoto',{...data,photo:photos[0],...caption})
   if(photos.length>1)await call('sendMediaGroup',{...data,media:photos.map((media,i)=>({type:'photo',media,...(i?{}:caption)}))})
   if(text&&(!photos.length||!caption.caption))await send(text,{entities})
 }
}
export async function updateBook(ctx,item,op,k){
 const {db,j,m,actor,chat:c,tr,card,ack,send}=ctx,cfg=db.cfg(c)
 const album=j.album&&db.get(j.album)
 if(album)db.del(j.album)
 if(!working(cfg)||rank(db,c,actor,cfg)<6||!permitted(db,c,actor,{cmd:'rules'},cfg))return
 if(j.bookView)return show(ctx)
 if(item){
   db.del(k)
   if(op!=='erase'||item.version!==(cfg.bookVersion||0))return ack('⏳')
   delete cfg.rulesText;delete cfg.rulebook;cfg.bookVersion=j.id
   db.save(c,cfg)
   return ack(tr('Правила удалены','Правила видалено','Rules deleted'))
 }
 const cmd=j.album?album?.cmd:ctx.cmd
 if(!cmd)return
 if(cmd.book==='erase')return card(c,tr('Удалить все правила?','Видалити всі правила?','Delete all rules?'),
   {actor,eraseBook:true,version:cfg.bookVersion||0},
   [[[tr('Удалить','Видалити','Delete'),'erase'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
 const next=album?album.part:part(m)
 if(album)next.photos=Object.keys(album.photos).sort((a,b)=>a-b).slice(0,10).map(id=>album.photos[id])
 if(!next.text.trim()&&!next.photos.length)return send(tr('Напиши правила с новой строки.','Напиши правила з нового рядка.','Start the rules on a new line.'))
 const book=cmd.book==='append'?parts(cfg):[]
 if(book.length>=5)return send(tr('Уже есть пять частей.','Уже є п’ять частин.','Five parts already saved.'))
 book.push(next)
 db.save(c,{...cfg,rulebook:book,bookVersion:j.id,rulesText:book.map(x=>x.text).join('\n')})
 return show(ctx,book)
}
