import {live,assert} from './live.mjs'
live('50 входов и особые символы',async f=>{
 f.config({flags:{welcome:true},welcome:'Привет, {имя}! {чат}'})
 for(let i=0;i<50;i++)await f.send('',7,{new_chat_members:[{id:100+i,first_name:'<>&'}]})
 f.reset();await f.tick(10)
 assert.equal(f.list('sendMessage').length,1);assert.match(f.last().text,/&lt;&gt;&amp;/)
})
live('Создатель начинает настройку и проверяет права',async f=>{
 await f.run({update_id:55,my_chat_member:{chat:{id:-77,type:'group'},from:{id:1},old_chat_member:{status:'left'},new_chat_member:{status:'member'}}})
 assert.equal(f.last().chat_id,1)
 await f.press(/Русский/);assert.match(f.calls.findLast(x=>x.method==='editMessageText').text,/истори/)
})
live('Приветствие молчит при рейде',async f=>{
 f.config({flags:{welcome:true},policy:{raid:[3,30,'review']}})
 for(let i=0;i<8;i++)await f.send('',4,{new_chat_members:[{id:10+i}]})
 await f.tick(12)
 assert.equal(f.list('sendMessage').filter(x=>x.chat_id===f.chat&&!x.reply_markup).length,0)
})
live('Создатель сохраняет журнал и продолжает с того же шага после сна',async f=>{
 const c=-1009
 await f.run({update_id:90,my_chat_member:{chat:{id:c,type:'supergroup'},from:{id:1},old_chat_member:{status:'left'},new_chat_member:{status:'member'}}})
 await f.press(/Русский/)
 await f.press(/Пропустить/)
 await f.tick(2)
 const a=f.list('sendMessage').find(x=>x.reply_markup?.keyboard?.[0][0]?.request_chat)
 assert.ok(a)
 f.reset();f.chat=1;await f.tick(2)
 await f.send('',1,{chat_shared:{chat_id:-1010,request_id:a.reply_markup.keyboard[0][0].request_chat.request_id}})
 assert.equal(f.e.cfg(c).dest,-1010)
 assert.match(f.last().text,/Приветствие/)
 await f.tick(2);await f.press(/Включить/)
 assert.equal(f.e.cfg(c).flags.welcome,true)
})
