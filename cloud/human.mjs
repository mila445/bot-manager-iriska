import {threshold} from './access.mjs'
import {toggle} from './filters.mjs'
import {muteEnd} from './journal.mjs'
import {grace,editOptions} from './late.mjs'
import {line} from './roleplay.mjs'
import {icon} from './style.mjs'
import {person,linked,escape} from './person.mjs'
import {say} from './voice.mjs'
import {rank,rankTitles,allowed,assign} from './ranks.mjs'
import {duration,config,key,trigger} from './rules.mjs'
import {working} from './journal.mjs'
import {features,enabled} from './features.mjs'
import {labels,local} from './catalog.mjs'
const markup=rows=>({reply_markup:{inline_keyboard:rows}})
const link=(ctx,c)=>({text:ctx.tr('Открыть в личке','У приватні','Open privately'),
 url:'https://t.me/'+ctx.env.BOT_USERNAME+'?start='+(c?'chat_'+Math.abs(c):'help')})
export function hint(ctx,text){
 const {db,j,chat,send,actor}=ctx
 const k='hint:'+chat
 const now=Math.floor(Date.now()/1000)
 if(chat<0&&!j.hint){
   const last=db.get(k,{at:0})
   if(now-last.at<60){
     if(rank(db,chat,actor)<6||last.commands.includes(j.cmd.cmd))return
     const status={
       top:ctx.tr('Топ выключен.','Топ вимкнено.','Top is off.'),
       showRules:ctx.tr('Правил пока нет.','Правил ще немає.','No rules yet.'),
       play:ctx.tr('Не выбран участник.','Не обрано учасника.','No member selected.')
     }[j.cmd.cmd]
     if(!status)return
     j.status=status
     last.commands.push(j.cmd.cmd)
     db.set(k,last)
   }else db.set(k,{at:now,commands:[j.cmd.cmd]})
   j.hint=true
 }
 j.ttl='notice'
 return send(j.status||text)
}
export function roleplay(ctx){
 const {m,cmd,tr,actor,send,db,lang,call,chat}=ctx
 const a=person(actor,m.from.first_name)
 const other=m.reply_to_message?.from
 const b=cmd.target?person(cmd.target,cmd.target):other&&person(other.id,other.first_name)
 if(!b&&labels[cmd.phrase]!=='обнять')return hint(ctx,tr('Ответь этим словом другу.','Відповідай цим словом другу.','Use this word in a reply.'))
 if(!b)return hint(ctx,tr('Ответь этим словом на сообщение того, кого обнимаешь.',
   'Відповідай цим словом на повідомлення того, кого обіймаєш.','Reply with this word to the person you want to hug.'))
 const phrase=cmd.phrase,space=phrase.indexOf(' '),hug=labels[phrase]==='обнять'
 // «РП стоп»: человека не трогаем грубыми шутками, даже если в группе включено 18+.
 const quiet=!!db.get('norp:'+chat+':'+(cmd.target||other?.id)),adult=!!db.cfg(chat).adult&&!quiet
 if(cmd.adult&&quiet)return hint(ctx,tr('Этот человек в РП 18+ не играет.','Ця людина в РП 18+ не грає.','This person opted out of 18+ RP.'))
 const fun=line(labels[phrase],{lang,adult,a,b})
 const action=local[phrase]?.[lang]||phrase.slice(space+1)
 const text=cmd.adult?actor+' → '+(cmd.target||m.reply_to_message.from.id)+'\n'+action:hug?tr(a+' и '+b+' крепко обнимаются',
   a+' і '+b+' міцно обіймаються',a+' and '+b+' share a big hug'):
   a+' · '+b+'\n'+action
 return send('',linked((fun||phrase.slice(0,space)+' '+text)+(cmd.note?'\n💬 «'+escape(cmd.note)+'»':''))).then(()=>{
   const sticker=db.get('sticker:'+labels[phrase])
   if(sticker)return call('sendSticker',{chat_id:chat,sticker,message_thread_id:m.message_thread_id})
 })
}
export async function settingsPrompt(ctx,label){
 const {actor,chat,db,member,send,tr,owner}=ctx
 if(chat>0)return send(tr('Настройки — в меню.','Налаштування — у меню.','Settings are in the menu.'))
 const telegramOwner=await owner()
 if(!telegramOwner&&db.cfg(chat).access?.settings==null&&!await allowed(db,member,chat,actor,'view'))return
 const rows=[[link(ctx,chat)]]
 if(telegramOwner)rows.push([{text:label,callback_data:db.cfg(chat).adult?'rp:off':'rp:ask'}])
 return send(tr('Настроим группу в личке.','Налаштуймо групу в приватних.','Let’s set up the group in private.'),markup(rows))
}
export function penalties(tr,level){
 const lines=[]
 if(level>=2)lines.push(tr('Мут 10 флуд · Снять мут · Преды','Заглушити 10 флуд · Зняти мут · Преди','Mute 10 flood · Unmute · Warns'))
 if(level>=3)lines.push(tr('Пред флуд · Снять пред','Пред флуд · Зняти пред','Warn flood · Unwarn'))
 if(level>=5)lines.push(tr('Кик · Бан спам · Снять бан · Сбросить преды','Кік · Бан спам · Зняти бан · Скинути преди','Kick · Ban spam · Unban · Reset warns'))
 return lines.join('\n')
}
export const guide=(tr,level)=>[
 tr('🍬 Ириска · команды','🍬 Іриска · команди','🍬 Iriska · commands'),
 tr('Кто я · Профиль ответом','Хто я · Профіль у відповідь','Who am I · Reply with Profile'),
 tr('Кто админ · Ранги · Правила','Хто адмін · Ранги · Правила','/staff · Ranks · Rules'),
 tr('Жалоба — ответом на нарушение','Скарга — відповідь на порушення','Report — reply to a violation'),
 tr('РП · Обнять — ответом другу','РП · Обійняти — відповідь другу','RP · Hug — reply to a friend'),
 tr('Топ дня · Топ недели','Топ дня · Топ тижня','Daily top · Weekly top'),
 tr('Спроси «Ириска, который час?»','Запитай «Іриско, котра година?»','Ask “Iriska, what time is it?”'),
 level>=2&&tr('Модерация — по кнопкам ниже.','Модерація — на кнопках нижче.','Use the moderation buttons below.')
].filter(Boolean).join('\n')
export function helpButtons(tr,level,b){
 const rows=[[b(tr('🎭 РП','🎭 РП','🎭 RP'),'help.rp')]]
 if(level>=2)rows.unshift([b(tr('🛡 Наказания','🛡 Покарання','🛡 Penalties'),'help.mods'),b(tr('🎖 Ранги','🎖 Ранги','🎖 Ranks'),'help.ranks')])
 if(level>=5)rows.at(-1).push(b(tr('🧹 Очистка','🧹 Очищення','🧹 Cleanup'),'help.clean'))
 return rows
}
export function helpSection(tr,level,section){
 if(section==='mods')return penalties(tr,level)
 if(section==='ranks')return level>=4?tr('Повысить 2 · Понизить 2 · Снять ранг','Підвищити 2 · Понизити 2 · Зняти ранг','Promote 2 · Demote 2 · Remove rank'):
   tr('Ранги · Покинуть пост','Ранги · Залишити пост','Ranks · Resign')
 if(section==='clean'&&level>=5)return tr('Ириска очистить медиа, голосовые, гифки, стикеры или кружки.',
   'Іриска очистити медіа, голосові, гіфки, стікери або кружечки.','Iriska clear media, voice, gifs, stickers or circles.')
 if(section==='rp')return tr('Ответь «Обнять» другу. Все действия — «РП».','Відповідай «Обійняти». Усі дії — «РП».','Reply Hug. Send RP for the full list.')
 return guide(tr,level)
}
export async function help(ctx){
 const {actor,chat,db,member,send,tr,m,ack}=ctx
 const level=rank(db,chat,actor)||(+!!await allowed(db,member,chat,actor,'mute'))*5
 if(m.query){
   const [,id,section]=m.data.split(':')
   if(+id!==actor)return ack('⛔')
   return ack(helpSection(tr,level,section).slice(0,195))
 }
 const rows=level>=2?helpButtons(tr,level,(text,to)=>({text,callback_data:'h:'+actor+':'+to.split('.')[1]})):[]
 if(chat<0)rows.push([{text:tr('📖 Все команды','📖 Усі команди','📖 All commands'),url:'https://t.me/'+ctx.env.BOT_USERNAME+'?start=commands'}],[link(ctx,chat)])
 return send(guide(tr,level),markup(rows))
}
export function protection(ctx){
 const {db,actor,chat,m,cmd,ack,send,tr}=ctx,cfg=db.cfg(chat),old=cfg.policy||{}
 let spec=cmd.arg||''
 if(m.query){
   const [,kind,choice]=m.data.split(':')
   if(kind==='late'){
     const options=editOptions(tr),f=features.find(x=>x.key==='late')
     if(choice!=='show'){
       if(!options.some(([seconds])=>String(seconds)===choice))return ack('⏳')
       cfg.editSeconds=+choice
       ;(cfg.flags??={}).late=!!cfg.editSeconds
       db.save(chat,cfg)
     }
     const buttons=options.map(([seconds,label])=>[{text:(grace(cfg)===seconds?'✓ ':'')+label,callback_data:'policy:late:'+seconds}])
     return ack('✓').then(()=>send(tr(...f.name)+'\n'+tr(...f.info),markup(buttons)))
   }
   if(!['flood','spam','raid'].includes(kind))return
   cfg.policy=old
   toggle(cfg,kind,choice==='on');db.save(chat,cfg)
 }
 if(key(spec.split(' ')[0])==='test'){
   const hit=trigger({text:spec.split(' ').slice(1).join(' ')},old.rules)
   if(!hit)return send(tr('Совпадений нет','Збігів немає','No matches'))
   const labels={ban:tr('бан','бан','ban'),mute:tr('мут','мут','mute'),delete:tr('удаление','видалення','deletion'),
     kick:tr('кик','кік','kick'),warn:tr('пред','пред','warning')}
   return send(tr('Сработало бы: ','Спрацювало б: ','Would trigger: ')+(labels[hit.action.split(' ')[0]]||tr('проверка','перевірка','review')))
 }
 const policy=spec?config(old,spec):old
 if(!policy)return
 if(spec){
   if(old.raid&&!policy.raid)cfg.raidVersion=(cfg.raidVersion||0)+1
   for(const key of ['flood','spam','raid','words']){
     const field=key==='words'?'rules':key
     if(key!=='words'&&old[field]&&!policy[field])(cfg.previous??={})[field]=old[field]
     if(cfg.flags&&JSON.stringify(policy[field])!==JSON.stringify(old[field]))delete cfg.flags[key]
   }
   db.save(chat,{...cfg,policy:{...policy,lang:db.get('lang:'+actor,policy.lang||'ru')}})
   const w=db.windows.get(chat)||db.get('window:'+chat)
   if(w){w.rows=[];db.set('window:'+chat,w)}
 }
 const options=['flood','spam','raid']
 const rows=options.map(k=>({text:(policy[k]?'✓ ':'○ ')+tr(...features.find(f=>f.key===k).name),callback_data:'policy:'+k+':'+(policy[k]?'off':'on')}))
 const on=features.filter(f=>options.includes(f.key)?policy[f.key]:f.key==='words'?policy.rules?.length:f.key==='ai'?cfg.ai:
   ['links','forwards','fights','stickers','late'].includes(f.key)&&enabled(cfg,f.key))
 const summary=on.length?on.map(f=>tr(...f.name)).join('\n'):tr('Фильтры выключены.','Фільтри вимкнено.','Filters are off.')
 return Promise.resolve(m.query&&ack('✓')).then(()=>send(tr('🛡 Защита','🛡 Захист','🛡 Protection')+'\n'+summary,markup([rows,[{text:tr(...features.find(f=>f.key==='late').name),callback_data:'policy:late:show'}]])))
}
export async function moderationCommand(ctx,actions){
 const {db,m,cmd,chat,actor,tr,member,card,moderate}=ctx
 if(chat>=0)return
 if(!working(db.cfg(chat)))return cmd.direct?hint(ctx,tr('Сначала подключи свою группу через меню.','Спершу підключи свою групу в меню.','Connect your own group in the menu first.')):undefined
 if(!await allowed(db,member,chat,actor,cmd.cmd))return cmd.direct?hint(ctx,tr('Нужен ранг ','Потрібен ранг ','Required rank ')+threshold(db.cfg(chat),cmd.cmd)):undefined
 const reply=m.reply_to_message
 if(reply&&(reply.sender_chat||reply.chat?.id!==chat||reply.from?.is_bot))return
 let rest=cmd.arg||'',target=reply?.from?.id
 if(!reply&&!cmd.natural){
   const [id,...words]=rest.split(/\s+/)
   if(/^\d+$/.test(id)){target=+id;rest=words.join(' ')}
 }
 if(!Number.isSafeInteger(target)||target<=0)return hint(ctx,tr('Ответь на сообщение участника.','Відповідай на повідомлення учасника.','Reply to a member.')+(cmd.cmd==='mute'?tr(' Пример · Мут 10 флуд',' Приклад · Мут 10 флуд',' Example · Mute 10 flood'):''))
 const task={op:cmd.cmd,c:chat,by:actor,target,name:reply?.from?.first_name,id:reply?.message_id||m.message_id,
   manual:m.message_id,thread:m.message_thread_id,reason:rest||'—',lesson:ctx.j.lesson}
 if(cmd.cmd==='mute'){
   const permanent=rest.match(/^(?:навсегда|назавжди|forever)(?:\s+(.+))?$/iu)
   const parsed=permanent?{reason:permanent[1]}:duration(rest||'15')
   if(permanent)task.forever=true
   if(!parsed.seconds&&!permanent)return hint(ctx,parsed.ambiguous?tr('Час или год? Укажи 1 ч или 365 дней.','Година чи рік? Укажи 1 год або 365 днів.','Hour or year?'):
     tr('Укажи срок, например «Мут 10 минут флуд».','Напиши термін, наприклад «Мут 10 хв флуд».','Try “Mute 10 minutes flood”.'))
   task.seconds=parsed.seconds;task.reason=parsed.reason||'—'
 }
 if(cmd.cmd==='ban'&&!rest&&!cmd.natural)return hint(ctx,tr('Укажи причину, например «Бан спам».','Вкажи причину, наприклад «Бан спам».','Try “Ban spam”.'))
 if(cmd.natural&&cmd.cmd!=='warns'||cmd.cmd==='ban'&&!cmd.direct&&rest.split(/\s+/).length>3){
   const label=tr(...actions[task.op])+' · '+(task.name||target)+(task.seconds?' · '+task.seconds/60+tr(' мин',' хв',' min'):'')
   return card(chat,label+' · '+task.reason.slice(0,500),{task,actor},
     [[[tr('Подтвердить','Підтвердити','Confirm'),'yes'],[tr('Отмена','Скасувати','Cancel'),'skip']]])
 }
 return moderate(task)
}
export function sanctionText(task,{db,j,tr}){
 const {name,target,op,seconds,reason}=task,n=person(target,name)
 const minutes=seconds/60
 const end=minutes%10,teens=minutes%100>=11&&minutes%100<=14
 const unit=teens?2:end===1?0:end>=2&&end<=4?1:2
 const time=minutes===60?tr('час','годину','one hour'):minutes===1440?tr('сутки','добу','one day'):
   minutes===10080?tr('неделю','тиждень','one week'):minutes+' '+tr(['минута','минуты','минут'][unit],['хвилина','хвилини','хвилин'][unit],
     minutes===1?'minute':'minutes')
 const phrase=op==='mute'?say(db,j,op,tr):''
 const text={
   mute:task.forever?icon(db,'mute')+' '+n+' · '+muteEnd(j,tr):icon(db,'mute')+' '+(phrase.includes('{name}')?phrase.replace('{name}',()=>n):phrase+' · '+n+' · ')+time,
   unmute:tr('🔊 '+n+' снова может писать','🔊 '+n+' знову може писати','🔊 '+n+' can write again'),
   kick:icon(db,'kick')+' '+n+tr(' больше не в чате',' більше не в чаті',' removed from chat'),
   ban:op==='ban'&&icon(db,'ban')+' '+say(db,j,op,tr)+' · '+n,
   unban:tr('✅ Бан снят · '+n,'✅ Бан знято · '+n,'✅ Unbanned · '+n)
 }[op]
 return text+(op==='mute'&&!task.forever?', '+muteEnd(j,tr):'')+(reason&&reason!=='—'?' · '+escape(reason.slice(0,300)):'')
}
