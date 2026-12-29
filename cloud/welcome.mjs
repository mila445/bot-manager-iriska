import {bind,linkProblem,sources} from './journal.mjs'
import {parts,show} from './rulebook.mjs'
import {permitted} from './features.mjs'
import {settings} from './warnings.mjs'
import {features,enabled} from './features.mjs'
import {creator,rank} from './ranks.mjs'
import {say} from './voice.mjs'
import {escape,languages} from './menu.mjs'
import {person} from './person.mjs'
export function greeting(cfg,users,tr){
 const label=u=>u.first_name?.replace(/[\p{Cf}\p{Cc}\p{Z}\p{M}⠀ㅤ]/gu,'')?u.first_name:
   u.username?'@'+u.username:tr('новичок','новачок','newcomer')
 const names=Array.isArray(users)?users.slice(0,5).map(u=>person(u.id,label(u))).join(', ')+
   (users.length>5?tr(' и ещё ',' і ще ',' and ')+(users.length-5)+tr('','',' more'):''):escape(users)
 let text=cfg.welcome||tr('Привет, {имя}! Добро пожаловать в «{чат}»','Привіт, {имя}! Вітаємо в «{чат}»','Hello, {имя}! Welcome to “{чат}”')
 if(!text.includes('{имя}'))text='{имя}, '+text
 const html=escape(text).replace(/\{(имя|чат)\}/g,(_,k)=>k==='имя'?names:escape(cfg.title||tr('наш чат','наш чат','our chat')))
 return html.length<4000?html:names+', '+escape(text.replace(/\{(имя|чат)\}/g,''))
}
export function departed(db,c,id){
 const k='joins:'+c,g=db.get(k)
 if(!g?.names[id])return
 delete g.names[id]
 if(g.order)g.order=g.order.filter(x=>x!==id)
 if(Object.keys(g.names).length)db.set(k,g)
 else db.del(k)
}
export async function gather(db,action,raid){
 const {m,id}=action,c=m.chat.id,k='joins:'+c,now=Math.floor(Date.now()/1000)
 const group=db.get(k,{id,names:{}})
 if(raid){db.del(k);return}
 group.order??=Object.keys(group.names).map(Number)
 for(const {id,is_bot,first_name,username} of m.new_chat_members)if(!is_bot&&!group.names[id]){
   group.names[id]={id,first_name,username}
   group.order.push(id)
 }
 if(!Object.keys(group.names).length)return
 db.set(k,group)
 if(group.id===id){
   db.persist({id,cmd:{cmd:'greet'},m:{chat:m.chat,from:{id:0},date:now}},10)
   await db.schedule(now+10)
 }
}
export async function welcome(ctx){
 const {db,j,chat,send,tr,call,cmd,ack,m}=ctx
 const k='joins:'+chat,cfg=db.cfg(chat),group=db.get(k)
 if(cmd.cmd==='greet'){
   if(group?.id!==j.id||!enabled(cfg,'welcome'))return
   j.ttl='welcome'
   if(cfg.lastGreeting){
     try{await call('deleteMessages',{chat_id:chat,message_ids:[cfg.lastGreeting]})}catch(e){if(!e.permanent)throw e}
   }
   const result=await send(greeting({...cfg,title:cfg.title||m.chat.title},(group.order||Object.keys(group.names)).map(id=>typeof group.names[id]==='string'?{id,first_name:group.names[id]}:group.names[id]),tr),enabled(cfg,'rules')&&parts(cfg).length?{parse_mode:'HTML',
     reply_markup:{inline_keyboard:[[{text:tr('Правила','Правила','Rules'),callback_data:'welcomeRules'}]]}}:{parse_mode:'HTML'})
   db.save(chat,{...db.cfg(chat),lastGreeting:result.message_id})
   db.del(k)
 }else if(m.data==='welcomeRules'&&cfg.lastGreeting===m.message_id){
   await ack('✓')
   if(enabled(cfg,'rules')&&enabled(cfg,'welcome')&&permitted(db,chat,ctx.actor,{cmd:'showRules'}))return show(ctx)
 }
}
export async function wizard({db,j,chat,m,actor,cmd,call,send,ack,member,env,valid,tr}){
 if(!creator(db,actor))return
 const key='wizard:'+actor
 if(cmd.cmd==='home'){
   db.set(key,{c:chat,step:0,type:m.chat.type})
   await send(say(db,j,'hello',tr))
 }
 const w=j.wizard||db.get(key)
 if(!w||sources(db,w.c).length||rank(db,w.c,actor)!==6)return
 const {c}=w,cfg=db.cfg(c)
 let warning=''
 const choices=['welcome','links','forwards','ai']
 if(m.query&&!j.wizard){
   const [,token,op,arg]=m.data.split(':')
   if(chat!==actor||token!==w.token)return ack('⏳')
   w.token=null;db.set(key,w)
   if(op==='lang')cfg.lang=arg
   if(op==='warn')settings(cfg,tr,()=>null,arg)
   if(op==='flag'){
     const k=choices[w.step-3]
     ;(cfg.flags??={})[k]=arg==='1'
     if(k==='ai')cfg.ai=arg==='1'?'review':null
   }
   if(!['check','rank','warn'].includes(op))w.step++
   if(op!=='rank')db.save(c,cfg)
   j.wizard=w
 }
 if(m.query)await ack('✓')
 tr=(r,u,e)=>cfg.lang==='uk'?u:cfg.lang==='en'?e:r
 if(m.chat_shared){
   const d=m.chat_shared.chat_id
   if(w.step!==2||m.chat_shared.request_id!==w.request)return
   try{
     const problem=await linkProblem(db,c,d,actor,valid,tr)
     if(problem)throw {permanent:true,problem}
     bind(db,c,d)
     db.save(c,{...cfg,dest:d,flags:{...cfg.flags,log:true},owner:actor,revision:(cfg.revision||0)+1})
     w.step++
   }catch(e){if(!e.permanent)throw e
     warning=e.problem||tr('Нужна закрытая группа с ботом.','Потрібна приватна група з ботом.','Choose a private group with the bot.')}
 }
 w.token=crypto.randomUUID().slice(0,10)
 const b=(text,op,arg='')=>({text,callback_data:['w',w.token,op,arg].join(':')})
 const step=tr('Шаг ','Крок ','Step ')+(w.step+1)+tr(' из ',' із ',' of ')+'8\n'
 let text='',rows=[]
 if(!w.step){text='🌐 Мова групи · Язык группы · Group language';rows=languages.map((x,i)=>[b(x,'lang',['uk','ru','en'][i])])}
 if(w.step===1){
   let a={},info={}
   try{a=await member(c,+env.BOT_ID);info=await call('getChat',{chat_id:c})}catch(e){if(!e.permanent)throw e}
   const ok=a.can_delete_messages&&a.can_restrict_members
   text=ok?tr('✅ Прав хватает: могу удалять сообщения и блокировать. Жми «Пропустить», идём дальше.',
     '✅ Прав вистачає: можу видаляти повідомлення й блокувати. Тисни «Пропустити», йдемо далі.','✅ I have the rights I need. Tap Skip to continue.'):tr(
     'Дай мне права удалять сообщения и блокировать участников.','Дай права видаляти повідомлення й блокувати учасників.',
     'Allow me to delete messages and restrict members.')
   if((info.type||w.type)!=='supergroup'||w.type==='group'&&!info.id)text+='\n'+tr('Для супергруппы включи видимую историю для новичков.',
     'Увімкни видиму історію для новачків.','Enable visible history for newcomers to upgrade.')
   rows.push([b(tr('Проверить ещё раз','Перевірити знов','Check again'),'check')])
 }
 if(w.step===2){
   text=step+(warning?warning+'\n':'')+tr('Выбери закрытую группу для журнала.','Обери закриту групу для журналу.','Select a private group for logs.')+
     tr(' Можно пропустить, если архив не нужен.',' Можна пропустити, якщо архів не потрібен.',' Skip this if you don’t need an archive.')
   text+='\n'+tr('Нажми кнопку „📒 Журнал“ внизу экрана, на месте клавиатуры.','Натисни «📒 Журнал» унизу замість клавіатури.','Tap 📒 Log at the bottom in place of the keyboard.')
   w.request=j.id%2147483647
   db.set(key,w)
   await send(text,{reply_markup:{keyboard:[[{text:tr('📒 Журнал','📒 Журнал','📒 Log'),
     request_chat:{request_id:w.request,chat_is_channel:false,chat_has_username:false,bot_is_member:true}}],[{text:'🍬 Меню'}]],resize_keyboard:true}},actor)
 }
 if(choices[w.step-3]){
   const feature=features.find(x=>x.key===choices[w.step-3])
   text=tr(...feature.name)+'\n'+tr(...feature.info)+'. '+tr(...feature.example)
   rows.push([b(tr('Включить','Увімкнути','Enable'),'flag','1'),b(tr('Выключить','Вимкнути','Disable'),'flag','0')])
 }
 if(w.step===7){
   const panel=settings(cfg,tr,(t,x)=>b(t,'warn',x))
   text=panel.text;rows=panel.rows
 }
 if(w.step<8&&w.step!==2){
   const why=w.step===0?tr('Выбери язык ответов. Пропустишь — останется текущий.','Обери мову відповідей. Пропустиш — лишиться поточна.','Choose the language of replies. Skip to keep the current one.'):
     w.step===1?tr('Без прав наказания не сработают.','Без прав покарання не діятимуть.','Without permissions I cannot enforce sanctions.'):
     tr('«Пропустить» оставит текущую настройку.','«Пропустити» залишить поточне налаштування.','Skip keeps the current setting.')
   text=step+text+'\n'+why
 }
 if(w.step<8){rows.push([b(tr('Пропустить','Пропустити','Skip'),'skip')]);db.set(key,w)}
 else{
   db.del(key);db.del('keyboard:'+actor)
   const x=db.cfg(c)
   text='🍬 '+tr('Готово','Готово','Done')+' · '+(x.title?x.title+' · '+c:c)+'\n'+features.filter(f=>choices.includes(f.key)||
     f.key==='log').map(f=>((f.key==='log'?x.dest:enabled(x,f.key))?'✅ ':'❌ ')+tr(...f.name)).join('\n')
   text+='\n'+tr('Ранги раздаются в чате. Ответь человеку «Повысить 3».','Ранги надають у чаті. Відповідай «Підвищити 3».',
     'Grant ranks in the chat. Reply with Promote 3.')
   text+='\n'+settings(x,tr,()=>null).text
   text+='\n🔎 '+tr('Сначала проверь список команд в группе. Напиши «Помощь».','Спершу перевір команди в групі. Напиши «Допомога».',
     'Try the commands in the group first. Type Help.')
 }
 const reply_markup={inline_keyboard:rows}
 if(m.query)return call('editMessageText',{chat_id:actor,message_id:m.message_id,text,reply_markup})
 return send(text,{reply_markup},actor)
}
