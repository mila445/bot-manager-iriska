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
 bio:'+ник Сова · +девиз Люблю чай|+нік Сова · +девіз Люблю чай|+nick Owl · +motto Tea lover',
 rep:'Спасибо или + ответом|Дякую або + у відповідь|Reply with thanks or +',
 awards:'Наградить за помощь|Нагородити за допомогу|Award for helping',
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
   const on=cfg.flags?.[k]
   rows.push([b((on?'✅ ':'○ ')+tr(...name.split('|')),'life.'+k+'.'+Number(!on))])
   lines.push('• '+tr(...samples[k].split('|')))
 }
 return {title:tr('🌿 Жизнь чата','🌿 Життя чату','🌿 Community'),body:lines.join('\n'),rows,back:'settings'}
}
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
 if(/^(\+|спасибо|дякую|thanks)$/.test(text))return {cmd:'thanks',life:'rep'}
 const award=body.match(/^(?:наградить|нагородити|award) (.+)$/iu)
 if(award)return {cmd:'award',life:'awards',value:award[1]}
 if(/^(брак|шлюб|marry)$/.test(text))return {cmd:'marry',life:'pairs'}
 if(/^(развод|розлучення|divorce)$/.test(text))return {cmd:'divorce',life:'pairs'}
 const prize=body.match(/^(?:розыгрыш|розіграш|giveaway) (.+)$/iu)
 if(prize)return {cmd:'draw',life:'draw',value:prize[1]}
}
const partner=(c,u)=>'pair:'+c+':'+u
const profileKey=(c,u)=>'bio:'+c+':'+u
export function lifeProfile(db,c,id,tr){
 const flags=db.cfg(c).flags||{},lines=[]
 if(flags.bio||flags.rep||flags.awards){
   const x=db.get(profileKey(c,id),{})
   if(flags.bio&&x.nick)lines.push('🏷 '+escape(x.nick))
   if(flags.bio&&x.motto)lines.push('💭 '+escape(x.motto))
   if(flags.rep)lines.push('💛 '+tr('Репутация','Репутація','Reputation')+' · '+(x.rep||0))
   if(flags.awards&&x.awards?.length)lines.push('🏅 '+x.awards.map(a=>escape(a)).join(' · '))
 }
 const pair=flags.pairs&&db.get(partner(c,id))
 if(pair)lines.push('💍 '+tr('Пара','Пара','Partner')+' · '+person(pair.id,pair.name))
 return lines
}
const valid=(m,s,max)=>[...s].length<=max&&!m.entities?.some(e=>['url','text_link','mention','email'].includes(e.type))&&
 !/@|:\/\/|(?:https?|tg|mailto):|[\p{L}\d-]\s*[.。]\s*[\p{L}\d-]/iu.test(s.normalize('NFKC').replace(/\p{Cf}/gu,''))
export async function life(ctx,item,op,k){
 const {db,j,actor,chat:c,tr,m,cmd,send,card,ack}=ctx,cfg=db.cfg(c)
 const feature=item?.life||cmd.life
 if(j.finishDraw)return finishDraw(ctx)
 if(c>=0||!working(cfg)||!cfg.flags?.[feature])return item?ack('⛔'):undefined
 if(item?.life==='draw')return draw(ctx,item)
 const reply=text=>{
   j.lifeReply=text
   return send(text,{parse_mode:'HTML'})
 }
 const level=rank(db,c,actor,cfg)
 if(item){
   if(!db.get(k))return ack('⏳')
   db.del(k)
   if(op==='skip')return ack('✓')
   const a=partner(c,item.a),b=partner(c,item.b)
   const left=db.get(a),right=db.get(b)
   if(op==='accept'){
     if(left||right||rank(db,c,item.a,cfg)<threshold(cfg,'marry'))return ack('⛔')
     db.set(a,{id:item.b,name:item.bn,token:k});db.set(b,{id:item.a,name:item.an,token:k})
   }else{
     if(!left||!right||left.token!==item.token||right.token!==item.token||level<threshold(cfg,'divorce'))return ack('⛔')
     db.del(a);db.del(b)
   }
   j.lifeReply=(op==='accept'?tr('💍 Теперь вместе','💍 Тепер разом','💍 A new couple'):tr('Брак расторгнут','Шлюб розірвано','Divorced'))+
     ' · '+person(item.a,item.an)+' + '+person(item.b,item.bn)
   await ack('✓');return reply(j.lifeReply)
 }
 if(level<threshold(cfg,cmd.cmd))return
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
   if(!valid(m,cmd.value,cmd.cmd==='nick'?32:100))return bad()
   const key=profileKey(c,actor)
   db.set(key,{...db.get(key,{}),[cmd.cmd]:cmd.value});return saved()
 }
 const cancel=[tr('Отмена','Скасувати','Cancel'),'skip']
 if(cmd.cmd==='divorce'){
   const p=db.get(partner(c,actor))
   if(!p)return reply(tr('У тебя нет пары.','У тебе немає пари.','You have no partner.'))
   j.ttl='talk'
   return card(c,tr('Расторгнуть брак?','Розірвати шлюб?','End the marriage?'),
     {life:feature,a:actor,an:m.from.first_name,b:p.id,bn:p.name,actor,token:p.token},[[[tr('Подтвердить','Підтвердити','Confirm'),'end'],cancel]],600)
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
   if(!valid(m,cmd.value,100))return bad()
   data.awards??=[]
   if(data.awards.length>=10)return reply(tr('Уже есть 10 наград.','Уже є 10 нагород.','Already has 10 awards.'))
   data.awards.push(cmd.value);db.set(key,data)
   return reply('🏅 '+person(u.id,u.first_name)+' · '+escape(cmd.value))
 }
 if(db.get(partner(c,actor))||db.get(partner(c,u.id)))return
 j.ttl='talk'
 const question='💍 '+person(actor,m.from.first_name)+tr(' предлагает заключить брак.',' пропонує укласти шлюб.',' proposes marriage.')+
   '\n'+person(u.id,u.first_name)+tr(', согласны?',', погоджуєтеся?',', do you accept?')
 return card(c,question,{life:feature,a:actor,an:m.from.first_name,b:u.id,bn:u.first_name,actor:u.id},
   [[[tr('Согласиться','Погодитись','Accept'),'accept'],cancel]],600,{parse_mode:'HTML'})
}
