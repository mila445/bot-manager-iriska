// TASKS.md, часть А: зов админов в группе, в журнале только сделанное. Не менять.
import {live,assert} from './live.mjs'
const LOG=-1002
const setup=(f,x={})=>f.config({dest:LOG,owner:1,title:'Чат',migrated:true,ranks:{3:{n:5,name:'Оля'},4:{n:2,name:'Макс'},5:{n:1,name:'Клоун'}},...x})
const to=(f,c)=>f.calls.filter(x=>x.chat_id===c&&/^(send|forward)/.test(x.method))
const call=f=>f.calls.findLast(x=>x.chat_id===f.chat&&x.method==='sendMessage'&&x.reply_markup?.inline_keyboard)
const settle=async f=>{for(let i=0;i<8;i++)await f.tick(2)}
const bad=f=>({reply_to_message:f.msg('ты чмо',2,{message_id:500})})

live('жалоба: зов в группе с тегами, журнал пуст',async f=>{
 setup(f);await f.send('Жалоба',7,bad(f));await settle(f)
 const x=call(f);assert.ok(x,'нет зова в группе')
 assert.match(x.text,/tg:\/\/user\?id=3\b/);assert.match(x.text,/tg:\/\/user\?id=4\b/)
 assert.doesNotMatch(x.text,/id=5\b/,'клоуна не тегать')
 assert.doesNotMatch(x.text,/(?:id=|\b)7\b/,'жалобщика в группе не называть')
 assert.equal(x.reply_parameters?.message_id,500)
 assert.equal(to(f,LOG).length,0,'в журнале только сделанное')
})
live('мут из жалобы: в журнале сообщение нарушителя и запись',async f=>{
 setup(f);await f.send('Жалоба',7,bad(f));await settle(f)
 await f.press(/^Мут/,3);await settle(f)
 assert.equal(f.list('restrictChatMember').length,1)
 const log=to(f,LOG)
 assert.ok(log.some(x=>x.method.startsWith('forwardMessage')&&(x.message_id===500||x.message_ids?.includes(500))),'нет пересланного нарушения')
 const i=f.calls.findIndex(x=>x.chat_id===LOG&&x.method.startsWith('forward')),j=f.calls.findIndex(x=>x.method==='restrictChatMember')
 assert.ok(i>=0&&i<j,'сначала сохранить доказательство, потом наказать')
 const note=log.filter(x=>x.method==='sendMessage').map(x=>x.text).join('\n')
 assert.match(note,/Мут/);assert.match(note,/\b2\b/);assert.match(note,/\b3\b/);assert.match(note,/15/)
})
live('всё ок: журнал пуст, зов исчез',async f=>{
 setup(f);await f.send('Жалоба',7,bad(f));await settle(f)
 await f.press(/Всё ок/,4);await settle(f)
 assert.equal(to(f,LOG).length,0)
 assert.equal(f.list('restrictChatMember').length+f.list('banChatMember').length,0)
 assert.ok(f.calls.some(x=>x.chat_id===f.chat&&/^deleteMessage/.test(x.method)))
})
live('обычный участник не решает жалобу',async f=>{
 setup(f);await f.send('Жалоба',7,bad(f));await settle(f)
 await f.press(/^Мут/,8);await settle(f)
 assert.equal(f.list('restrictChatMember').length,0)
})
live('подозрение на спам: зов в группе, журнал пуст',async f=>{
 setup(f,{policy:{rules:[['word','казино','review']]}})
 await f.send('заходи в казино',8);await settle(f)
 assert.ok(call(f));assert.equal(to(f,LOG).length,0)
})
live('без журнала работают мут, бан и жалоба',async f=>{
 setup(f,{dest:undefined,joined:'home'});f.e.del('dest:'+LOG)
 await f.reply('Мут 5 флуд',3);await settle(f)
 assert.equal(f.list('restrictChatMember').length,1)
 await f.reply('Бан спам',3);await settle(f)
 assert.equal(f.list('banChatMember').length,1)
 await f.send('Жалоба',7,bad(f));await settle(f)
 assert.ok(call(f))
 assert.equal(to(f,LOG).length,0)
})
live('удаление по правилу остаётся в журнале с доказательством',async f=>{
 setup(f,{policy:{rules:[['word','казино','delete']]}})
 await f.send('заходи в казино',8);await settle(f)
 assert.ok(to(f,LOG).some(x=>x.method.startsWith('forward')));assert.ok(to(f,LOG).some(x=>x.method==='sendMessage'))
})
