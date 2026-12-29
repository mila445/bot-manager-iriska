import {scene,issue,certificate,duration} from './wedding.mjs'
import {person,escape} from './person.mjs'
import {rank} from './ranks.mjs'
import {threshold} from './access.mjs'
import {working} from './journal.mjs'
import {draw,finishDraw} from './draw.mjs'
const now=()=>Math.floor(Date.now()/1000)
const sections={
 bio:'Ник и девиз|Нік і девіз|Nickname and motto',
 rep:'Репутация|Репутація|Reputation',
 awards:'Награды|Нагороди|Awards',
 pairs:'Браки|Шлюби|Marriage',
 notes:'Заметки|Нотатки|Notes',
 draw:'Розыгрыш|Розіграш|Giveaway'
}
const samples={
 bio:'+ник Сова · Мои ники · +девиз Люблю чай|+нік Сова · Мої ніки · +девіз Люблю чай|+nick Owl · My nicks · +motto Tea lover',
 rep:'Спасибо или + ответом|Дякую або + у відповідь|Reply with thanks or +',
 awards:'Наградить душа чата · Мои награды|Нагородити душа чату · Мої нагороди|Award chat legend · My awards',
 pairs:'Брак ответом · Развод|Шлюб у відповідь · Розлучення|Reply with Marry · Divorce',
 notes:'+заметка Торг ↵ текст · Заметки · Заметка Торг|+нотатка Торг ↵ текст · Нотатки · Нотатка Торг|+note Trade ↵ text · Notes · Note Trade',
 draw:'Розыгрыш 2 часа 1 Книга|Розіграш 2 години 1 Книга|Giveaway 2 hours 1 Book'
}
export function lifePanel(db,c,cfg,path,b,tr){
 const [,key,value]=path.split('.')
 if(Object.hasOwn(sections,key)){
   ;(cfg.flags??={})[key]=value==='1'
   db.save(c,cfg)
 }
 const rows=[],lines=[]
 for(const [k,name] of Object.entries(sections)){
   const on=lifeOn(cfg,k)
   rows.push([b((on?'✅ ':'○ ')+tr(...name.split('|')),'life.'+k+'.'+Number(!on))])
   lines.push('• '+tr(...samples[k].split('|')))
 }
 return {title:tr('🌿 Жизнь чата','🌿 Життя чату','🌿 Community'),body:lines.join('\n'),rows,back:'settings'}
}
const parting=new RegExp('^(?:(?:я|мы|ми|все|всё|усе|давай|пожалуйста|будь ласка|i|we|please)[, ]+)*(?:'+[
 '(?:(?:хочу|хотим|хочемо|требую|вимагаю|подаю на|подать на|подати на|оформи|оформить|оформити|дай|нужен|потрібне|нам|мне|мені|want a|want) )*(?:развод|розлучення|divorce)(?: (?:с|со|з|із|from) .{1,40}| @\\w{3,32})?',
 '(?:(?:хочу|хотим|хочемо|давай|want to) )?(?:развестись|развестися|разводимся|развожусь|разводиться|розлучитися|розлучитись|розлучаємося|розлучаємось|розлучаюся|розлучаюсь|get divorced)(?: (?:с|со|з|із) .{1,40})?',
 '(?:разведи|разведите|розлучи|розведи)(?:те)? (?:нас|меня|мене)(?: .{1,40})?',
 '(?:расторгнуть|расторгни|разорвать|розірвати|розірви|расторгаю|end) (?:(?:наш|мой|мій|этот|цей|my|our|the) )?(?:брак|шлюб|marriage)'
].join('|')+')$','iu')
export function lifeCommand(body,lines){
 const text=body.toLowerCase()
 const note=text.match(/^\+(?:заметка|нотатка|note) (.{1,60})$/u)
 if(note&&lines.length)return {cmd:'writeNote',life:'notes',key:note[1],value:lines.join('\n').trim()}
 if(lines.length)return
 const get=text.match(/^(?:заметка|нотатка|note) (.{1,60})$/u)
 if(get)return {cmd:'readNote',life:'notes',key:get[1]}
 if(/^(заметки|нотатки|notes)$/.test(text))return {cmd:'listNotes',life:'notes'}
 const bio=body.match(/^\+(ник|нік|nick|девиз|девіз|motto) (.+)$/iu)
 if(bio)return {cmd:/^(ник|нік|nick)$/iu.test(bio[1])?'nick':'motto',life:'bio',value:bio[2]}
 const drop=body.match(/^-(?:ник|нік|nick)(?: (.+))?$/iu)
 if(drop)return {cmd:'nick',life:'bio',drop:true,value:drop[1]}
 if(/^(мои ники|ники|мої ніки|ніки|my nicks)$/.test(text))return {cmd:'nick',life:'bio',list:true}
 if(/^(мои награды|награды|мої нагороди|нагороди|my awards|awards)$/.test(text))return {cmd:'awards',life:'awards'}
 const take=text.match(/^(?:забрать награду|забрати нагороду|remove award)(?: (\d{1,2}))?$/u)
 if(take)return {cmd:'award',life:'awards',take:+take[1]||1}
 if(/^(\+|спасибо|дякую|thanks)$/.test(text))return {cmd:'thanks',life:'rep'}
 const award=body.match(/^(?:наградить|нагородити|award) (.+)$/iu)
 if(award)return {cmd:'award',life:'awards',value:award[1]}
 if(/^(мой брак|мій шлюб|my marriage)$/.test(text))return {cmd:'marriage',life:'pairs'}
 if(/^(свидетельство|свідоцтво|certificate)$/.test(text))return {cmd:'certificate',life:'pairs'}
 if(/^(брак|шлюб|marry)$/.test(text))return {cmd:'marry',life:'pairs'}
 const plain=text.replace(/[^\p{L}\p{N}]+$/u,'')
 if(/^(развод|розлучення|divorce)$/.test(plain))return {cmd:'divorce',life:'pairs'}
 // Люди пишут «хочу развод» и «разведи нас», а не точное слово. Без пары на такое молчим: loose.
 if(parting.test(plain))return {cmd:'divorce',life:'pairs',loose:true}
 const prize=body.match(/^(?:розыгрыш|розіграш|giveaway) (.+)$/iu)
 if(prize)return {cmd:'draw',life:'draw',value:prize[1]}
}
// Ник, девиз и награды нужны профилю, поэтому включены сразу. Остальное включает владелец.
import {enabled as lifeOn} from './features.mjs'
export {lifeOn}
const day=t=>new Intl.DateTimeFormat('ru',{timeZone:'Europe/Kyiv'}).format(t*1000)
const medal=i=>['🥇','🥈','🥉'][i]||'🎖'
const partner=(c,u)=>'pair:'+c+':'+u
const profileKey=(c,u)=>'bio:'+c+':'+u
export const nickname=(db,c,id)=>lifeOn(db.cfg(c),'bio')&&db.get(profileKey(c,id),{}).nick||''
export function lifeProfile(db,c,id,tr){
 const cfg=db.cfg(c),flags={...cfg.flags,bio:lifeOn(cfg,'bio'),awards:lifeOn(cfg,'awards')},lines=[]
 if(flags.bio||flags.rep||flags.awards){
   const x=db.get(profileKey(c,id),{})
   if(flags.bio&&x.motto)lines.push('💭 <i>'+escape(x.motto)+'</i>')
   if(flags.rep)lines.push('💛 '+tr('Репутация','Репутація','Reputation')+' · '+(x.rep||0))
   if(flags.awards&&x.awards?.length){
     const last=x.awards.slice(-3),more=x.awards.length-last.length
     lines.push('🏆 '+tr('Награды','Нагороди','Awards')+' · '+last.map(a=>escape(a.t||a)).join(' · ')+(more?tr(' и ещё ',' і ще ',' and ')+more+tr('','',' more'):''))
   }
 }
 const pair=flags.pairs&&db.get(partner(c,id))
 if(pair)lines.push('💍 '+tr('Пара','Пара','Partner')+' · '+[person(pair.id,pair.name),duration(pair.doc,cfg.lang)].filter(Boolean).join(' · '))
 return lines
}
const valid=(m,s,max)=>[...s].length<=max&&!m.entities?.some(e=>['url','text_link','mention','email'].includes(e.type))&&
 !/@|:\/\/|(?:https?|tg|mailto):|[\p{L}\d-]\s*[.。]\s*[\p{L}\d-]/iu.test(s.normalize('NFKC').replace(/\p{Cf}/gu,''))
export async function life(ctx,item,op,k){
 const {db,j,actor,chat:c,tr,m,cmd,send,card,ack}=ctx,cfg=db.cfg(c)
 const feature=item?.life||cmd.life
 if(j.finishDraw)return finishDraw(ctx)
 // Раздел могли выключить уже после свадьбы. Развестись можно всегда, иначе пара застрянет.
 const leaving=cmd.cmd==='divorce'||op==='end'||op==='skip'&&!!item?.token
 if(c>=0||!working(cfg)||!lifeOn(cfg,feature)&&!leaving)return item?ack('⛔'):undefined
 if(item?.life==='draw')return draw(ctx,item)
 const reply=text=>{
   j.lifeReply=text
   return send(text,{parse_mode:'HTML'})
 }
 const level=rank(db,c,actor,cfg)
 if(item){
   if(!db.get(k))return ack('⏳')
   db.del(k)
   if(op==='skip'&&item.token)return ack('✓')
   const a=partner(c,item.a),b=partner(c,item.b)
   const left=db.get(a),right=db.get(b)
   if(op==='skip')j.lifeReply=scene(tr,item,op)
   else if(op==='accept'){
     if(left||right||rank(db,c,item.a,cfg)<threshold(cfg,'marry'))return ack('⛔')
     const {a:one,b:two,an,bn}=item
     const doc=issue(db,c,{a:one,b:two,an,bn},Date.now())
     db.set(a,{id:two,name:bn,token:k,doc});db.set(b,{id:one,name:an,token:k,doc})
     j.lifeReply=scene(tr,item,op)+'\n\n'+certificate(ctx,doc)
   }else{
     if(!left||!right||left.token!==item.token||right.token!==item.token||level<threshold(cfg,'divorce'))return ack('⛔')
     j.lifeReply=scene(tr,item,op)+(left.doc?'\n'+certificate(ctx,left.doc,true):'')
     db.del(a);db.del(b)
   }
   await ack('✓');return reply(j.lifeReply)
 }
 if(cmd.cmd!=='marriage'&&level<threshold(cfg,cmd.cmd==='certificate'?'marry':cmd.cmd))return
 const bad=()=>reply(tr('Проверь длину и убери ссылки.','Перевір довжину й прибери посилання.','Check the length and remove links.'))
 const saved=()=>reply(tr('✓ Сохранила','✓ Зберегла','✓ Saved'))
 if(feature==='draw')return draw(ctx)
 if(feature==='notes'){
   const key='notes:'+c,notes=db.get(key,[])
   const note=notes.find(x=>x.key===cmd.key)
   if(cmd.cmd==='writeNote'){
     if(!cmd.value||cmd.value.length>3000||!note&&notes.length>=100)return reply(tr('До 100 заметок по 3000 знаков.',
       'До 100 нотаток по 3000 знаків.','Up to 100 notes of 3000 characters each.'))
     if(note)note.value=cmd.value
     else notes.push({key:cmd.key,value:cmd.value})
     db.set(key,notes);return saved()
   }
   if(cmd.cmd==='listNotes'){
     for(let i=0;i<notes.length;i+=50)await send(notes.slice(i,i+50).map(x=>x.key).join('\n'))
     if(notes.length)return
   }
   return reply(note?'<b>'+escape(note.key)+'</b>\n'+escape(note.value):tr('Заметок не нашла.','Нотаток не знайшла.','No notes found.'))
 }
 if(feature==='bio'){
   const key=profileKey(c,actor),data=db.get(key,{})
   if(cmd.cmd==='nick'){
     const nicks=data.nicks||(data.nick?[data.nick]:[]),same=x=>nicks.findIndex(n=>n.toLowerCase()===String(x||'').toLowerCase())
     const list=()=>nicks.map(n=>(n===data.nick?'✅ ':'▫️ ')+escape(n)).join('\n')
     if(cmd.list)return reply(nicks.length?'🏷 <b>'+tr('Твои ники','Твої ніки','Your nicks')+' · '+nicks.length+'/5</b>\n<blockquote>'+list()+'</blockquote>\n'+
       tr('Поставить другой: +ник '+escape(nicks[0])+'\nУбрать: -ник '+escape(nicks[0]),'Поставити інший: +нік '+escape(nicks[0])+'\nПрибрати: -нік '+escape(nicks[0]),
         'Switch: +nick '+escape(nicks[0])+'\nRemove: -nick '+escape(nicks[0])):
       tr('Ников пока нет. Напиши: +ник Сова','Ніків поки немає. Напиши: +нік Сова','No nicks yet. Try: +nick Owl'))
     if(cmd.drop){
       const i=same(cmd.value||data.nick)
       if(i<0)return reply(tr('Такого ника у тебя нет.','Такого ніка в тебе немає.','You have no such nick.'))
       const [gone]=nicks.splice(i,1)
       if(data.nick===gone)data.nick=nicks[0]
       data.nicks=nicks;db.set(key,data)
       return reply(tr('🏷 Ник убран · ','🏷 Нік прибрано · ','🏷 Nick removed · ')+escape(gone))
     }
     if(!valid(m,cmd.value,32))return bad()
     const i=same(cmd.value)
     if(i<0&&nicks.length>=5)return reply(tr('Уже 5 ников, больше нельзя. Убери лишний: -ник ','Вже 5 ніків, більше не можна. Прибери зайвий: -нік ',
       'You already have 5 nicks. Remove one: -nick ')+escape(nicks[0]))
     if(i<0)nicks.push(cmd.value)
     data.nick=i<0?cmd.value:nicks[i];data.nicks=nicks;db.set(key,data)
     return reply(tr('🏷 Теперь в профиле ты · ','🏷 Тепер у профілі ти · ','🏷 Your profile name is now · ')+'<b>'+escape(data.nick)+'</b>')
   }
   if(!valid(m,cmd.value,100))return bad()
   db.set(key,{...data,motto:cmd.value});return saved()
 }
 const cancel=[tr('Отмена','Скасувати','Cancel'),'skip']
 if(['divorce','marriage','certificate'].includes(cmd.cmd)){
   const p=db.get(partner(c,actor))
   if(!p&&(cmd.loose&&!cmd.direct||!lifeOn(cfg,feature)))return
   if(!p)return reply(tr('У тебя нет пары.','У тебе немає пари.','You have no partner.'))
   if(cmd.cmd==='marriage')return reply(['💍 '+person(p.id,p.name),duration(p.doc,ctx.lang)].filter(Boolean).join(' · '))
   if(cmd.cmd==='certificate'){
     if(!p.doc){
       const other=db.get(partner(c,p.id))
       if(other?.id!==actor)return
       other.doc=p.doc=issue(db,c,{a:actor,b:p.id,an:other.name,bn:p.name})
       db.set(partner(c,p.id),other);db.set(partner(c,actor),p)
     }
     return reply(certificate(ctx,p.doc))
   }
   j.ttl='talk'
   return card(c,tr('💔 Расторгнуть брак?\nНажать может любой из вас двоих. На решение 10 минут.','💔 Розірвати шлюб?\nНатиснути може будь-хто з вас двох. На рішення 10 хвилин.','💔 End the marriage?\nEither of you can tap. You have 10 minutes.'),
     {life:feature,a:actor,an:m.from.first_name,b:p.id,bn:p.name,pair:[actor,p.id],token:p.token},[[[tr('💔 Развестись','💔 Розлучитися','💔 Divorce'),'end'],cancel]],600)
 }
 if(cmd.cmd==='awards'){
   const o=m.reply_to_message?.from,who=o&&!o.is_bot&&m.reply_to_message.chat?.id===c&&!m.reply_to_message.sender_chat?o:m.from
   const list=db.get(profileKey(c,who.id),{}).awards||[],name=escape(nickname(db,c,who.id)||who.first_name)
   if(!list.length)return reply('🏆 <b>'+name+'</b>\n'+tr('Полка пока пустая. Но пыль с неё уже вытерта.','Полиця поки порожня. Але пил уже витерто.','The shelf is empty for now. Freshly dusted, though.'))
   return reply('🏆 <b>'+tr('Награды','Нагороди','Awards')+' · '+name+'</b>\n<blockquote'+(list.length>5?' expandable':'')+'>'+
     list.map((a,i)=>medal(i)+' <b>'+escape(a.t||a)+'</b>'+(a.t?'\n<i>'+tr('от ','від ','from ')+escape(a.by)+' · '+day(a.at)+'</i>':'')).join('\n')+'</blockquote>\n'+
     tr('Всего на полке: ','Усього на полиці: ','On the shelf: ')+list.length+'/10')
 }
 const r=m.reply_to_message,u=r?.from
 if(!u?.id||r.chat?.id!==c||r.sender_chat||u.is_bot||u.id===actor)return
 const key=profileKey(c,u.id),data=db.get(key,{})
 if(feature==='rep'){
   const limit='thanks:'+c+':'+actor+':'+u.id
   if(db.get(limit,0)>now())return
   db.set(limit,now()+3600);data.rep=(data.rep||0)+1
   db.set(key,data);return reply('💛 '+person(u.id,u.first_name)+' · +1')
 }
 if(feature==='awards'){
   data.awards??=[]
   if(cmd.take){
     const [gone]=data.awards.splice(cmd.take-1,1)
     if(!gone)return reply(tr('Такой награды нет.','Такої нагороди немає.','No such award.'))
     db.set(key,data)
     return reply('🏆 '+person(u.id,u.first_name)+tr(' · награда снята: ',' · нагороду знято: ',' · award removed: ')+escape(gone.t||gone))
   }
   if(cmd.value.trim().split(/\s+/).length>3||!valid(m,cmd.value,40))return reply(tr('До трёх слов и без ссылок. Например: Наградить душа чата',
     'До трьох слів і без посилань. Наприклад: Нагородити душа чату','Three words at most, no links. For example: Award chat legend'))
   if(data.awards.length>=10)return reply(tr('Уже есть 10 наград.','Уже є 10 нагород.','Already has 10 awards.'))
   data.awards.push({t:cmd.value,by:m.from.first_name||'',at:now()});db.set(key,data)
   return reply(medal(data.awards.length-1)+' '+person(u.id,u.first_name)+tr(' получает награду',' отримує нагороду',' receives an award')+
     '\n<blockquote><b>'+escape(cmd.value)+'</b></blockquote>\n'+tr('Аплодисменты! Все на полке: «Мои награды»','Оплески! Усі на полиці: «Мої нагороди»','Applause! See them all: “My awards”'))
 }
 if(db.get(partner(c,actor))||db.get(partner(c,u.id)))return
 j.ttl='keep'
 const offer={life:feature,a:actor,an:m.from.first_name,b:u.id,bn:u.first_name,actor:u.id}
 await card(c,j.offer??=scene(tr,offer,'offer'),offer,
   [[[tr('💍 Да!','💍 Так!','💍 Yes!'),'accept'],[tr('🙈 Нет','🙈 Ні','🙈 No'),'skip']]],600,{parse_mode:'HTML'})
 const offerKey='card:'+j.token,proposal=db.get(offerKey)
 db.persist({id:-7100000000000-j.id,m:{chat:m.chat,from:m.from,date:m.date},started:true,wedding:offerKey},proposal.expires-now())
 await db.schedule(proposal.expires)
}
export async function timeout(ctx){
 const {db,j,chat,tr,call}=ctx,item=db.get(j.wedding)
 if(!item||!working(db.cfg(chat))||!lifeOn(db.cfg(chat),'pairs'))return
 await call('editMessageText',{chat_id:chat,message_id:item.card,text:scene(tr,item,'timeout'),parse_mode:'HTML',reply_markup:{inline_keyboard:[]}})
 db.del(j.wedding)
}
