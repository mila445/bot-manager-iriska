import {live,assert} from './live.mjs'
const setup=f=>f.config({title:'Чай',timers:{notice:0},policy:{raid:[8,20,'review']}})
const drain=async f=>{for(let i=0;i<30;i++)await f.tick(2)}
const removed=f=>f.list('deleteMessages').flatMap(x=>x.message_ids)
live('500 реплик, сон и отмена волны',async f=>{
 setup(f)
 for(let i=0;i<500;i++){
   await f.send('налетели всем чатом',10+i%47)
   if(i===250)f.reset()
 }
 await drain(f)
 assert.equal(new Set(removed(f)).size,500)
 assert.equal(f.list('deleteMessages').length,5)
 assert.equal(f.list('restrictChatMember').length,47)
 assert.equal(f.list('forwardMessage').length,1)
 assert.equal(f.list('sendMessage').filter(x=>x.chat_id===-1002).length,1)
 assert.match(f.list('editMessageText').at(-1).text,/500/)
 await f.press(/не рейд/);await drain(f)
 assert.equal(f.list('restrictChatMember').filter(x=>x.permissions.can_send_messages).length,47)
})
for(const old of [true,false])live('Поздравления, старожилы '+old,async f=>{
 setup(f)
 for(let i=10;i<20;i++){
   if(old)f.e.exec('INSERT INTO people(c,u,since,total) VALUES(?,?,?,10)',f.chat,i,Math.floor(Date.now()/1000)-90000)
   await f.send('С Новым годом!',i)
 }
 await drain(f)
 assert.equal(removed(f).length,old?0:10)
 assert.equal(f.list('restrictChatMember').length,0)
})
live('Доступ к бану, подтверждение, две волны и остановка',async f=>{
 setup(f)
 for(let i=10;i<18;i++)await f.send('Привет друзья',i)
 await drain(f)
 await f.press(/Бан всем/,8);await f.tick(6)
 assert.equal(f.list('banChatMember').length,0)
 await f.press(/Бан всем/);await f.tick(6)
 const confirm=f.calls.findLast(x=>x.method==='editMessageText').reply_markup.inline_keyboard[0][0]
 await f.click(confirm);await f.tick(6);await f.click(confirm);await f.tick(6)
 assert.equal(f.list('banChatMember').length,8)
 for(let i=20;i<28;i++)await f.send('Привет друзья',i)
 await drain(f);assert.equal(f.list('forwardMessage').length,2)
 for(let i=30;i<38;i++)await f.send('Другая волна',i)
 f.config({flags:{raid:false}});await drain(f)
 assert.equal(f.list('forwardMessage').length,2)
})
live('Старожилы, команда и исключения внутри волны',async f=>{
 f.config({timers:{notice:0},policy:{raid:[3,20,'review'],except:[15]},ranks:{14:{n:1}}})
 f.e.exec('INSERT INTO people(c,u,since,total) VALUES(?,?,?,15)',f.chat,13,Math.floor(Date.now()/1000)-95000)
 for(let i=10;i<16;i++)await f.send('Налёт всем сюда @fox',i)
 await drain(f)
 assert.equal(removed(f).length,4)
 assert.deepEqual(f.list('restrictChatMember').map(x=>x.user_id),[10,11,12])
})
live('Обычная серия сохраняет одно доказательство и меняет счётчик',async f=>{
 f.config({policy:{spam:[3,30,'delete']}})
 for(let i=0;i<6;i++){await f.send('повтор',10);await f.tick(2)}
 assert.equal(f.list('forwardMessage').length,1)
 assert.match(f.list('editMessageText').at(-1)?.text,/6/)
})
live('Вступления вперемешку с беседой и перезапуском',async f=>{
 setup(f)
 for(let i=10;i<18;i++){
   await f.send('',i,{new_chat_members:[{id:i}]})
   await f.tick(1);await f.send('чай',21);f.reset()
 }
 await drain(f)
 assert.equal(f.list('sendMessage').filter(x=>/Вступления · 8/.test(x.text)).length,1)
})
live('После сна внутри рейда приветствие молчит',async f=>{
 setup(f);f.config({flags:{welcome:true}})
 for(let i=10;i<18;i++)await f.send('Налетаем вместе',i)
 f.reset();await f.send('',45,{new_chat_members:[{id:45,first_name:'Лис'}]})
 await drain(f)
 assert.ok(!f.list('sendMessage').some(x=>x.text.includes('Лис')))
})
live('Два рейда в общем журнале, отказ Telegram в удалении',async f=>{
 f.e.set('dest:-1002',[-1001,-1003])
 f.handle=(method,p)=>method==='deleteMessages'&&p.chat_id===-1003?{ok:false,error_code:403,description:'Forbidden'}:null
 for(const c of [-1001,-1003]){
   f.chat=c;setup(f);f.config({owner:1,dest:-1002,title:'Чай '+(-c)})
   for(let i=10;i<18;i++)await f.send('Налетаем вместе',i)
 }
 f.reset();await drain(f)
 const cards=f.list('sendMessage').filter(x=>x.chat_id===-1002)
 assert.equal(cards.length,2)
 assert.ok(cards.some(x=>/1003[\s\S]+Проверь права/.test(x.text)))
 assert.equal(f.list('forwardMessage').length,2)
})
live('Администратор не дополняет семерых до порога',async f=>{
 setup(f)
 for(const i of [3,10,11,12,13,14,15,16])await f.send('Повторяю привет',i)
 await f.tick(3);f.reset()
 assert.equal(removed(f).length,0)
 await f.send('Повторяю привет',17);await drain(f)
 assert.equal(removed(f).length,8)
})
