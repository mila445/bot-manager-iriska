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
