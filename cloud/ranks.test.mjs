import {live,assert} from './live.mjs'
import test from 'node:test'
import {can,rank} from './ranks.mjs'
test('Права всех пар рангов',()=>{
 for(let a=0;a<=6;a++)for(let b=0;b<=6;b++)for(const [op,min] of Object.entries({mute:2,unmute:2,warn:3,unwarn:3,ban:5,unban:5,kick:5,clean:5}))
 assert.equal(can(a,b,op),a>=min&&a>b)
})
live('Назначение, защита владельца и отзыв прав перед нажатием',async f=>{
 await f.send('Повысить 6 9');assert.equal(rank(f.e,f.chat,9),0);await f.card('grant',1)
 await f.tick();await f.send('Снять ранг 1',9)
 await f.send('Повысить 6 8',9)
 assert.equal(rank(f.e,f.chat,9),6);assert.equal(rank(f.e,f.chat,8),0)
 await f.tick();await f.send('Покинуть пост');for(let i=0;i<5;i++)await f.tick(2);await f.card('resign',1)
 assert.equal(rank(f.e,f.chat,1),0)
 await f.reply('Мут 5');assert.equal(f.list('restrictChatMember').length,0)
 await f.send('Восстановить владельца');assert.equal(rank(f.e,f.chat,1),6)
})
live('Чужая группа, повтор события',async f=>{
 for(let id=1;id<=2;id++)await f.run({update_id:id,my_chat_member:{chat:{id:-88,type:'group'},from:{id:7},old_chat_member:{status:'left'},new_chat_member:{status:'member'}}})
 assert.equal(f.list('leaveChat').length,1);assert.equal(f.list('sendMessage').length,1)
})
live('Создатель без админки модерирует группу, журнал остаётся закрытым',async f=>{
 f.config({joined:'home'})
 f.handle=(method,p)=>method==='getChatMember'&&p.chat_id===f.chat&&p.user_id===1?{ok:true,result:{status:'member'}}:null
 await f.reply('Мут 5')
 assert.equal(f.list('restrictChatMember').length,1)
})
live('Ранг 2 отменяет мут, не банит и не назначает',async f=>{
 f.config({migrated:true,ranks:{8:{n:2}}})
 f.status.set(2,{status:'restricted',is_member:true})
 await f.reply('Размут',8);await f.tick(3)
 await f.reply('Бан флуд',8);await f.send('Повысить 2 7',8)
 assert.equal(f.list('restrictChatMember').length,1);assert.equal(f.list('banChatMember').length,0)
 assert.equal(rank(f.e,f.chat,7),0)
})
for(let n=1;n<=6;n++)live('Без админки Telegram · ранг '+n,async f=>{
 f.config({migrated:true,ranks:{8:{n,name:'Лис'}}})
 await f.reply('Мут 5',8)
 for(let i=0;i<5;i++)await f.tick(2)
 assert.equal(f.list('restrictChatMember').length,Number(n>=2))
 await f.reply('Жалоба',7)
 await f.tick(3);await f.press(/^Мут/,8)
 for(let i=0;i<5;i++)await f.tick(2)
 assert.equal(f.list('restrictChatMember').length,2*Number(n>=2))
})
