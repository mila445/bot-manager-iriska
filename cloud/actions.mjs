import {profile,pictures} from './profile.mjs'
import {record} from './activity.mjs'
import {listText,beginWarning,changeWarning,completeWarning,warningText,warningCard,warningButton} from './warnings.mjs'
import {respond,rememberWriter} from './ask.mjs'
import {callStaff,decide} from './calls.mjs'
import {working,logRoom,journal,entry} from './journal.mjs'
import {posts} from './posts.mjs'
import {fight,sanction,undoFight} from './fights.mjs'
import {sticker} from './stickers.mjs'
import {top,discount} from './top.mjs'
import {report} from './reports.mjs'
import {clear,enforce} from './clean.mjs'
import {wizard,welcome,greeting} from './welcome.mjs'
import {menu} from './menu.mjs'
import {say} from './voice.mjs'
import {creator,rank,allowed,assign,roster,rights} from './ranks.mjs'
import {updates} from './features.mjs'
import {duration,mods,config,trigger,norm,key} from './rules.mjs'
import {rp,labels,local,helpText} from './catalog.mjs'
import {proposed} from './ai.mjs'
import {payment} from './payment.mjs'
const now=()=>Math.floor(Date.now()/1000)
const button=(text,callback_data)=>({text,callback_data})
const keyboard=(...inline_keyboard)=>({reply_markup:{inline_keyboard}})
const choose=(lang,ru,uk,en)=>lang==='uk'?uk:lang==='en'?en:ru
const present=a=>a.status==='member'||a.status==='restricted'&&a.is_member
const safe=n=>Number.isSafeInteger(+n)&&+n>0
const names=Object.values(labels)
const actions={mute:['Мут','Мут','Mute'],warn:['Варн','Попередження','Warning'],kick:['Кик','Кік','Kick'],ban:['Бан','Бан','Ban'],delete:['Удаление','Видалення','Deletion'],unwarn:['Пред снят','Пред знято','Warning removed'],unmute:['Размут','Мут знято','Unmuted'],unban:['Разбан','Бан знято','Unbanned']}
function api(db,j){
 const indexes={}
 j.calls??={}
 return async(method,params)=>{
   const read=method.startsWith('get'),kind=params.chat_id+':'+method
   const slot=read?'':kind+':'+(indexes[kind]=(indexes[kind]||0)+1)
   if(slot&&Object.hasOwn(j.calls,slot))return j.calls[slot]
   if(['sendMessage','forwardMessage','forwardMessages','sendSticker','sendPhoto','sendVideo'].includes(method))db.gate(params.chat_id)
   if(!read){j.inFlight=method;db.persist(j)}
   const r=await db.tg(method,params)
   delete j.inFlight
   if(!r.ok){
     if(r.error_code===429)throw {retry:Math.max(1,r.parameters?.retry_after||1)}
     console.warn(method,r.error_code,String(r.description||'').replaceAll(db.env.BOT_TOKEN||'\0','***').replace(/\d+:[\w-]{12,}/g,'***').slice(0,160))
     if(method==='answerCallbackQuery'||method==='forwardMessage'&&r.error_code===400){j.calls[slot]=false;db.persist(j);return false}
     throw {permanent:r.error_code<500,code:r.error_code}
   }
   if(!read){
     j.calls[slot]=r.result?.message_id?{message_id:r.result.message_id}:r.result??true
     db.persist(j)
     if(method==='editMessageText'&&params.chat_id<0)await db.refreshMenu(params.chat_id,params.message_id)
     if(['sendMessage','sendSticker','sendPhoto'].includes(method)&&params.chat_id===j.m?.chat.id&&params.chat_id<0){
       const kind=j.ttl||(j.type==='talk'?'talk':j.cmd?.cmd==='play'?'play':mods.includes(j.cmd?.cmd)?'penalty':params.reply_markup?'menu':'reply')
       if(kind!=='keep')await db.track(params.chat_id,kind,[r.result.message_id,(j.cmd||j.type==='talk')&&!j.m.query?j.m.message_id:null],j.m.date)
     }
   }
   return r.result
 }
}
export async function execute(db,j){
 const call=api(db,j),m=j.m||{},env=db.env
 if(j.expiry){
   const group=db.cfg(j.expiry)
   if(env.BILLING!=='1'||!env.SUPPORT||!group.dest||group.free||j.end!==Math.max(group.trial||0,group.end||0))return
   return call('sendMessage',{chat_id:j.expiry,text:(j.end>now()?'⏳ Доступ заканчивается '+new Date(j.end*1000).toISOString():'Доступ приостановлен')+' · Подписка · 250 ⭐ / 30 дней'})
 }
 if(j.notifyOwner)return call('sendMessage',{chat_id:j.notifyOwner,text:j.text})
 if(j.notice)return call('sendMessage',{chat_id:Number(env.OWNER_ID),text:'🍬 Ириска · оценка расхода UTC · '+j.notice})
 if(j.checkout||m.successful_payment||m.refunded_payment)return payment(db,j,call)
 const chat=m.chat.id,actor=m.from?.id,mid=m.message_id,uid=m.sender_chat?.id||actor
 const priv=m.chat.type==='private'&&chat===actor&&!m.via_bot&&!m.forward_origin
 const developer=priv&&String(actor)===String(env.OWNER_ID)
 const cfg=db.cfg(chat),cmd=j.cmd||{},lang=cfg.lang||db.get('lang:'+actor,'ru')
 const tr=(...args)=>choose(lang,...args)
 const member=(c,u)=>call('getChatMember',{chat_id:c,user_id:u})
 const owner=async(c=chat,u=actor)=>(await member(c,u)).status==='creator'
 const valid=async(c,d,o)=>{
   const invited=creator(db,o)&&db.cfg(c).joined==='home'
   if(!o||!d||c===d||!invited&&!await owner(c,o))return false
   const info=await call('getChat',{chat_id:d})
   return ['group','supergroup'].includes(info.type)&&!info.username&&await owner(d,o)
 }
 const send=(text,extra={},c=chat)=>call('sendMessage',{chat_id:c,text,link_preview_options:{is_disabled:true},
    ...(c===chat&&m.message_thread_id?{message_thread_id:m.message_thread_id}:{}),...extra})
 if(j.url&&developer){
   await call('setWebhook',{url:j.url,allowed_updates:updates,secret_token:env.WEBHOOK_SECRET,drop_pending_updates:false})
   return send(tr('Связь обновлена','Зв’язок оновлено','Connection refreshed'))
 }
 const ack=text=>call('answerCallbackQuery',{callback_query_id:m.query,text})
 const card=async(c,text,body,options,ttl=60,extra={})=>{
   j.token??=crypto.randomUUID().replaceAll('-','')
   const rows=options.map(row=>row.map(([label,op])=>button(label,'c:'+j.token+':'+op)))
   if(body.staff)body.markup=keyboard(...rows).reply_markup
   const r=await send(text,{...keyboard(...rows),...extra},c)
   if(body.staff)await db.track(c,ttl===60?'result':'staff',[r.message_id])
   db.set('card:'+j.token,{...body,room:c,card:r.message_id,expires:now()+ttl,allowed:options.flat().map(x=>x[1])})
 }
 const forward=(c,d,id)=>call("forwardMessage",{chat_id:d,from_chat_id:c,message_id:id})
 const ctx={db,j,m,actor,chat,send,call,ack,env,cmd,tr,member,card,remove,moderate,valid,review,lang}
 if(j.ask)return respond(ctx)
 if(priv&&cmd.cmd==='picture'){
   const pics=await pictures(ctx,'upload')
   return send('🖼 '+pics.ids.length+'/10')
 }
 if(priv&&(j.draft||cmd.cmd==='draft'||m.data?.startsWith('p:')))return posts(ctx)
 if(j.vision||cmd.cmd==='stickerRule')return sticker(ctx)
 if(j.sanction)return sanction(ctx)
 if(j.type==='fight')return fight(ctx)
 if(cmd.cmd==='top')return top(ctx)
 if(j.report)return report(ctx)
 if(j.block)return enforce(ctx)
 if(cmd.cmd==='clean'&&chat<0)return clear(ctx)
 if(cmd.cmd==='home'||priv&&(m.data?.startsWith('w:')||m.chat_shared||['start','menu'].includes(cmd.cmd)&&db.get('wizard:'+actor)))return wizard(ctx)
 if(cmd.cmd==='greet'||m.data==='welcomeRules')return welcome(ctx)
 if(priv&&(['start','menu','keyboard'].includes(cmd.cmd)||m.data?.startsWith('m:')))return menu(ctx)
 if(priv&&cmd.cmd==='input'){
   const input=db.get('input:'+actor)
   if(!input||rank(db,input.c,actor)!==6)return
   const group=db.cfg(input.c)
   if(input.key==='welcome'){
     db.save(input.c,{...group,welcome:m.text.slice(0,500)});db.del('input:'+actor)
     return send(greeting(db.cfg(input.c),m.from.first_name||'👋',tr),{parse_mode:'HTML'})
   }
   if(input.key==='rules')return card(chat,'📋 '+m.text.slice(0,300),{actor,rules:m.text.slice(0,300),group:input.c,revision:group.revision||0},[[[tr('Сохранить','Зберегти','Save'),'save']]])
   if(input.key==='words'){
     const policy=config(group.policy||{},'trigger word | '+m.text.replaceAll('|','')+' | review')
     if(!policy)return send('⚠️')
     db.save(input.c,{...group,policy});db.del('input:'+actor);return send('✓')
   }
 }
 const level=rank(db,chat,actor,cfg)
 if(cmd.cmd==='away'){
   j.ttl='keep'
   try{await send(say(db,j,'away',tr))}catch(e){if(!e.permanent)throw e}
   return call('leaveChat',{chat_id:chat})
 }
 if(chat<0){
   if(cmd.cmd==='assign'){
     if(level<4)return
     const target=cmd.target||m.reply_to_message?.from?.id
     if(!target||m.reply_to_message?.from?.is_bot||m.reply_to_message?.sender_chat||cmd.down!==(cmd.n<rank(db,chat,target)))return
     const a=await member(chat,target)
     if(!present(a)&&!['administrator','creator'].includes(a.status)||a.user?.is_bot)return
     if(assign(db,chat,actor,target,cmd.n,j.name||a.user?.first_name))return send('🎖 '+target+' → '+cmd.n)
     return
   }
   if(cmd.cmd==='ranks')return send(roster(db,chat,tr).slice(0,4096),keyboard([button(tr('Что даёт ранг','Права рангу','Rank powers'),'powers')]))
   if(m.data==='powers')return ack(rights(tr))
   if(cmd.cmd==='resign'&&level)return card(chat,tr('Покинуть пост?','Залишити пост?','Resign?'),{actor,resign:true},[[[tr('Уйти','Піти','Resign'),'resign'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
   if(cmd.cmd==='restore'&&creator(db,actor)){db.save(chat,{...cfg,resigned:false});return send('🎖 6')}
 }
 async function remove(c,ids){
   const list=[...new Set(ids.filter(safe))]
   for(let i=0;i<list.length;i+=100){
     const batch=list.slice(i,i+100)
     await call('deleteMessages',{chat_id:c,message_ids:batch})
     if(j.hit||j.type==='mod')await discount(db,c,batch)
     const w=db.windows.get(c)||db.get('window:'+c)
     if(w?.rows){for(const x of w.rows)if(batch.includes(x.id))x.deleted=true;db.set('window:'+c,w)}
   }
 }
 async function moderate(task){
   const {c,target,id,by,reason='—',channel,manual,series,thread}=task
   const policy=db.cfg(c)
   let {op,seconds=0}=task
   const warning=['warn','unwarn','resetwarns'].includes(op)
   if(warning&&!beginWarning(ctx,task))return
   if(!working(policy)||!safe(target)&&!channel||channel&&target>=0)return
   if(env.BILLING==='1'&&env.SUPPORT&&!policy.free&&Math.max(policy.trial||0,policy.end||0)<=now())return
   if(by&&!await allowed(db,member,c,by,op,target))return
   if(j.batch){
     // После удаления повторяем только отчёт. До удаления проверяем права заново.
     const eligible=j.reportOnly?j.deleted:[]
     if(!j.reportOnly)for(const entry of j.batch){
       if(policy.policy?.except?.includes(entry.target))continue
       const a=await member(c,entry.target)
       if(present(a)&&!a.user?.is_bot)eligible.push(entry)
     }
     if(!eligible.length||!working(db.cfg(c)))return
     j.evidence??=eligible.map(x=>x.id).sort((a,b)=>a-b)
     await journal(ctx,c,d=>call('forwardMessages',{chat_id:d,from_chat_id:c,message_ids:j.evidence}))
     if(!working(db.cfg(c)))return
     j.deleted=eligible.filter(x=>j.evidence.includes(x.id))
     if(!j.deleted.length)return
     await remove(c,j.deleted.map(x=>x.id))
     j.reportOnly=true
     const note=tr(...actions.delete)+' × '+j.deleted.length+' · '+reason+'\n'+j.deleted.map(x=>x.target).join(', ')
     return journal(ctx,c,d=>send(note,{},d))
   }
   if(channel){
     if(!['delete','ban'].includes(op)||target===c||(await call('getChat',{chat_id:c})).linked_chat_id===target)return
   }else if(!j.applied){
     const a=await member(c,target)
     if(a.user?.is_bot)return
     if(['creator','administrator'].includes(a.status))return by?send(tr('Не могу наказать админа Telegram','Не можу покарати адміна Telegram','I can’t punish a Telegram admin')):undefined
     if(op==='ban'?!['member','restricted','left'].includes(a.status):
        op==='unban'?a.status!=='kicked':op==='unmute'?a.status!=='restricted':
        op!=='warns'&&!present(a))return
   }
   if(op==='warns')return send(listText(db,c,target,tr))
   if(op==='mute'&&(!Number.isInteger(seconds)||seconds<60||seconds>31536000))return
   if(!j.applied&&(!working(db.cfg(c))||by&&!await allowed(db,member,c,by,op,target)))return
   const undo=op.startsWith('un')||op==='resetwarns'
   if(!undo&&!task.logged&&id>0)await journal(ctx,c,async d=>{
     try{if(!await forward(c,d,id))j.gone=true}
     catch(e){
       if(e.code!==400)throw e
       j.gone=true
     }
   })
   if(!j.started&&!j.applied&&m.date&&now()-m.date>300)return
   j.started=true
   if(warning){
     const state=changeWarning(ctx,task)
     if(!state)return
     if(state.third&&!state.failed){
       op=state.policy.act
       seconds=op==='mute'?state.policy.minutes*60:0
     }
   }
   try{
     const p={chat_id:c,user_id:target}
     if(op==='mute'||op==='unmute'){
       const allowed=op==='unmute'
       const permissions=allowed?(await call('getChat',{chat_id:c})).permissions||{can_send_messages:true}:{can_send_messages:false}
       j.until??=now()+seconds
       if(!allowed&&j.until-now()<40&&!Object.keys(j.calls).some(k=>k.includes('restrictChatMember')))return
       await call('restrictChatMember',{...p,permissions,until_date:allowed?0:j.until})
     }else if(op==='ban'){
       if(channel)await call('banChatSenderChat',{chat_id:c,sender_chat_id:target})
       else{await call('banChatMember',p);rememberWriter(db,c,{id:target},true)}
     }else if(op==='kick'||op==='unban')await call('unbanChatMember',{...p,only_if_banned:op==='unban'})
     else if(op!=='delete'&&!warning)return
   }catch(e){
     if(!j.warning?.third||!e.permanent)throw e
     j.warning.failed=true
   }
   if(warning)completeWarning(ctx,task)
   record(db,j,c,target,op)
   j.applied=true;db.persist(j)
   const durationText=seconds?' · '+seconds/60+tr(' мин',' хв',' min'):''
   const info=warning&&warningText(ctx,task)
   const label=warning?info.label:tr(...actions[op])+durationText
   const text=entry(ctx,task,label,info.extra)
   if(warning){
     if(task.op==='warn'&&!j.warning.third)await warningCard(ctx,task,info.text)
     else await send(info.text,{},c)
   }else if(manual||undo||j.sanction){
     await send(label+' · '+(task.name||target)+' · '+reason.slice(0,500),thread?{message_thread_id:thread}:{},c)
   }
   if(!undo&&(manual||op==='delete'||op==='mute'||channel))await remove(c,series||[id])
   await journal(ctx,c,d=>{
     if(!j.sanction)return send(text,{},d)
     const wrong=tr('ИИ ошибся','ШІ помилився','AI was wrong')
     return card(d,text,{undoFight:{c,target,until:j.until}},[[[wrong,'undo']]],seconds)
   })
 }
 async function review(hit){
   const {action,reason,raid,series}=hit
   const channel=!!m.sender_chat,target=raid?0:uid
   if(j.batch)return moderate({c:chat,target,op:'delete',reason})
   if(!working(cfg))return
   if(channel&&(await call('getChat',{chat_id:chat})).linked_chat_id===uid)return
   if(target&&!channel&&!j.started){
     const a=await member(chat,uid)
     if(!present(a)||a.user?.is_bot)return
   }
   let [op,len]=action.split(' ')
   if(channel&&['warn','kick','mute'].includes(op))op='delete'
   if(j.quiet){
     if(['delete','mute'].includes(op)||channel&&op==='ban')await remove(chat,series||[mid])
     return
   }
   if(op==='reply')return send(action.slice(6))
   const task={c:chat,id:mid,target,channel,series,reason,thread:m.message_thread_id,revision:cfg.revision||0}
   if(op!=='review'&&!raid&&!m.has_protected_content&&!m.chat.has_protected_content)
     return moderate({...task,op,seconds:+len*60||0})
   const lang=cfg.lang||cfg.policy?.lang||db.get('lang:'+cfg.owner,'ru')
   return callStaff({...ctx,tr:(...args)=>choose(lang,...args)},{...task,name:m.from?.first_name})
 }
 if(m.migrate_to_chat_id){
   const next=m.migrate_to_chat_id
   if(!db.get('moved:'+chat)){
     for(const {k,v} of db.exec("SELECT k,v FROM state WHERE k LIKE 'chat:%' OR k LIKE ?",'warn:'+chat+':%')){
       let obj=JSON.parse(v)
       if(k.startsWith('warn:')){db.set(k.replace('warn:'+chat+':','warn:'+next+':'),obj);db.del(k)}
       else if(obj.dest===chat){obj.dest=next;db.set(k,obj)}
       else if(obj.policy?.room===chat){obj.policy.room=next;db.set(k,obj)}
     }
     if(cfg.dest)db.set('dest:'+cfg.dest,next)
     for(const {k,v} of db.exec("SELECT k,v FROM state WHERE k LIKE 'invoice:%' AND json_extract(v,'$.chat')=?",chat)){
       db.set(k,{...JSON.parse(v),chat:next})
     }
     db.exec("UPDATE receipts SET v=json_set(v,'$.chat',?) WHERE json_extract(v,'$.chat')=?",next,chat)
     if(db.get('dest:'+chat)){db.set('dest:'+next,db.get('dest:'+chat));db.del('dest:'+chat)}
     db.save(next,{...cfg,...db.cfg(next)});db.del('chat:'+chat);db.set('moved:'+chat,true)
   }
   return
 }
 if(j.type==='mod'){
   const a=j.result
   if(j.minor||a?.category==='minor'){
     j.minor=true
     return review({action:'review',reason:'minor'})
   }
   if(a?.category==='safe'&&a.action==='allow'&&!j.hit)return
   const auto=cfg.ai==='auto'&&a?.confidence>=.98&&['ad','scam'].includes(a.category)&&a.action==='delete'&&!j.hit&&!m.quote&&!m.forward_origin
   return review({action:auto?'delete':'review',reason:a?a.reason:
     tr('ИИ недоступен · нужна проверка','ШІ недоступний · потрібна перевірка','AI unavailable · please review')})
 }
 if(j.hit)return review(j.hit)
 const arg=cmd.arg||''
 if(j.type==='talk'){
   const proposal=proposed(m.text,j.result?.intent)
   if(!proposal)return send(j.result?.answer||tr('Сейчас не могу ответить.','Зараз не можу відповісти.','I can’t answer right now.'))
   Object.assign(cmd,proposal,{natural:true})
 }
 if(mods.includes(cmd.cmd)){
   if(chat>=0||!await allowed(db,member,chat,actor,cmd.cmd))return
   const reply=m.reply_to_message
   if(reply&&(reply.sender_chat||reply.chat?.id!==chat||reply.from?.is_bot))return
   let rest=cmd.arg||'',target=reply?.from?.id
   if(!reply&&!cmd.natural){
     const [id,...words]=rest.split(/\s+/)
     if(safe(id)&&/^\d+$/.test(id)){target=+id;rest=words.join(' ')}
   }
   if(!safe(target))return send(tr('Ответьте на сообщение участника.','Дайте відповідь учаснику.','Reply to a member.'))
   const task={op:cmd.cmd,c:chat,by:actor,target,name:reply?.from?.first_name,id:reply?.message_id||mid,manual:mid,thread:m.message_thread_id,reason:rest||'—'}
   if(cmd.cmd==='mute'){
     const parsed=duration(rest)
     if(!parsed.seconds)return send(parsed.ambiguous?tr('Час или год? Укажите 1 ч или 365 дней.','Година чи рік?','Hour or year?'):helpText[0])
     task.seconds=parsed.seconds;task.reason=parsed.reason||'—'
   }
   if(!working(cfg))return
   if(cmd.cmd==='ban'&&!rest&&!cmd.natural)return send(tr('Укажите причину.','Вкажіть причину.','Specify a reason.'))
   if((cmd.natural&&cmd.cmd!=='warns')||(cmd.cmd==='ban'&&!cmd.direct&&rest.split(/\s+/).length>3)){
     return card(chat,tr(...actions[task.op])+' · '+target+' · '+(task.seconds?task.seconds/60+' min · ':'')+task.reason.slice(0,500)+' · 60 s',
       {task,actor},[[[task.op==='ban'?tr('Забанить','Заблокувати','Ban'):'Подтвердить','yes'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
   }
   return moderate(task)
 }
 if(m.query&&m.data?.startsWith('c:')){
   const [,token,op]=m.data.split(':'),k='card:'+token,item=db.get(k)
   if(!item||item.room!==chat||item.card!==mid||item.expires<=now()||!item.allowed.includes(op)||
      item.actor&&actor!==item.actor||item.claim&&item.claim!==j.id)return ack('Недоступно')
   if(item.undoFight)return undoFight(ctx,item,k)
   if(item.warning)return warningButton(ctx,item,k,op)
   if(item.staff)return decide(ctx,item,op,k)
   if(item.rows)return clear(ctx,item,op)
   if(item.resign){
     db.del(k)
     if(op==='resign'&&level){
       if(creator(db,actor))cfg.resigned=true
       else cfg.ranks[actor].n=0
       db.save(chat,cfg)
     }
     return ack('✓')
   }
   if(item.rules){
     const group=item.group||chat
     if(rank(db,group,actor)!==6||!db.get(k))return ack('⛔')
     const current=db.cfg(group)
     if(!working(current)||item.revision!==(current.revision||0))return ack('⛔')
     db.del(k)
     if(op==='save')db.save(group,{...current,rulesText:item.rules})
     if(item.group)db.del('input:'+actor)
     await ack('✓')
     return call('editMessageText',{chat_id:chat,message_id:mid,text:'📋 '+(op==='save'?item.rules:current.rulesText||'—')})
   }
   const task=item.task,c=task.c
   if(!await allowed(db,member,c,actor,op==='yes'?task.op:op,task.target))return ack('Недостаточно прав.')
   const settings=db.cfg(c)
   if(task.revision!==undefined&&task.revision!==(settings.revision||0))return ack('Проверьте журнал.')
   if(settings.policy?.except?.includes(task.target)&&!task.manual)return ack('Исключение')
   if(task.channel&&['ask','yes'].includes(op)&&!await allowed(db,member,c,actor,'delete',task.target))return ack('Недостаточно прав.')
   if(!working(settings)||!item.actor||c!==chat)return ack('⏳')
   const live=db.get(k)
   if(!live||live.claim&&live.claim!==j.id)return ack('Недоступно')
   item.claim=j.id;db.set(k,item)
   await ack('✓')
   if(op==='ask'){
     await card(chat,'🚫 Заблокировать ID '+task.target+' навсегда?',{task:{...task,op:'ban',by:actor},actor},
       [[['Забанить','yes'],['Отмена','skip']]])
   }else if(op==='wrong'){
     settings.feedback=[...(settings.feedback||[]),item.sample].slice(-20)
     db.save(c,settings)
   }else if(op!=='skip'){
     await moderate(op==='yes'?task:{...task,op,by:actor,seconds:op==='mute'?300:0})
   }
   db.del(k)
   return call('editMessageReplyMarkup',{chat_id:chat,message_id:mid,reply_markup:{inline_keyboard:[]}})
 }
 if(m.query&&m.data?.startsWith('rp:')){
   if(chat>=0||!await owner())return ack('Только владелец чата может менять эту настройку.')
   const [,op,token]=m.data.split(':')
   if(op==='ask'&&!cfg.adult){
     const code=crypto.randomUUID().replaceAll('-','').slice(0,20)
     db.save(chat,{...cfg,adultRequest:{actor,code,end:now()+300}})
     await ack('Требуется подтверждение')
     return send('⚠️ РП-команды 18+\nОтветы будут видны всему чату, в том числе детям. Убедитесь, что всем участникам есть 18 лет. Играйте только по взаимному согласию. Включить для этой группы?',
       keyboard([button('Включить','rp:on:'+code),button('Отмена','rp:cancel:'+code)]))
   }
   if(op!=='off'&&(!['on','cancel'].includes(op)||!token||cfg.adultRequest?.code!==token||
     cfg.adultRequest.actor!==actor||cfg.adultRequest.end<=now()))return ack('Подтверждение устарело. Откройте настройки заново.')
   cfg.adult=op==='on';delete cfg.adultRequest;db.save(chat,cfg)
   const result=op==='off'?'РП 18+ отключены.':cfg.adult?'РП 18+ включены.':'Включение отменено.'
   await ack(result)
   return call('editMessageText',{chat_id:chat,message_id:mid,text:result})
 }
 if(m.query&&m.data?.startsWith('locale:')){
   const [,who,choice]=m.data.split(':')
   if(+who!==actor||!['ru','uk','en'].includes(choice))return ack('Недоступно')
   db.set('lang:'+actor,choice);await ack('✓');return send(choose(choice,...helpText))
 }
 if(cmd.cmd==='language')return send('🌐 Язык · Мова · Language',keyboard(['Русский','Українська','English'].map((x,i)=>button(x,'locale:'+actor+':'+['ru','uk','en'][i]))))
 if(cmd.cmd==='locale'){db.set('lang:'+actor,arg);return send(choose(arg,...helpText))}
 if(cmd.cmd==='start'||cmd.cmd==='help')return send((cmd.cmd==='start'?tr('Я Ириска. Добавьте меня администратором в супергруппу и закрытый журнал одного владельца. В журнале «Ириска номер», в группе «Ириска журнал НОМЕР».','Я Іриска. Додайте мене адміністратором у групу й закритий журнал. /id → /link ID','Add me as admin to the group and a private log with the same owner. /id → /link ID')+'\n':'')+tr(...helpText)+'\n🌐 Язык · Мова · Language\n🛡 '+tr('Защита · ИИ','Захист · ШІ','Guard · AI'))
 if(cmd.cmd==='me')return profile(ctx)
 if(cmd.cmd==='staff'&&chat<0){
   const staff=await call('getChatAdministrators',{chat_id:chat})
   return send(staff.filter(x=>!x.is_anonymous).map(x=>(x.status==='creator'?'👑 ':'• ')+(x.user.username?'@'+x.user.username:x.user.first_name)).join('\n')||'—')
 }
 if(cmd.cmd==='settings'){
   const label=cfg.adult?tr('☑ Отключить РП 18+','☑ Вимкнути РП 18+','☑ Disable 18+ RP'):tr('☐ Включить РП 18+','☐ Увімкнути РП 18+','☐ Enable 18+ RP')
   return send(tr('Журнал · Ириска номер → Ириска журнал НОМЕР\nЗащита · ИИ · Язык','Журнал · /id → /link ID\nЗахист · ШІ · Мова','Log · /id → /link ID\nGuard · AI · Language'),
     chat<0?keyboard([{text:tr('Открыть в личке','У приватні','Open privately'),url:'https://t.me/'+env.BOT_USERNAME+'?start=chat_'+Math.abs(chat)}],...await owner()?[[button(label,cfg.adult?'rp:off':'rp:ask')]]:[]):{})
 }
 if(cmd.cmd==='rp'){
   const list=[...new Set(Object.entries(rp).filter(([,x])=>!x[0]).map(([name,[,phrase]])=>lang==='ru'?labels[phrase]:local[phrase]?.[lang]&&name).filter(Boolean))]
   return send('🎭 '+tr('Ответьте или укажите @ник или ID','Відповідайте або додайте @нік чи ID','Reply or add @username or ID')+'\n'+list.join(', '))
 }
 if(cmd.cmd==='play'&&chat<0){
   if(cmd.adult&&!cfg.adult)return
   const target=cmd.target||m.reply_to_message?.from?.id
   if(!target)return
   if(cmd.target&&safe(target)&&!present(await member(chat,+target)))return
   const phrase=cmd.phrase,space=phrase.indexOf(' ')
   await send(phrase.slice(0,space)+' '+actor+' → '+target+'\n'+(local[phrase]?.[lang]||phrase.slice(space+1))+(cmd.note?'\n💬 «'+cmd.note+'»':''))
   const sticker=db.get('sticker:'+labels[phrase])
   if(sticker)await call('sendSticker',{chat_id:chat,sticker,message_thread_id:m.message_thread_id})
   return
 }
 if(developer&&(cmd.cmd==='stickers'||m.sticker||m.data?.startsWith('st:'))){
   if(m.query)await ack('✓')
   const [,op,index]=(m.data||'').split(':')
   if(m.sticker){
     const edit=db.get('edit')
     if(!edit||edit.end<=now())return
     db.set('sticker:'+edit.name,m.sticker.file_id);db.del('edit');return send('✅ '+edit.name)
   }
   if(!arg&&!index){
     db.del('edit')
     const rows=[]
     for(let i=0;i<names.length;i+=2)rows.push(names.slice(i,i+2).map((x,k)=>button(x,'st:pick:'+(i+k))))
     return send('🍬 Стикеры · все группы',keyboard(...rows))
   }
   const name=arg?labels[rp[norm(arg)][1]]:names[+index]
   if(!name)return
   if(op==='del'){db.del('sticker:'+name);db.del('edit');return send('Стикер удалён.')}
   db.set('edit',{name,end:now()+300})
   const sticker=db.get('sticker:'+name)
   if(sticker)await call('sendSticker',{chat_id:chat,sticker})
   return send(name+' · отправьте стикер в течение 5 минут.',keyboard([button('Удалить','st:del:'+names.indexOf(name)),button('Назад','st:menu')]))
 }
 if(['grant','plan','terms','cancelplan','paysupport'].includes(cmd.cmd))return payment(db,j,call,{send,owner,developer,priv,tr})
 if(cmd.cmd==='leave'&&chat<0&&level===6&&String(actor)===String(env.OWNER_ID)&&!m.via_bot){
   await call('leaveChat',{chat_id:chat})
   cfg.adult=false;delete cfg.adultRequest;db.save(chat,cfg)
   return
 }
 if(chat>=0)return
 if(!['id','link','unlink','ai','rules','guard'].includes(cmd.cmd)&&!m.data?.startsWith('policy:'))return
 if(level!==6||['link','unlink','id'].includes(cmd.cmd)&&!creator(db,actor))return m.query?ack('Только владелец'):undefined
 if(cmd.cmd==='id')return send(tr('Номер группы','Номер групи','Group ID')+' · '+chat)
 if(cmd.cmd==='unlink'){
   cfg.revision=(cfg.revision||0)+1
   if(cfg.dest)db.del('dest:'+cfg.dest)
   delete cfg.dest;db.save(chat,cfg)
   return send(tr('Журнал отключён. Защита на паузе.','Журнал відключено. Захист на паузі.','Log disconnected. Protection paused.'))
 }
 if(cmd.cmd==='link'){
   const dest=Number(arg)
   if(m.chat.type!=='supergroup'||!/^-\d+$/.test(arg)||!Number.isSafeInteger(dest)||!await valid(chat,dest,actor))return send('⚠️ '+tr('Проверьте закрытый журнал и владельца','Перевірте журнал','Check private log and owner'))
   if(db.get('dest:'+chat)||db.cfg(dest).dest||db.get('dest:'+dest,chat)!==chat)return send('⚠️ '+tr('Группа занята','Група зайнята','Already linked'))
   if(cfg.dest&&cfg.dest!==dest)db.del('dest:'+cfg.dest)
   if(cfg.owner&&cfg.owner!==actor){
     delete cfg.policy;delete cfg.rulesText;delete cfg.feedback;delete cfg.ai
     cfg.adult=false;delete cfg.adultRequest
   }
   if(env.BILLING==='1')cfg.trial??=now()+172800
   db.set('dest:'+dest,chat);db.save(chat,{...cfg,dest,owner:actor,flags:{...cfg.flags,log:true}})
   if(env.BILLING==='1')await db.remind(chat,cfg)
   await send('🍬 '+chat,{},dest)
   return send(tr('Журнал подключён.','Журнал підключено.','Log connected.'))
 }
 if(!working(cfg))return
 if(cmd.cmd==='rules'){
   if(!arg)return send('📋 '+(cfg.rulesText||'—'))
   const rules=arg.slice(0,300)
   return card(chat,'📋 '+rules,{rules,actor,revision:cfg.revision||0},
     [[[tr('Сохранить','Зберегти','Save'),'save'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
 }
 if(cmd.cmd==='ai'){
   let mode=norm(arg)
   if(['выкл','вимк','off'].includes(mode))cfg.ai=null
   else if(['сам удаляет явное','авто','auto'].includes(mode))cfg.ai='auto'
   else if(['совет','вкл','порада','on','review'].includes(mode))cfg.ai='review'
   db.save(chat,cfg)
   return send('🤖 '+(cfg.ai||'off')+' · '+tr('!ИИ совет / !ИИ сам удаляет явное / !ИИ выкл','!ШІ порада / !ШІ авто / !ШІ вимк','!AI review / !AI auto / !AI off'))
 }
 let spec=arg
 if(m.query){
   await ack('✓')
   const [,kind,choice]=m.data.split(':')
   if(!['flood','spam','raid'].includes(kind))return
   spec=kind+' '+(choice==='off'?'off':{flood:'4 1',spam:'3 15',raid:'8 20'}[kind])
 }
 const old=cfg.policy||{}
 if(key(spec.split(' ')[0])==='test')return send(JSON.stringify(trigger({text:spec.split(' ').slice(1).join(' ')},old.rules)||'—'))
 const p=spec?config(old,spec):old
 if(!p)return

 if(spec){
   db.save(chat,{...cfg,policy:{...p,lang:db.get('lang:'+actor,p.lang||'ru')}})
   const w=db.windows.get(chat)||db.get('window:'+chat)
   if(w){w.rows=[];db.set('window:'+chat,w)}
 }
 return send('🛡 '+tr('Защита','Захист','Protection')+'\n'+JSON.stringify(p).slice(0,3500)+'\n'+tr('Антифлуд 4 1 проверка · Антиспам 3 15 мут 5 · Антирейд 8 20','Захист флуд 4 1 перевірка','Guard flood 4 1 review'),
   keyboard(['flood','spam','raid'].map((k,i)=>button((p[k]?'✓ ':'○ ')+tr(['Флуд','Спам','Рейд'][i],['Флуд','Спам','Рейд'][i],k),'policy:'+k+':'+(p[k]?'off':'on')))))
}
