import {live,assert} from './live.mjs'
live('Жалобы объединяются, решение принимает один старший',async f=>{
 f.config({ranks:{7:{n:2},8:{n:5},9:{n:5}}})
 const r=f.msg('test',4)
 for(const id of [5,6])await f.send('Жалоба',id,{reply_to_message:r})
 await f.tick(2)
 const cards=f.list('sendMessage').filter(x=>x.chat_id===f.chat)
 assert.equal(cards.length,1);assert.match(cards[0].text,/Жалоба/);assert.doesNotMatch(cards[0].text,/\b[56]\b/)
 const b=cards[0].reply_markup.inline_keyboard.flat().find(x=>/Бан/.test(x.text))
 await f.click(b,7);assert.equal(f.list('banChatMember').length,0)
 await f.tick();await Promise.all([f.click(b,8),f.click(b,9)]);await f.tick(2)
 assert.equal(f.list('banChatMember').length,1)
 assert.ok(f.list('editMessageText').at(-1).text.includes('Бан'))
})
live('Удалённое сообщение, жалоба на себя, ограничение двух в час',async f=>{
 f.handle=k=>k==='forwardMessage'?{ok:false,error_code:400}:null
 for(let i=0;i<3;i++){await f.reply('Жалоба',2);await f.tick(3)}
 assert.equal(f.list('sendMessage').length,2);assert.ok(f.calls.filter(x=>x.method==='sendMessage').every(x=>x.chat_id===f.chat&&x.text==='Приняла'))
})
for(const [command,method] of [['Мут 5 флуд','restrictChatMember'],['Бан спам','banChatMember'],['Кик','unbanChatMember'],['Варн','warn']]){
 live('В журнале есть доказательство и решение · '+command,async f=>{
   await f.reply(command,1)
   for(let i=0;i<3;i++)await f.tick(2)
   assert.equal(f.list('forwardMessage').filter(x=>x.chat_id===-1002).length,1)
   if(method==='warn')assert.equal(f.e.get('warn:-1001:2').length,1)
   else assert.equal(f.list(method).length,1)
   assert.match(f.list('sendMessage').find(x=>x.chat_id===-1002).text,/Кого · .*2.*\nКто · .*1/)
 })
}
live('После отзыва ранга кнопка бана недоступна',async f=>{
 f.config({migrated:true,ranks:{9:{n:5}}})
 await f.reply('Жалоба',4);await f.tick(2)
 f.config({ranks:{9:{n:2}}})
 await f.press(/Бан/,9);assert.equal(f.list('banChatMember').length,0)
})
