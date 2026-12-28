import {live,assert} from './live.mjs'
live('Жалобы объединяются, решение принимает один старший',async f=>{
 f.config({ranks:{7:{n:2},8:{n:5},9:{n:5}}})
 const r=f.msg('test',4)
 for(const id of [5,6])await f.send('Жалоба',id,{reply_to_message:r})
 await f.tick(2)
 const cards=f.list('sendMessage').filter(x=>x.chat_id===-1002)
 assert.equal(cards.length,1);assert.match(cards[0].text,/× 2/)
 const b=cards[0].reply_markup.inline_keyboard.flat().find(x=>/Бан/.test(x.text))
 await f.click(b,7);assert.equal(f.list('banChatMember').length,0)
 await f.tick();await Promise.all([f.click(b,8),f.click(b,9)])
 assert.equal(f.list('banChatMember').length,1)
 assert.ok(f.list('editMessageText').at(-1).text.includes('Бан'))
})
live('Удалённое сообщение, жалоба на себя, ограничение двух в час',async f=>{
 f.handle=k=>k==='forwardMessage'?{ok:false,error_code:400}:null
 for(let i=0;i<3;i++){await f.reply('Жалоба',2);await f.tick(3)}
 assert.equal(f.list('sendMessage').length,2);assert.ok(f.calls.filter(x=>x.method==='sendMessage').every(x=>x.chat_id===-1002))
})
