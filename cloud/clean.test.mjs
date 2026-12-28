import {live,assert} from './live.mjs'
live('Фильтры ссылок и пересылок, исключения',async f=>{
 f.config({flags:{links:true,forwards:true},ranks:{6:{n:2},7:{n:1}}})
 for(const id of [3,6,7])await f.send('скрыто',id,{entities:[{type:'text_link',url:'https://example.invalid'}]})
 await f.send('зайди на сайт завтра @someone',8)
 await f.run({update_id:99,edited_message:f.msg('t.me/test',9)})
 await f.send('текст',10,{forward_origin:{type:'user'}})
 await f.reply('цитата',11)
 assert.deepEqual(f.list('deleteMessages').flatMap(x=>x.message_ids),[3,5,6])
 assert.equal(f.list('sendMessage').length,1)
})
live('500 голосовых, подтверждение после сна',async f=>{
 for(let i=0;i<500;i++)await f.send('',4,{voice:{}})
 f.reset();await f.send('Ириска очистить голосовые');assert.match(f.last().text,/500/)
 await f.tick();await f.card('clear',1)
 assert.equal(f.list('deleteMessages').flatMap(x=>x.message_ids).length,500)
 assert.ok(f.list('sendMessage').some(x=>x.chat_id===-1002&&x.text.includes('500')))
})
