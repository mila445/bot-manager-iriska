import {live,assert} from './live.mjs'
const text='ищу девочку 14 лет'
const setup=(f,mode)=>f.config({title:'Чат & друзья',migrated:true,flags:{danger:mode}})
const risk=(f,id=7)=>f.send(text,id,{from:{id,first_name:'Лис'}})
const wait=async f=>{for(let n=0;n<4;n++)await f.tick(3)}
live('Тихо · личка с именем и ссылкой, решение применяется в группе',async f=>{
 setup(f,'quiet');await risk(f);await wait(f)
 const card=f.last()
 assert.equal(card.chat_id,1);assert.match(card.text,/Лис/);assert.match(card.text,/t.me\/c\//)
 f.reset();await f.card('mute',1);await wait(f)
 assert.equal(f.list('restrictChatMember')[0].chat_id,-1001)
 assert.equal(f.list('editMessageText').at(-1).chat_id,1)
 assert.ok(!f.list('sendMessage').some(x=>x.chat_id===-1001))
})
live('Тихо · один повтор, три разных автора, сводка после сна',async f=>{
 setup(f,'quiet');await risk(f);await risk(f)
 for(const i of [8,9,10])await risk(f,i)
 await wait(f);assert.equal(f.list('sendMessage').length,1)
 f.reset();await f.tick(301);await wait(f)
 assert.match(f.last().text,/и ещё 3/);assert.equal(f.last().chat_id,1)
})
live('Тихо · личка закрыта, только в подключённый журнал',async f=>{
 setup(f,'quiet')
 f.handle=(m,p)=>m==='sendMessage'&&p.chat_id===1?{ok:false,error_code:403}:undefined
 await risk(f);await wait(f)
 assert.equal(f.last().chat_id,-1002)
 assert.ok(!f.list('sendMessage').some(x=>x.chat_id===f.chat))
})
live('Выключено · ручная жалоба остаётся, старая карточка отозвана',async f=>{
 setup(f,'call');await risk(f);await wait(f)
 setup(f,'off');f.reset();await f.card('mute',1)
 assert.equal(f.list('restrictChatMember').length,0)
 await risk(f,9);await wait(f);assert.equal(f.list('sendMessage').length,1)
 await f.reply('Жалоба',8);await wait(f);assert.match(f.last().text,/Жалоба/)
})
live('Выключено · решение ИИ также молчит',async f=>{
 setup(f,'off');f.config({ai:'review'})
 await f.e.start({id:900,type:'mod',m:f.msg('текст',8),result:{category:'minor'}})
 assert.equal(f.calls.filter(x=>x.method==='sendMessage').length,0)
})
live('Смена режима одним нажатием и после перезапуска',async f=>{
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start')
 await f.press(/Опасное/);await f.press(/Тихо/);f.reset()
 assert.equal(f.e.cfg(-1001).flags.danger,'quiet')
 await f.press(/Выключено/)
 assert.equal(f.e.cfg(-1001).flags.danger,'off')
})
live('Пятый ранг видит только объяснение',async f=>{
 f.config({ranks:{8:{n:5}}});f.chat=8;f.e.set('lang:8','ru');await f.send('/start',8);await f.press(/Опасное/,8)
 const b=f.calls.findLast(x=>x.reply_markup?.inline_keyboard).reply_markup.inline_keyboard.flat()
 assert.ok(!b.some(x=>/Тихо|Выключено/.test(x.text)))
})
live('Отложенная сводка отменяется после отключения',async f=>{
 setup(f,'quiet');await risk(f);await risk(f,8)
 setup(f,'off');f.reset();await f.tick(310)
 assert.equal(f.list('sendMessage').length,1)
})
live('После 429 и сна один доставленный сигнал, повторное редактирование молчит',async f=>{
 setup(f,'quiet')
 f.handle=(m,p)=>m==='sendMessage'&&p.chat_id===1?{ok:false,error_code:429,parameters:{retry_after:3}}:undefined
 const message=f.msg(text,7)
 await f.run({message,update_id:600})
 f.reset();f.handle=null
 await f.tick(4)
 await f.run({update_id:601,edited_message:{...message,edit_date:message.date+4}})
 await f.tick(310)
 assert.equal(f.list('sendMessage').length,2)
 assert.ok(f.list('sendMessage').every(x=>x.chat_id===1))
})
live('Старый режим не оживляет карточку при возврате',async f=>{
 setup(f,'call');await risk(f);await wait(f)
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start')
 await f.press(/Опасное/);await f.press(/Тихо/);await f.press(/Звать команду/)
 f.reset();await f.card('mute',1);await wait(f)
 assert.equal(f.list('restrictChatMember').length,0)
})
live('Тревоги выключаются одним нажатием и правда молчат',async f=>{
 f.env.AI={};f.config({title:'Чат',joined:'home',ai:'review',abuse:true,flags:{reports:true},policy:{spam:[3,15,'review'],flood:[4,1,'mute 10']}})
 const page=()=>f.calls.findLast(x=>x.text&&x.reply_markup).text
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start');for(const x of [/Мои чаты/,/Чат/,/Опасное/])await f.press(x)
 assert.match(page(),/🔔 ИИ/);assert.match(page(),/🔔 Антиспам/)
 await f.press(/Выключить всё/)
 const cfg=f.e.cfg(-1001);assert.equal(cfg.flags.danger,'off');assert.ok(!cfg.ai&&!cfg.abuse);assert.equal(cfg.flags.spam===false||!cfg.policy.spam,true);assert.deepEqual(cfg.policy.flood,[4,1,'mute 10'])
 assert.match(page(),/выключено/);assert.match(page(),/🔕 ИИ/);assert.match(page(),/🔔 Жалобы/)
 f.chat=-1001;const n=f.calls.length
 for(const [i,t] of ['ищу девочку 12 лет','я тебя убью','https://bad.example','ты мразь','одно','одно','одно'].entries()){assert.equal(await f.send(t,i>3?300:200+i),undefined,t);await f.tick(3)}
 assert.deepEqual(f.calls.slice(n).filter(x=>x.method==='sendMessage'&&x.text!=='🍬').map(x=>x.text),[])
})
