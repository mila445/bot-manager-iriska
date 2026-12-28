import {settings} from './warnings.mjs'
import {features,enabled} from './features.mjs'
import {creator,rank,assign,legend,mark} from './ranks.mjs'
import {say} from './voice.mjs'
import {escape,languages} from './menu.mjs'
export const greeting=(cfg,names,tr)=>escape((cfg.welcome||tr('Привет, малыш, добро пожаловать в чат','Привіт, малюче, ласкаво просимо до чату',
  'Hey there, welcome to the chat!')).replace(/\{(имя|чат)\}/g,(_,k)=>k==='имя'?names:cfg.title||'💬').slice(0,4000))
export async function gather(db,action,raid){
 const {m,id}=action,c=m.chat.id,k='joins:'+c,now=Math.floor(Date.now()/1000)
 const group=db.get(k,{id,names:{}})
 if(raid){db.del(k);return}
 for(const u of m.new_chat_members)if(!u.is_bot&&Object.keys(group.names).length<100)group.names[u.id]=(u.first_name||'👋').slice(0,32)
 if(!Object.keys(group.names).length)return
 db.set(k,group)
 if(group.id===id){
   db.persist({id,cmd:{cmd:'greet'},m:{chat:m.chat,from:{id:0},date:now}},10)
   await db.schedule(now+10)
 }
}
export async function welcome({db,j,chat,send,tr,call,cmd,ack,m}){
 const k='joins:'+chat,cfg=db.cfg(chat),group=db.get(k)
 if(cmd.cmd==='greet'){
   if(group?.id!==j.id||!enabled(cfg,'welcome'))return
   j.ttl='welcome'
   if(cfg.lastGreeting){
     try{await call('deleteMessages',{chat_id:chat,message_ids:[cfg.lastGreeting]})}catch(e){if(!e.permanent)throw e}
   }
   const result=await send(greeting(cfg,Object.values(group.names).join(', '),tr),cfg.rulesText?{parse_mode:'HTML',
     reply_markup:{inline_keyboard:[[{text:tr('Правила','Правила','Rules'),callback_data:'welcomeRules'}]]}}:{parse_mode:'HTML'})
   db.save(chat,{...db.cfg(chat),lastGreeting:result.message_id})
   db.del(k)
 }else if(m.data==='welcomeRules'&&cfg.lastGreeting===m.message_id){
   await ack('✓')
   await call('editMessageText',{chat_id:chat,message_id:m.message_id,text:cfg.rulesText||'—'})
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
 if(!w||rank(db,w.c,actor)!==6)return
 const {c}=w,cfg=db.cfg(c)
 let warning=''
 const choices=['welcome','links','forwards','ai']
 if(m.query&&!j.wizard){
   const [,token,op,arg]=m.data.split(':')
   if(chat!==actor||token!==w.token)return ack('⏳')
   w.token=null;db.set(key,w)
   if(op==='lang')cfg.lang=arg
   if(op==='rank')assign(db,c,actor,+arg.split('.')[0],+arg.split('.')[1],w.names?.[arg.split('.')[0]])
   if(op==='migrate')cfg.migrated=true
   if(op==='warn')settings(cfg,tr,()=>null,arg)
   if(op==='flag'){
     const k=choices[w.step-4]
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
     if(db.cfg(d).dest||db.get('dest:'+d,c)!==c||!await valid(c,d,actor))throw {permanent:true}
     if(cfg.dest&&cfg.dest!==d)db.del('dest:'+cfg.dest)
     db.set('dest:'+d,c);db.save(c,{...cfg,dest:d,flags:{...cfg.flags,log:true},owner:actor,revision:(cfg.revision||0)+1})
     w.step++
   }catch(e){if(!e.permanent)throw e
     warning=tr('Нужна закрытая группа с ботом.','Потрібна приватна група з ботом.','Choose a private group with the bot.')}
 }
 w.token=crypto.randomUUID().slice(0,10)
 const b=(text,op,arg='')=>({text,callback_data:['w',w.token,op,arg].join(':')})
 const step=tr('Шаг ','Крок ','Step ')+(w.step+1)+tr(' из ',' із ',' of ')+'9\n'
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
   w.request=j.id%2147483647
   db.set(key,w)
   await send(text,{reply_markup:{keyboard:[[{text:tr('📒 Журнал','📒 Журнал','📒 Log'),
     request_chat:{request_id:w.request,chat_is_channel:false,chat_has_username:false,bot_is_member:true}}],[{text:'🍬 Меню'}]],resize_keyboard:true}},actor)
 }
 if(w.step===3){
   text=tr('Раздай ранги. «Готово» заменит права админов рангами.','Признач ранги. «Готово» замінить права адмінів рангами.',
     'Assign ranks. Done switches admins to rank permissions.')
   const list=await call('getChatAdministrators',{chat_id:c})
   text+='\n'+legend(tr)
   w.names={}
   const current=db.cfg(c)
   for(const {user} of list)if(user.id&&!user.is_bot&&user.id!==actor){
     w.names[user.id]=user.first_name
     rows.push([b([...String(user.first_name||user.id)].slice(0,22).join(''),'check'),
       ...[1,2,3,4,5].map(n=>b(mark(current,user.id,n),'rank',user.id+'.'+n))])
   }
   rows.push([b(tr('Готово','Готово','Done'),'migrate')])
 }
 if(choices[w.step-4]){
   const feature=features.find(x=>x.key===choices[w.step-4])
   text=tr(...feature.name)+'\n'+tr(...feature.info)+'. '+tr(...feature.example)
   rows.push([b(tr('Включить','Увімкнути','Enable'),'flag','1'),b(tr('Выключить','Вимкнути','Disable'),'flag','0')])
 }
 if(w.step===8){
   const panel=settings(cfg,tr,(t,x)=>b(t,'warn',x))
   text=panel.text;rows=panel.rows
 }
 if(w.step<9&&w.step!==2)text=step+text
 if(w.step<9){rows.push([b(tr('Пропустить','Пропустити','Skip'),'skip')]);db.set(key,w)}
 else{
   db.del(key);db.del('keyboard:'+actor)
   const x=db.cfg(c)
   text='🍬 '+tr('Готово','Готово','Done')+' · '+(x.title?x.title+' · '+c:c)+'\n'+features.filter(f=>choices.includes(f.key)||
     f.key==='log').map(f=>((f.key==='log'?x.dest:enabled(x,f.key))?'✅ ':'❌ ')+tr(...f.name)).join('\n')
   text+='\n'+settings(x,tr,()=>null).text
   text+='\n🔎 '+tr('Сначала проверь список команд в группе. Напиши «Помощь».','Спершу перевір команди в групі. Напиши «Допомога».',
     'Try the commands in the group first. Type Help.')
 }
 const reply_markup={inline_keyboard:rows}
 if(m.query)return call('editMessageText',{chat_id:actor,message_id:m.message_id,text,reply_markup})
 return send(text,{reply_markup},actor)
}
