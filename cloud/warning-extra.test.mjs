import {live,assert} from './live.mjs'
const give=async f=>{await f.reply('Пред флуд');await f.tick(3);await f.tick(3)}
live('Два третьих преда одновременно дают один мут',async f=>{
 await give(f);await give(f)
 await Promise.all([f.reply('Пред спам'),f.reply('Пред спам',3)])
 for(let i=0;i<8;i++)await f.tick(3)
 assert.equal(f.list('restrictChatMember').length,1)
 assert.equal(f.e.get('warn:-1001:2').length,0)
})
live('При отказе Telegram три преда остаются',async f=>{
 f.handle=k=>k==='restrictChatMember'?{ok:false,error_code:403}:null
 for(let i=0;i<3;i++)await give(f)
 assert.equal(f.e.get('warn:-1001:2').length,3)
 assert.ok(f.list('sendMessage').some(x=>/не хватает прав/i.test(x.text)))
})
live('Преды не выдают рангам и не сбрасывают младшие',async f=>{
 f.config({ranks:{8:{n:3},9:{n:2}}})
 await f.reply('Пред',1,{reply_to_message:f.msg('x',9)})
 assert.equal(f.e.get('warn:-1001:9'),null)
 await give(f);await f.reply('Сбросить преды',8)
 assert.equal(f.e.get('warn:-1001:2').length,1)
 await f.reply('Сбросить преды');assert.equal(f.e.get('warn:-1001:2').length,0)
})
