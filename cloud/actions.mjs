import {command,carryOut} from './orders.mjs'
import {propose,fulfil} from './intents.mjs'
import {host,said,kin,creatorCall} from './banter.mjs'
import {learn,unlearn} from './lessons.mjs'
import {assist} from './manual.mjs'
import {processWave,waveButton} from './wave.mjs'
import {purgeLate} from './late.mjs'
import {route,deliver,current} from './danger.mjs'
import {layout} from './layout.mjs'
import {parts,show,updateBook} from './rulebook.mjs'
import {life,timeout} from './life.mjs'
import {inactive,eligible} from './inactive.mjs'
import {threshold} from './access.mjs'
import {ordinary,icon} from './style.mjs'
import {roster,changeRank} from './team.mjs'
import {linked} from './person.mjs'
import {help,hint,moderationCommand,protection,roleplay,sanctionText,settingsPrompt,guide} from './human.mjs'
import {profile} from './profile.mjs'
import {record} from './activity.mjs'
import {listText,beginWarning,changeWarning,completeWarning,warningText,warningCard,warningButton} from './warnings.mjs'
import {respond,rememberWriter} from './ask.mjs'
import {owe,settle,collect} from './absent.mjs'
import {callStaff,decide} from './calls.mjs'
import {muteEnd,bufferNote,flushNotes,bind,moveLog,linkProblem,origin,working,kyiv,journal,entry,identity} from './journal.mjs'
import {posts} from './posts.mjs'
import {fight,sanction,undoFight} from './fights.mjs'
import {sticker} from './stickers.mjs'
import {top,discount} from './top.mjs'
import {report} from './reports.mjs'
import {clear,enforce} from './clean.mjs'
import {wizard,welcome} from './welcome.mjs'
import {menu} from './menu.mjs'
import {say} from './voice.mjs'
import {creator,rank,allowed,rights} from './ranks.mjs'
import {updates,enabled,permitted,source} from './features.mjs'
import {mods,norm} from './rules.mjs'
import {rp,labels,local} from './catalog.mjs'
import {proposed} from './ai.mjs'
import {payment} from './payment.mjs'
const now=()=>Math.floor(Date.now()/1000)
const button=(text,callback_data)=>({text,callback_data})
const keyboard=(...inline_keyboard)=>({reply_markup:{inline_keyboard}})
const choose=(lang,ru,uk,en)=>lang==='uk'?uk:lang==='en'?en:ru
const present=a=>a.status==='member'||a.status==='restricted'&&a.is_member
// Вышел сам, не забанен: наказание ему всё равно выдаём.
const away=a=>a.status==='left'||a.status==='restricted'&&!a.is_member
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
   if(method==='sendMessage'&&await bufferNote(db,j,params,slot))return true
   params=layout(method,origin(db,j,params),j)
   if(['sendMessage','forwardMessage','forwardMessages','sendSticker','sendPhoto','sendVideo','sendMediaGroup'].includes(method))db.gate(params.chat_id)
   if(!read){j.inFlight=method;db.persist(j)}
   let r=await db.tg(method,params)
   if(!r.ok&&r.error_code===400){
     const fallback=ordinary(params)
     if(fallback)r=await db.tg(method,fallback)
   }
   delete j.inFlight
   if(!r.ok){
     if(r.error_code===429)throw {retry:Math.max(1,r.parameters?.retry_after||1)}
     console.warn(method,r.error_code,String(r.description||'').replaceAll(db.env.BOT_TOKEN||'\0','***').replace(/\d+:[\w-]{12,}/g,'***').slice(0,160))
     if(method==='answerCallbackQuery'||method==='forwardMessage'&&r.error_code===400){j.calls[slot]=false;db.persist(j);return false}
     throw {permanent:r.error_code<500,code:r.error_code,text:String(r.description||'')}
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
   return call('sendMessage',{chat_id:j.expiry,text:(j.end>now()?'⏳ Доступ заканчивается '+kyiv(j.end*1000):'Доступ приостановлен')+' · Подписка · 250 ⭐ / 30 дней'})
 }
 if(j.notifyOwner)return call('sendMessage',{chat_id:j.notifyOwner,text:j.text})
 if(j.notice)return call('sendMessage',{chat_id:Number(env.OWNER_ID),text:'🍬 Ириска · оценка расхода UTC · '+j.notice})
 if(j.checkout||m.successful_payment||m.refunded_payment)return payment(db,j,call)
 const chat=m.chat.id,actor=m.from?.id,mid=m.message_id,uid=m.sender_chat?.id||actor
 const priv=m.chat.type==='private'&&chat===actor&&!m.via_bot&&!m.forward_origin
 const developer=priv&&String(actor)===String(env.OWNER_ID)
 const itemGroup=m.data?.startsWith('c:')&&db.get('card:'+m.data.split(':')[1])
 const cfg=db.cfg(chat),cmd=j.cmd||{},lang=db.cfg(itemGroup?.task?.c||itemGroup?.undoFight?.c||chat).lang||db.get('lang:'+actor,'ru')
 const tr=(...args)=>choose(lang,...args)
 const member=(c,u)=>call('getChatMember',{chat_id:c,user_id:u})
 const owner=async(c=chat,u=actor)=>(await member(c,u)).status==='creator'
 const valid=async(c,d,o,explain=false)=>{
   const invited=creator(db,o)&&db.cfg(c).joined==='home'
   if(!o||!d||c===d||!invited&&!await owner(c,o))return false
   const info=await call('getChat',{chat_id:d})
   if(info.username&&explain)throw {permanent:true,explanation:tr('Группа публичная. Убери её @имя.','Група публічна. Прибери її @ім’я.','This group is public. Remove its username.')}
   if(explain&&['left','kicked'].includes((await member(d,+env.BOT_ID)).status))throw {permanent:true}
   return ['group','supergroup'].includes(info.type)&&!info.username&&await owner(d,o)
 }
 const send=(text,extra={},c=chat)=>call('sendMessage',{chat_id:c,text,link_preview_options:{is_disabled:true},
    ...(c===chat&&m.message_thread_id?{message_thread_id:m.message_thread_id}:{}),...extra})
 if(j.url&&developer){
   await call('setWebhook',{url:j.url,allowed_updates:updates,secret_token:env.WEBHOOK_SECRET,drop_pending_updates:false})
   db.set('hook',updates.join())
   if(j.quiet)return
   return send(tr('Связь обновлена','Зв’язок оновлено','Connection refreshed'))
 }
 const ack=text=>call('answerCallbackQuery',{callback_query_id:m.query,text})
 const card=async(c,text,body,options,ttl=60,extra={})=>{
   j.token??=crypto.randomUUID().replaceAll('-','')
   const rows=options.map(row=>row.map(([label,op])=>{
     const b=button(label,'c:'+j.token+':'+op)
     return db.icons?.[op]?icon(db,op,b):b
   }))
   if(body.staff)body.markup=keyboard(...rows).reply_markup
   const r=await send(text,{...keyboard(...rows),...extra},c)
   if(body.staff)await db.track(c,ttl===60?'result':'staff',[r.message_id])
   db.set('card:'+j.token,{section:source(j),...body,room:c,card:r.message_id,expires:now()+ttl,allowed:options.flat().map(x=>x[1])})
 }
 const forward=(c,d,id)=>call("forwardMessage",{chat_id:d,from_chat_id:c,message_id:id})
 const ctx={db,j,m,actor,chat,send,call,ack,env,cmd,tr,member,card,remove,moderate,valid,review,lang}
 if(j.topic||m.data?.startsWith('doc:')){
   j.topic??=m.data.slice(4)
   return assist(ctx)
 }
 if(j.denied){
   const reason=cfg.access?.[j.denied.cmd]>rank(db,chat,actor)?tr('Нужен ранг ','Потрібен ранг ','Required rank ')+cfg.access[j.denied.cmd]:
     tr('Раздел выключен. Попроси владельца включить его.','Розділ вимкнено. Попроси власника увімкнути його.','This section is off. Ask the owner to enable it.')
   return send(reason,keyboard([{text:tr('Меню','Меню','Menu'),url:'https://t.me/'+env.BOT_USERNAME+'?start=chat_'+Math.abs(chat)}]),rank(db,chat,actor)?chat:actor)
 }
 if(j.incomplete){
   const ex=/флуд|flood/.test(j.incomplete)?tr('Антифлуд','Захист флуд','Guard flood')+' 5 3':/рейд|raid/.test(j.incomplete)?tr('Антирейд','Захист рейд','Guard raid')+' 8 20':/спам|spam/.test(j.incomplete)?tr('Антиспам','Захист спам','Guard spam')+' 3 15':tr('Повысить 3','Підвищити 3','Promote 3')
   return hint(ctx,tr('Пример · ','Приклад · ','Example · ')+ex)
 }
 if(j.wave)return processWave(ctx)
 if(m.data?.startsWith('wave:'))return waveButton(ctx)
 if(j.digest)return flushNotes(ctx)
 if(j.anonymous)return send(tr('Выключи анонимность, я не вижу, кто пишет','Вимкни анонімність, я не бачу, хто пише','Turn off anonymity so I can see who is writing'))
 if(j.late)return purgeLate(ctx)
 if(j.summary)return deliver(ctx)
 const parting=cmd?.cmd==='divorce'&&db.get('pair:'+chat+':'+actor)
 if(chat<0&&!j.applied&&!parting&&(!permitted(db,chat,actor,cmd,cfg)||!enabled(cfg,source(j))))return
 if(chat<0&&(cmd.book||j.album))return updateBook(ctx)
 if(j.wedding)return timeout(ctx)
 if(j.lifeReply)return send(j.lifeReply,{parse_mode:'HTML'})
 if(cmd.life||j.finishDraw)return life(ctx)
 if(j.inactive||chat<0&&['inactive','prune'].includes(cmd.cmd))return inactive(ctx)
 if(j.order)return command(ctx)
 if(j.wish)return propose(ctx)
 if(j.renamed)return send(tr('Запомнила: ты – ','Запам’ятала: ти – ','Got it: you are ')+j.renamed+tr('. Всем так и скажу.','. Усім так і скажу.','. That is what I will tell everyone.'))
 if(j.unable)return send(tr('Такого пока не умею. Что умею: напиши «Команды».','Такого поки не вмію. Що вмію: напиши «Команди».','I cannot do that yet. Write “Commands” to see what I can.'))
 if(j.off)return send(tr('Этот раздел выключен. Скажи «Ириска, включи …», и покажу.','Цей розділ вимкнено. Скажи «Іриско, увімкни …», і покажу.','That section is off. Tell me to turn it on first.'))
 if(j.heart)return call('setMessageReaction',{chat_id:chat,message_id:m.message_id,reaction:[{type:'emoji',emoji:j.heart}]})
 if(j.lineage||j.ask){
   const r=await(j.lineage==='owner'?host(ctx):j.lineage?send(kin({...ctx,mine:creator(db,actor)})):respond(ctx))
   // Запоминаем и такие ответы: на них тоже отвечают. В копилку шуток они не идут.
   if(!j.banter&&r?.message_id){j.banter=true;said(db,chat,r.message_id,j.m?.text||'',String(j.line||j.answer||'').replace(/<[^>]*>/g,''),actor,true)}
   return
 }
 if(priv&&['iconInput','picture','input'].includes(cmd.cmd))return menu(ctx)
 if(priv&&(j.draft||cmd.cmd==='draft'||m.data?.startsWith('p:')))return posts(ctx)
 if(j.vision||cmd.cmd==='stickerRule')return sticker(ctx)
 if(j.sanction)return sanction(ctx)
 if(j.debt)return collect(ctx)
 if(j.type==='fight')return fight(ctx)
 if(cmd.cmd==='top'){
   if(!enabled(cfg,'top'))return hint(ctx,tr('Топ выключен. Включить можно в меню.','Топ вимкнено. Увімкни в меню.','Top is off. Enable it in the menu.'))
   return top(ctx)
 }
 if(cmd.cmd==='showRules'){
   if(enabled(cfg,'rules')&&parts(cfg).length)return show(ctx)
   return hint(ctx,tr('Правил пока нет.','Правил поки немає.','No rules yet.'))
 }
 if(j.report)return report(ctx)
 if(j.block)return enforce(ctx)
 if(cmd.cmd==='clean'&&chat<0)return clear(ctx)
 if(cmd.cmd==='home'||priv&&(m.data?.startsWith('w:')||m.chat_shared||['start','menu'].includes(cmd.cmd)&&db.get('wizard:'+actor)))return wizard(ctx)
 if(cmd.cmd==='greet'||m.data==='welcomeRules')return welcome(ctx)
 if(priv&&(['start','menu','keyboard'].includes(cmd.cmd)||m.data?.startsWith('m:')))return menu(ctx)
 const level=rank(db,chat,actor,cfg)
 if(cmd.cmd==='away'){
   j.ttl='keep'
   try{await send(say(db,j,'away',tr))}catch(e){if(!e.permanent)throw e}
   return call('leaveChat',{chat_id:chat})
 }
 if(chat<0){
   if(cmd.cmd==='assign')return changeRank(ctx)
   if(['ranks','staff'].includes(cmd.cmd))return roster(ctx)
   if(m.data==='powers')return ack(rights(tr))
   if(cmd.cmd==='resign'&&level)return card(chat,say(db,j,'resign',tr),{actor,resign:true},[[[tr('Уйти','Піти','Resign'),'resign'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
   if(cmd.cmd==='restore'&&creator(db,actor)){db.save(chat,{...cfg,resigned:false});return send('🎖 6')}
 }
 async function remove(c,ids){
   const list=[...new Set(ids.filter(safe))]
   for(let i=0;i<list.length;i+=100){
     const batch=list.slice(i,i+100)
     try{await call('deleteMessages',{chat_id:c,message_ids:batch})}
     catch(e){
       if(!e.permanent||!mods.includes(cmd.cmd))throw e
       await hint(ctx,tr('Дай Ириске право удалять сообщения.','Дай Ірисці право видаляти повідомлення.','Grant Iriska permission to delete messages.'))
       return
     }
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
   if(op==='warn'&&by&&rank(db,c,target)>=2)return m.query?undefined:await allowed(db,member,c,by,op,target)?
     send(tr('Он в команде чата, предов не получает. Сначала «Снять».','Він у команді чату, преди не отримує. Спершу «Зняти».','A team member can’t be warned. Remove their rank first.')):undefined
   if(warning&&!beginWarning(ctx,task))return
   if(!working(policy)||!safe(target)&&!channel||channel&&target>=0)return
   if(env.BILLING==='1'&&env.SUPPORT&&!policy.free&&Math.max(policy.trial||0,policy.end||0)<=now())return
   if(by&&!await allowed(db,member,c,by,op,target))return
   if(j.batch){
     // После удаления повторяем только отчёт. До удаления проверяем права заново.
     const eligible=j.reportOnly?j.deleted:[]
     if(!j.reportOnly)for(const entry of j.batch){
       if(policy.policy?.except?.includes(entry.target)||rank(db,c,entry.target)>0)continue
       const a=await member(c,entry.target)
       if((present(a)||away(a))&&!a.user?.is_bot)eligible.push({...entry,name:entry.name||a.user?.first_name})
     }
     if(!eligible.length||!working(db.cfg(c)))return
     j.evidence??=eligible.map(x=>x.id).sort((a,b)=>a-b)
     await journal(ctx,c,d=>call('forwardMessages',{chat_id:d,from_chat_id:c,message_ids:j.evidence}))
     if(!working(db.cfg(c)))return
     j.deleted=eligible.filter(x=>j.evidence.includes(x.id))
     if(!j.deleted.length)return
     await remove(c,j.deleted.map(x=>x.id))
     j.reportOnly=true
     const note=tr(...actions.delete)+' × '+j.deleted.length+' · '+reason+'\n'+j.deleted.map(x=>identity(policy,x.target,x.name)).join(', ').slice(0,3400)
     return journal(ctx,c,d=>send('',linked(note),d))
   }
   if(channel){
     if(!['delete','ban'].includes(op)||target===c||(await call('getChat',{chat_id:c})).linked_chat_id===target)return
   }else if(!j.applied){
     const a=await member(c,target).catch(e=>{if(e.code===400&&by)return {status:'left'};throw e})
     if(a.user?.is_bot||j.wave&&op==='mute'&&a.status==='restricted')return
     task.name||=(m.from?.id===target&&m.from.first_name)||a.user?.first_name
     if(['creator','administrator'].includes(a.status))return by?send(tr('Он админ Telegram, сначала сними там','Спершу зніми права адміна Telegram','Remove their Telegram admin rights first')):undefined
     if(op==='ban'?!['member','restricted','left'].includes(a.status):
        op==='unban'?!['member','kicked','left'].includes(a.status):op==='unmute'?!present(a)&&!away(a):
        op!=='warns'&&!present(a)&&(!away(a)||j.inactive||op==='kick'))
       return manual&&['mute','warn','kick'].includes(op)?hint(ctx,a.status==='kicked'?tr('Он уже забанен.','Він уже забанений.','Already banned.'):tr('Он уже вышел из чата. Чтобы не вернулся, напиши «Бан» и причину.','Він уже вийшов із чату. Щоб не повернувся, напиши «Бан» і причину.','They already left. Use “Ban” to keep them out.')):undefined
     j.away=!present(a)
   }
   if(op==='warns')return send(listText(db,c,target,tr))
   if(op==='mute'&&!task.forever&&(!Number.isInteger(seconds)||seconds<60||seconds>31536000))return
   if(!j.applied&&!current(db.cfg(c),task.alert))return
   if(!j.applied&&(!working(db.cfg(c))||by&&!await allowed(db,member,c,by,op,target)))return
   const undo=op.startsWith('un')||op==='resetwarns'
   if(!undo&&!task.logged&&id>0)await journal(ctx,c,async d=>{
     try{if(!await forward(c,d,id))j.gone=true}
     catch(e){
       if(e.code!==400)throw e
       j.gone=true
     }
   })
   if(j.inactive&&!j.applied&&!eligible(db,c,target,j.inactive.cut))return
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
       if(!allowed&&!task.forever&&j.until-now()<40&&!Object.keys(j.calls).some(k=>k.includes('restrictChatMember')))return
       // Вышедшего Telegram может не дать замутить. Тогда мут встанет, когда он вернётся. Нет прав у самой Ириски — это другая ошибка.
       try{await call('restrictChatMember',{...p,permissions,until_date:allowed||task.forever?0:j.until})}
       catch(e){if(!j.away||!e.permanent||/right|admin/i.test(e.text))throw e}
       if(!allowed){if(j.away)owe(db,c,target,{until:j.until,forever:task.forever,name:task.name});else settle(db,c,target)}
       if(allowed)settle(db,c,target)
     }else if(op==='ban'){
       settle(db,c,target)
       if(channel)await call('banChatSenderChat',{chat_id:c,sender_chat_id:target})
       else{await call('banChatMember',p);rememberWriter(db,c,{id:target},true)}
     }else if(op==='kick'||op==='unban')await call('unbanChatMember',{...p,only_if_banned:op==='unban'})
     else if(op!=='delete'&&!warning)return
   }catch(e){
     if(e.permanent&&manual&&!warning)return hint(ctx,tr('Дай Ириске право блокировать участников в Telegram.','Дай Ірисці право блокувати учасників у Telegram.','Grant Iriska permission to restrict members in Telegram.'))
     if(!j.warning?.third||!e.permanent)throw e
     j.warning.failed=true
   }
   if(warning)completeWarning(ctx,task)
   record(db,j,c,target,op)
   if(!j.applied&&by){if(undo)unlearn(db,c,target,by);else learn(db,c,task.lesson,{...task,op:task.op,seconds})}
   j.applied=true;db.persist(j)
   if(j.late||j.wave)return
   j.muted=op==='mute'&&!j.warning?.failed
   j.forever=!!task.forever
   if(j.muted)j.ttl='penalty'
   const durationText=seconds&&!task.forever?' · '+seconds/60+tr(' мин',' хв',' min'):''
   const info=warning&&warningText(ctx,task)
   const label=warning?info.label:tr(...actions[op])+durationText
   const third=j.muted&&warning
   const why=third?tr('третий пред','третій пред','third warning')+(reason&&reason!=='—'?' · '+reason:''):reason
   const text=entry(ctx,{...task,reason:why},label,info.extra)
   let notify=manual||undo||j.sanction||task.by&&j.muted
   if(!notify&&j.muted&&!warning){
     const key='muteNotice:'+c
     if(j.announce===undefined){
       j.announce=now()-db.get(key,0)>=30
       if(j.announce)db.set(key,now())
       db.persist(j)
     }
     notify=j.announce
   }
   if(warning){
     if(task.op==='warn'&&!j.warning.third)await warningCard(ctx,task,info.text)
     else await send('',linked(info.text+(third?', '+muteEnd(j,tr):'')),c)
   }else if(notify&&task.alert?.mode!=='quiet'){
     await send('',{...linked(sanctionText({...task,reason:task.publicReason||task.reason},ctx)+(j.away&&op==='mute'?tr('\nВышел из чата, но мут его дождётся.','\nВийшов із чату, але мут його дочекається.','\nLeft the chat, but the mute will be waiting.'):'')),...(thread?{message_thread_id:thread}:{})},c)
   }
   if(!undo&&(manual||op==='delete'||op==='mute'||channel))await remove(c,series||[id])
   await journal(ctx,c,async d=>{
     if(j.seriesKey){
       const state=db.get(j.seriesKey)
       if(state?.id===j.id){
         state.text=text;state.d=d
         state.mid=(await send('',linked(text+'\n× '+state.n),d)).message_id
         db.set(j.seriesKey,state);return
       }
     }
     if(!j.sanction)return send('',linked(text),d)
     const wrong=tr('ИИ ошибся','ШІ помилився','AI was wrong')
     return card(d,text,{undoFight:{c,target,until:j.until}},[[[wrong,'undo']]],seconds,linked(text))
   })
 }
 async function review(hit){
   const {action,raid,series}=hit
   const reason=hit.section==='spam'?tr('одинаковых сообщений подряд','однакових повідомлень поспіль','identical messages in a row')+' · '+(hit.count||cfg.policy.spam[0]):
     hit.section==='flood'?tr('слишком быстро пишет','пише занадто швидко','posting too fast'):
     hit.section==='words'?tr('запретное слово','заборонене слово','blocked word'):hit.reason
   const channel=!!m.sender_chat,target=raid?0:uid
   if(['spam','flood','words'].includes(hit.section)&&rank(db,chat,uid)>0)return
   if(j.batch)return moderate({c:chat,target,op:'delete',reason})
   if(!working(cfg))return
   if(channel&&(await call('getChat',{chat_id:chat})).linked_chat_id===uid)return
   if(target&&!channel&&!j.started){
     const a=await member(chat,uid)
     if(!present(a)&&!away(a)||a.user?.is_bot)return
   }
   let [op,len]=action.split(' ')
   if(channel&&['warn','kick','mute'].includes(op))op='delete'
   if(series&&op!=='review'&&!channel&&hit.count){
     const k='series:'+chat+':'+uid+':'+hit.section,state=db.get(k)
     if(state&&state.id!==j.id&&state.end>=now()&&state.fp===hit.fingerprint){
       if(!j.countedSeries){
         state.n++;state.end=now()+cfg.policy[hit.section][1]
         db.set(k,state);j.countedSeries=true
       }
       if(['delete','mute'].includes(op))await remove(chat,series)
       if(state.mid)return journal(ctx,chat,async d=>{
         if(d===state.d)await call('editMessageText',{chat_id:d,message_id:state.mid,...linked(state.text+'\n× '+state.n)})
       })
       return
     }
     if(!j.quiet){
       j.seriesKey=k
       if(state?.id!==j.id)db.set(k,{id:j.id,fp:hit.fingerprint,end:now()+cfg.policy[hit.section][1],n:hit.count})
     }
   }
   if(j.quiet){
     if(['delete','mute'].includes(op)||channel&&op==='ban')await remove(chat,series||[mid])
     return
   }
   if(op==='reply')return send(action.slice(6))
   const task={c:chat,id:mid,target,channel,series,reason,thread:m.message_thread_id,revision:cfg.revision||0}
   if(hit.section==='words'&&op!=='review'){
     const word=cfg.policy?.rules?.[Number(hit.reason.match(/\d+/)?.[0])-1]?.[1]
     if(word){task.publicReason=reason;task.reason+=' · '+word}
   }
   if(op!=='review'&&!raid&&!m.has_protected_content&&!m.chat.has_protected_content)
     return moderate({...task,op,forever:len==='forever',seconds:+len*60||0})
   const lang=cfg.lang||cfg.policy?.lang||db.get('lang:'+cfg.owner,'ru')
   const local={...ctx,tr:(...args)=>choose(lang,...args)}
   task.name=m.from?.first_name||j.authorName
   return j.minor?route(local,task,callStaff):callStaff(local,task)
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
     moveLog(db,chat,next)
     for(const {k,v} of db.exec("SELECT k,v FROM state WHERE k LIKE 'invoice:%' AND json_extract(v,'$.chat')=?",chat)){
       db.set(k,{...JSON.parse(v),chat:next})
     }
     db.exec("UPDATE receipts SET v=json_set(v,'$.chat',?) WHERE json_extract(v,'$.chat')=?",next,chat)
     db.exec('UPDATE lessons SET c=? WHERE c=?',next,chat)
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
   if(a?.category==='safe'&&!j.hit)return
   // ИИ не ответил: ссылку или угрозу покажем команде, а «Всем привет» от новичка – не повод её звать.
   if(!a&&j.mild)return
   if(!a)return review({action:'review',reason:tr('ИИ не ответил · нужна проверка','ШІ не відповів · потрібна перевірка','AI did not answer · please review')})
   const auto=cfg.ai==='auto'&&a.confidence>=.98&&['ad','scam'].includes(a.category)&&a.action==='delete'&&!j.hit&&!m.quote&&!m.forward_origin
   return review({action:auto?'delete':'review',reason:a.reason})
 }
 if(j.hit)return review(j.hit)
 const arg=cmd.arg||''
 if(j.type==='talk'){
   const asks=proposed(m.text,j.result?.intent),punish=['mute','ban','kick'].includes(j.result?.intent)
   // Словами командует только владелец. Команде остаются точные команды по рангу, участникам – ничего.
   if(punish&&rank(db,chat,actor)!==6)return send(rank(db,chat,actor)>0?tr('Приказы словами слушаю только от владельца. Тебе – командой: ответь на сообщение и напиши «Мут 30 реклама».','Накази словами слухаю лише від власника. Тобі – командою: дай відповідь на повідомлення й напиши «Мут 30 реклама».','Plain-word orders are for the owner only. Use a command: reply with “Mute 30 ads”.'):
     tr('Командовать мной может только владелец. Но смелость засчитана.','Командувати мною може лише власник. Але сміливість зараховано.','Only the owner gives me orders. Points for courage, though.'))
   const proposal=asks
   if(!proposal){
     // Попросили наказать, а кого или на сколько – неясно: не делаем вид, что сделали.
     if(['mute','ban','kick','warns'].includes(j.result?.intent))return send(tr('Ответь на сообщение человека и напиши, например: Мут 30 реклама','Дай відповідь на повідомлення людини й напиши, наприклад: Мут 30 реклама','Reply to the person’s message, for example: Mute 30 ads'))
     if(j.result?.answer)j.result.answer=j.result.answer.replace(/\{creator\}/gi,()=>creatorCall(db,chat)||tr('мой создатель','мій творець','my creator'))
     if(j.spent){
       const next=new Date();next.setUTCHours(24,0,0,0)
       const at=next.toLocaleTimeString('ru',{timeZone:'Europe/Kyiv',hour:'2-digit',minute:'2-digit'})
       return send(tr('Наболталась на сегодня, язык отваливается 😮‍💨 Вернусь к разговорам в '+at+'. За порядком слежу как обычно.','Набалакалася на сьогодні, язик відпадає 😮‍💨 Повернуся до розмов о '+at+'. За порядком стежу як завжди.','I am all talked out for today 😮‍💨 Back to chatting at '+at+' Kyiv time. Still keeping order.'))
     }
     if(!j.result?.answer&&j.replied)return
     const r=await send(j.result?.answer||tr('Сейчас не могу ответить.','Зараз не можу відповісти.','I can’t answer right now.'),j.replied?{reply_parameters:{message_id:m.message_id,allow_sending_without_reply:true}}:{})
     if(j.result?.answer&&!j.banter){j.banter=true;said(db,chat,r?.message_id,j.asked||j.sample,j.result.answer,actor)}
     return
   }
   Object.assign(cmd,proposal,{natural:true})
 }
 if(mods.includes(cmd.cmd))return moderationCommand(ctx,actions)
 if(m.query&&m.data?.startsWith('c:')){
   const [,token,op]=m.data.split(':'),k='card:'+token,item=db.get(k)
   if(!item||item.room!==chat||item.card!==mid||item.expires<=now()||!item.allowed.includes(op)||
      item.actor&&actor!==item.actor||item.pair&&!item.pair.includes(actor)||item.claim&&item.claim!==j.id)return ack('Недоступно')
   if(!item.pair&&!enabled(db.cfg(item.task?.c||chat),item.section))return ack('⏳')
   if(item.order)return carryOut(ctx,item,op,k)
   if(item.wish)return fulfil(ctx,item,op,k)
   if(item.eraseBook)return updateBook(ctx,item,op,k)
   if(item.life)return life(ctx,item,op,k)
   if(item.inactive)return inactive(ctx,item,op,k)
   if(item.promotion){
     if(level<threshold(cfg,'assign'))return ack('⛔')
     await ack('✓')
     if(op==='grant')await changeRank({...ctx,cmd:item.promotion},true)
     db.del(k);return
   }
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
     if(rank(db,group,actor)<threshold(db.cfg(group),'rules')||!db.get(k))return ack('⛔')
     const current=db.cfg(group)
     if(!working(current)||item.revision!==(current.revision||0))return ack('⛔')
     db.del(k)
     if(op==='save')db.save(group,{...current,rulebook:undefined,bookVersion:j.id,rulesText:item.rules})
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
   db.set('lang:'+actor,choice);await ack('✓');return send(guide((...args)=>choose(choice,...args),0))
 }
 if(cmd.cmd==='language')return send('🌐 Язык · Мова · Language',keyboard(['Русский','Українська','English'].map((x,i)=>button(x,'locale:'+actor+':'+['ru','uk','en'][i]))))
 if(cmd.cmd==='locale'){db.set('lang:'+actor,arg);return send(guide((...args)=>choose(arg,...args),0))}
 if(cmd.cmd==='start'||cmd.cmd==='help'||m.data?.startsWith('h:'))return help(ctx)
 if(cmd.cmd==='me')return profile(ctx)
 if(cmd.cmd==='settings'){
   const label=cfg.adult?tr('☑ Отключить РП 18+','☑ Вимкнути РП 18+','☑ Disable 18+ RP'):tr('☐ Включить РП 18+','☐ Увімкнути РП 18+','☐ Enable 18+ RP')
   return settingsPrompt({...ctx,owner},label)
 }
 if(cmd.cmd==='rp'&&cmd.opt){
   const k='norp:'+chat+':'+actor
   if(cmd.opt==='stop')db.set(k,1);else db.del(k)
   return send(cmd.opt==='stop'?tr('Приняла. В РП 18+ тебя больше никто не тронет. Вернуться: «РП можно»','Прийняла. У РП 18+ тебе більше ніхто не чіпатиме. Повернутись: «РП можна»',
     'Got it. You’re out of 18+ RP. To return: “RP ok”'):tr('С возвращением в игру!','З поверненням у гру!','Welcome back to the game!'))
 }
 if(cmd.cmd==='rp'){
   const list=[...new Set(Object.entries(rp).filter(([,x])=>!x[0]||cfg.adult).map(([name,[,phrase]])=>lang==='ru'?labels[phrase]:local[phrase]?.[lang]&&name).filter(Boolean))]
   return send('🎭 '+tr('Ответьте или укажите @ник или ID','Відповідайте або додайте @нік чи ID','Reply or add @username or ID')+'\n'+list.join(', ')+(cfg.adult?tr('\n\n🔞 Режим 18+ включён. Не хочешь участвовать: «РП стоп»','\n\n🔞 Режим 18+ увімкнено. Не хочеш брати участь: «РП стоп»','\n\n🔞 18+ mode is on. To opt out: “RP stop”'):''))
 }
 if(cmd.cmd==='play'&&chat<0){
   if(cmd.adult&&!cfg.adult)return
   if(cmd.target&&safe(cmd.target)&&!present(await member(chat,+cmd.target)))return
   return roleplay(ctx)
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
 if(level<threshold(cfg,m.data?.startsWith('policy:')?'guard':cmd.cmd)||['link','unlink','id'].includes(cmd.cmd)&&!creator(db,actor))return m.query?ack('Только владелец'):undefined
 if(cmd.cmd==='id')return send(tr('Номер группы','Номер групи','Group ID')+' · '+chat)
 if(cmd.cmd==='unlink'){
   cfg.revision=(cfg.revision||0)+1
   bind(db,chat)
   delete cfg.dest;cfg.joined='home';db.save(chat,cfg)
   return send(tr('Журнал отвязан.','Журнал від’єднано.','Log disconnected.'))
 }
 if(cmd.cmd==='link'){
   const dest=Number(arg)
   if(m.chat.type!=='supergroup'||!/^-\d+$/.test(arg)||!Number.isSafeInteger(dest))return send('⚠️ '+tr('Проверьте закрытый журнал и владельца','Перевірте журнал','Check private log and owner'))
   const problem=await linkProblem(db,chat,dest,actor,valid,tr)
   if(problem)return send(problem)
   bind(db,chat,dest)
   if(cfg.owner&&cfg.owner!==actor){
     delete cfg.policy;delete cfg.rulesText;delete cfg.rulebook;delete cfg.feedback;delete cfg.ai
     db.exec('DELETE FROM lessons WHERE c=?',chat)
     cfg.adult=false;delete cfg.adultRequest
   }
   if(env.BILLING==='1')cfg.trial??=now()+172800
   db.save(chat,{...cfg,dest,revision:(cfg.revision||0)+1,owner:actor,flags:{...cfg.flags,log:true}})
   if(env.BILLING==='1')await db.remind(chat,cfg)
   await send('🍬 '+chat,{},dest)
   return send(tr('Журнал подключён.','Журнал підключено.','Log connected.'))
 }
 if(!working(cfg))return
 if(cmd.cmd==='rules'){
   if(!arg)return parts(cfg).length?show(ctx):send('📋 —')
   const rules=arg.slice(0,300)
   return card(chat,'📋 '+rules,{rules,actor,revision:cfg.revision||0},
     [[[tr('Сохранить','Зберегти','Save'),'save'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
 }
 if(cmd.cmd==='ai'){
   let mode=norm(arg)
   if(['выкл','вимк','off'].includes(mode))cfg.ai=null
   else if(['сам удаляет явное','авто','auto'].includes(mode))cfg.ai='auto'
   else if(['совет','вкл','порада','on','review'].includes(mode))cfg.ai='review'
   if(cfg.flags)delete cfg.flags.ai
   db.save(chat,cfg)
   return send('🤖 '+(cfg.ai||'off')+' · '+tr('!ИИ совет / !ИИ сам удаляет явное / !ИИ выкл','!ШІ порада / !ШІ авто / !ШІ вимк','!AI review / !AI auto / !AI off'))
 }
 return protection(ctx)
}
