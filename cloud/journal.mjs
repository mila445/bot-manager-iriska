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
   if(await valid(c,d,cfg.owner)&&logRoom(db.cfg(c))===d){
     const j=ctx.j
     j.logSource=c
     if(sources(db,d).length>1){
       const lock=db.get('writing:'+d)
       if(lock&&lock!==j.id&&db.exec('SELECT id FROM jobs WHERE id=?',lock).length)throw {retry:2}
       if(!j.logLock){db.set('writing:'+d,j.id);j.logLock=d;db.persist(j)}
     }
     return await fn(d)
   }
 }catch(e){
   if(e.retry)throw e
   if(ctx.j.inFlight)delete ctx.j.inFlight
 }
 await broken(ctx,c)
}
export function muteEnd(j,tr,full=false){
 if(j.forever)return tr('навсегда, пока не снимут','назавжди, доки не знімуть','indefinitely, until lifted')
 const stamp=kyiv(j.until*1000)
 return full?stamp:tr('до ','до ','until ')+(stamp.slice(0,5)===kyiv(Date.now()).slice(0,5)?stamp.slice(-5):stamp)
}
export function entry(ctx,task,label,extra){
 const {db,tr,m,j}=ctx,{c,target,by,reason,reporters}=task,cfg=db.cfg(c)
 const who=by?identity(cfg,by,m.from?.first_name):tr('Ириска','Іриска','Iriska')
 j.stamp??=Date.now()
 return ['📒 '+label,tr('Кого','Кого','Member')+ ' · '+identity(cfg,target,task.name),
   tr('Кто','Хто','By')+ ' · '+who,j.muted&&tr('До','До','Until')+' · '+muteEnd(j,tr,true),
   tr('За что','За що','Reason')+' · '+(reason&&reason!=='—'?escape(reason.slice(0,500)):tr('не указана','не вказано','not specified')),
   reporters&&tr('Жалоба от','Скарга від','Reported by')+ ' · '+reporters,
   extra&&escape(extra),j.gone&&tr('Сообщение уже удалено','Повідомлення вже видалено','Message already deleted'),
   tr('Когда','Коли','When')+ ' · '+kyiv(j.stamp)].filter(Boolean).join('\n')
}

export function sources(db,d){
 const old=db.get('dest:'+d)
 return Array.isArray(old)?old:old?[old]:[]
}
export function bind(db,c,d){
 const old=db.cfg(c).dest
 if(old&&old!==d){
   const rest=sources(db,old).filter(x=>x!==c)
   if(rest.length)db.set('dest:'+old,rest)
   else db.del('dest:'+old)
 }
 if(d){
   const room=db.cfg(d)
   if(room.joined){
     delete room.joined;db.save(d,room)
     const wizard='wizard:'+db.cfg(c).owner
     if(db.get(wizard)?.c===d)db.del(wizard)
   }
   db.set('dest:'+d,[...new Set([...sources(db,d),c])])
 }
}
export function moveLog(db,c,next){
 const d=db.cfg(c).dest,list=sources(db,c)
 if(d)db.set('dest:'+d,sources(db,d).map(x=>x===c?next:x))
 if(list.length){db.set('dest:'+next,list);db.del('dest:'+c)}
}
export async function linkProblem(db,c,d,actor,valid,tr){
 if(c===d||sources(db,c).length||db.cfg(d).dest||db.cfg(d).owner&&db.cfg(d).owner!==actor)return tr('Для журнала нужна отдельная группа без своего журнала.','Потрібна окрема група без власного журналу.','Choose a separate group without its own log.')
 if(sources(db,d).some(x=>x!==c&&db.cfg(x).owner!==actor))return tr('Журнал занят чатом другого владельца.','Журнал належить чату іншого власника.','Another owner uses this log.')
 try{
   if(await valid(c,d,actor,true))return
   return tr('Выбери закрытую группу, где ты владелец.','Обери приватну групу, де ти власник.','Choose a private group you own.')
 }catch(e){
   if(!e.permanent)throw e
   return e.explanation||tr('Добавь Ириску в группу журнала.','Додай Іриску до групи журналу.','Add Iriska to the log group.')
 }
}
export function roomName(db,c,d){
 const title=id=>[...String(db.cfg(id).title||id).replace(/[\r\n]/g,' ')].slice(0,40).join('')
 const name=title(c)
 return name+(sources(db,d).some(id=>id!==c&&title(id)===name)?' · '+String(c).slice(-4):'')
}
export function origin(db,j,p){
 const c=j.logSource,d=p.chat_id
 if(!c||!p.text||d!==logRoom(db.cfg(c))||sources(db,d).length<2||j.wave)return p
 const name=roomName(db,c,d),line='\n💬 '+(p.parse_mode==='HTML'?escape(name):name)
 const i=p.text.indexOf('\n'),at=i<0?p.text.length:i
 return {...p,text:p.text.slice(0,at)+line+p.text.slice(at),entities:p.entities?.map(x=>x.offset>=at?{...x,offset:x.offset+line.length}:x)}
}

// Keep the evidence and its note together. Only standalone notes can share a digest.
export async function bufferNote(db,j,params,slot){
 const c=j.logSource,d=params.chat_id
 if(!c||j.digest||j.minor||j.alert||params.reply_markup||params.parse_mode||!params.text||
    logRoom(db.cfg(c))!==d||sources(db,d).length<2||
    Object.keys(j.calls).some(k=>k.startsWith(d+':forward'))||
    db.get('sent:'+d,[]).filter(t=>Date.now()-t<60000).length<16)return false
 const key='digest:'+c
 let batch=db.get(key)
 if(!batch||batch.d!==d||batch.text.length+params.text.length>3700){
   const id=-7300000000000-Math.abs(j.id%100000000000)*10-Number(slot.split(':').at(-1))
   batch={id,d,text:''}
 }
 batch.text+=(batch.text?'\n\n':'')+params.text
 db.set(key,batch)
 db.persist({id:batch.id,digest:batch,started:true,m:{chat:{id:c},date:Math.floor(Date.now()/1000),from:{id:0}}},3)
 j.calls[slot]=true;db.persist(j)
 await db.schedule(Math.floor(Date.now()/1000)+3)
 return true
}
export async function flushNotes(ctx){
 const {db,j,chat,send}=ctx,key='digest:'+chat
 if(db.get(key)?.id===j.id)db.del(key)
 if(logRoom(db.cfg(chat))===j.digest.d)return journal(ctx,chat,d=>send(j.digest.text,{},d))
}
