import {person,escape} from './person.mjs'
export const working=cfg=>!!cfg.dest||cfg.joined==='home'
export const logRoom=cfg=>cfg.flags?.log===false?null:cfg.dest||null
export const kyiv=t=>new Intl.DateTimeFormat('ru',{timeZone:'Europe/Kyiv',day:'2-digit',month:'2-digit',
 hour:'2-digit',minute:'2-digit'}).format(t)
export function identity(cfg,id,name){
 const label=name||cfg.ranks?.[id]?.name
 return person(id,label)+(label&&label!==String(id)?' · '+id:'')
}
export async function broken({db,j,tr},c){
 const k='broken:'+c,owner=db.cfg(c).owner||db.env.OWNER_ID
 if(!owner||Date.now()-db.get(k,0)<86400000)return
 db.set(k,Date.now())
 const text=tr('Потеряла доступ к журналу. Проверь мои права.','Немає доступу до журналу. Перевір мої права.',
 'I lost access to the log. Please check my permissions.')
 await db.start({id:-3000000000000-Math.abs(j.id),notifyOwner:+owner,text:(db.cfg(c).title||c)+' · '+text})
}
export async function journal(ctx,c,fn){
 const {db,valid}=ctx,cfg=db.cfg(c),d=logRoom(cfg)
 if(!d)return
 try{
   if(await valid(c,d,cfg.owner)&&logRoom(db.cfg(c))===d)return await fn(d)
 }catch(e){
   if(e.retry)throw e
   if(ctx.j.inFlight)delete ctx.j.inFlight
 }
 await broken(ctx,c)
}
export function entry(ctx,task,label,extra){
 const {db,tr,m,j}=ctx,{c,target,by,reason,reporters}=task,cfg=db.cfg(c)
 const who=by?identity(cfg,by,m.from?.first_name):tr('Ириска','Іриска','Iriska')
 j.stamp??=Date.now()
 return ['📒 '+label,tr('Кого','Кого','Member')+ ' · '+identity(cfg,target,task.name),
   tr('Кто','Хто','By')+ ' · '+who,reason&&reason!=='—'&&tr('За что','За що','Reason')+ ' · '+escape(reason.slice(0,500)),
   reporters&&tr('Жалоба от','Скарга від','Reported by')+ ' · '+reporters,
   extra&&escape(extra),j.gone&&tr('Сообщение уже удалено','Повідомлення вже видалено','Message already deleted'),
   tr('Когда','Коли','When')+ ' · '+kyiv(j.stamp)].filter(Boolean).join('\n')
}
