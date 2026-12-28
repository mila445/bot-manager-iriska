import {threshold} from './access.mjs'
import {working,journal} from './journal.mjs'
import {enabled} from './features.mjs'
import {rank} from './ranks.mjs'
import {say} from './voice.mjs'
const now=()=>Math.floor(Date.now()/1000)
const kinds=['медиа|медіа|media','голосовые|голосові|voice','гифки|гіфки|gifs','стикеры|стікери|stickers','кружки|кружечки|circles']
export function cleanCommand(name){
 const m=name.match(/^(?:очистить|очистити|clear) (\S+)$/)
 if(!m)return
 const kind=kinds.findIndex(x=>x.split('|').includes(m[1]))
 if(kind>=0)return {cmd:'clean',kind,direct:true}
}
// Голый домен (site.ua) отмечает сам Телеграм в entities. Самим по точке угадывать нельзя: «ок.пошли».
export function blocked(m,cfg){
 if(m.forward_origin&&enabled(cfg,'forwards'))return 'forwards'
 if(enabled(cfg,'links')&&(
   /(?:https?:\/\/|tg:\/\/|www\.|(?:^|[^\p{L}\d])(?:t|telegram)\.me\/)/iu.test(m.text||m.caption||'')||
   [...(m.entities||[]),...(m.caption_entities||[])].some(x=>['url','text_link'].includes(x.type))||
   m.reply_markup?.inline_keyboard?.flat().some(x=>x.url||x.login_url||x.web_app)))return 'links'
}
export async function enforce({db,j,m,actor,chat,remove,member,call,send,tr}){
 const cfg=db.cfg(chat)
 if(!enabled(cfg,j.block)||rank(db,chat,actor,cfg)>=2)return
 if(m.sender_chat){
   if(m.sender_chat.id===chat||(await call('getChat',{chat_id:chat})).linked_chat_id===m.sender_chat.id)return
 }else if(['administrator','creator'].includes((await member(chat,actor)).status))return
 await remove(chat,[m.message_id])
 if(j.warnLink===undefined){
   const k='notice:'+chat
   j.warnLink=now()-db.get(k,0)>=30
   if(j.warnLink)db.set(k,now())
 }
 if(j.warnLink){j.ttl='notice';return send(say(db,j,j.block,tr))}
}
export async function remember(db,m){
 const kind=[m.photo||m.video,m.voice,m.animation,m.sticker,m.video_note].findIndex(Boolean)
 if(kind<0||m.edited)return
 const c=m.chat.id
 db.media??=new Map()
 if(!db.media.has(c))db.media.set(c,{rows:db.get('media:'+c,[]),dirty:0})
 const data=db.media.get(c),last=data.rows.at(-1)
 if(last&&last[0]===m.date&&last[1]===kind&&last[3]+1===m.message_id)last[3]++
 else data.rows.push([m.date,kind,m.message_id,m.message_id])
 if(++data.dirty===1){data.due=now()+60;await db.schedule(data.due)}
 if(data.dirty>=50)flushMedia(db,c)
}
export function flushMedia(db,c){
 const data=db.media.get(c)
 data.rows=data.rows.filter(x=>x[0]>now()-172800)
 db.set('media:'+c,data.rows);data.dirty=0
}
export async function clear(ctx,item,op){
 const {db,chat,actor,cmd,tr,card,remove,send,ack,j,valid}=ctx
 const cfg=db.cfg(chat)
 if(rank(db,chat,actor,cfg)<threshold(cfg,'clean')||!enabled(cfg,'clean')||!working(cfg))return item?ack('⛔'):undefined
 if(!item){
   const rows=(db.media?.get(chat)?.rows||db.get('media:'+chat,[])).filter(x=>x[0]>now()-172800&&x[1]===cmd.kind)
   const n=rows.reduce((a,x)=>a+x[3]-x[2]+1,0)
   const text=tr('Нашла','Знайшла','Found')+' '+n+' · '+tr(...kinds[cmd.kind].split('|'))+'\n'+tr('Только то, что видела за 48 часов.',
     'Лише те, що бачила за 48 годин.','Only messages I saw in the last 48 hours.')+(n?' '+say(db,j,'clean',tr):'')
   if(!n)return send(text)
   return card(chat,text,{actor,rows},[[[tr('Удалить','Видалити','Delete'),'clear'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
 }
 const key='card:'+j.m.data.split(':')[1]
 if(op==='skip'){db.del(key);return ack('✓')}

 const current=db.get(key)
 if(!current||current.claim&&current.claim!==j.id||rank(db,chat,actor)<threshold(db.cfg(chat),'clean'))return ack('⛔')
 item.claim=j.id;db.set(key,item)
 await ack('✓')
 if(!j.ids){
   j.ids=[]
   for(const [t,,a,b] of item.rows)if(t>now()-172800)for(let id=a;id<=b;id++)j.ids.push(id)
 }
 await remove(chat,j.ids)
 const text=tr('Обработано','Опрацьовано','Processed')+' · '+j.ids.length+' · '+(j.m.from.first_name?j.m.from.first_name+' · ':'')+actor
 await journal(ctx,chat,d=>send(text,{},d));await send(text)
 db.del(key)
 const data=db.media?.get(chat)||{rows:db.get('media:'+chat,[])}
 const gone=new Set(j.ids)
 data.rows=data.rows.filter(x=>!gone.has(x[2])||!gone.has(x[3]))
 db.set('media:'+chat,data.rows)
}
