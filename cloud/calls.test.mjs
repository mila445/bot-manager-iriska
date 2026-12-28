import {live,assert} from './live.mjs'
live('Сломанный журнал не мешает наказать, владельцу одно предупреждение',async f=>{
 f.handle=(k,p)=>k==='getChat'&&p.chat_id===-1002?{ok:false,error_code:403}:null
 for(let i=0;i<2;i++){await f.reply('Мут 5');await f.tick(3)}
 assert.equal(f.list('restrictChatMember').length,2)
 assert.equal(f.list('sendMessage').filter(x=>x.chat_id===1).length,1)
})
live('30 подозрений, пять зовов, одно упоминание',async f=>{
 f.config({policy:{rules:[['word','спам','review']]},ranks:{4:{n:2,name:'Мод'}}})
 for(let i=0;i<30;i++){await f.send('спам',10+i);await f.tick(2)}
 assert.equal(f.list('sendMessage').length,5)
 assert.equal(f.list('sendMessage').filter(x=>x.text.includes('tg://')).length,1)
})
live('Сообщение исчезло до решения',async f=>{
 await f.reply('Жалоба',8)
 f.handle=k=>k==='forwardMessage'?{ok:false,error_code:400}:null
 await f.press(/^Мут/,1);await f.tick(3)
 assert.equal(f.list('restrictChatMember').length,1)
 assert.ok(f.list('sendMessage').some(x=>x.chat_id===-1002&&/уже удалено/.test(x.text)))
})
