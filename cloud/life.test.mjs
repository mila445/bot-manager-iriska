import {live,assert} from './live.mjs'
import {parse} from './rules.mjs'
const on=(f,key)=>f.config({flags:{[key]:true},migrated:true})
const reply=(f,t,a=7,b=9)=>f.send(t,a,{reply_to_message:f.msg('текст',b,{from:{id:b,first_name:'Лис'}})})
const settle=async f=>{for(let n=0;n<4;n++)await f.tick(2)}
live('Ник и девиз · выключены, ссылки запрещены, профиль после сна',async f=>{
 f.config({flags:{bio:false}});await f.send('+ник Тень',7);assert.equal(f.last(),undefined)
 on(f,'bio');await f.send('+ник Сова',7);await settle(f)
 await f.send('+девиз Мир & чай',7);await settle(f)
 await f.send('+ник example.com',7);await settle(f);f.reset()
 await f.send('Кто я',7);assert.match(f.last().text,/Сова/);assert.match(f.last().text,/Мир &amp; чай/)
})
live('Спасибо раз в час одной паре, себе нельзя',async f=>{
 on(f,'rep');await reply(f,'+',7,7);await reply(f,'спасибо');await settle(f);f.reset()
 await reply(f,'+');await settle(f);await f.send('Кто я',9)
 assert.match(f.last().text,/Репутация · 1/)
 await f.tick(3600);await reply(f,'+');await settle(f);await f.send('Кто я',9);assert.match(f.last().text,/Репутация · 2/)
})
live('Награды · право, повтор и перезапуск',async f=>{
 on(f,'awards');await reply(f,'Наградить за спам')
 const message=f.msg('Наградить за помощь',1,{reply_to_message:f.msg('текст',9)})
 const u={update_id:message.message_id,message}
 await f.run(u);await settle(f);f.reset();await f.run(u);await f.send('Кто я',9)
 assert.doesNotMatch(f.last().text,/спам/);assert.equal(f.last().text.match(/помощь/g)?.length,1)
})
live('Брак, повтор, чужие кнопки, развод',async f=>{
 on(f,'pairs');await reply(f,'Брак');await settle(f);f.reset()
 await f.press(/Да!/,8);assert.equal(f.e.get('pair:-1001:7'),null)
 await f.press(/Да!/,9);await settle(f);await f.card('accept',9)
 assert.equal(f.e.get('pair:-1001:7').id,9)
 await f.send('Развод',7);await settle(f);await f.press(/Развестись/,8);assert.ok(f.e.get('pair:-1001:7'));await f.press(/Развестись/,9)
 assert.equal(f.e.get('pair:-1001:9'),null)
})
live('Заметки · права, перезапуск и повторное чтение',async f=>{
 on(f,'notes');await f.send('+заметка правила торга\nЧестно',1);await settle(f)
 await f.send('+заметка правила торга\nПодмена',7);f.reset()
 await f.send('заметка правила торга',7);assert.match(f.last().text,/Честно/)
 await settle(f);await f.send('Заметки',7);assert.match(f.last().text,/правила торга/)
})
live('Розыгрыш · права, один билет и результат после сна',async f=>{
 on(f,'draw');await f.send('Розыгрыш 1 мин 1 Книга',7);assert.equal(f.last(),undefined)
 await f.send('Розыгрыш 1 мин 1 Книга',1);await settle(f)
 await f.press(/Участвовать/,7);await f.press(/Участвовать/,7);f.reset()
 await f.tick(65);await settle(f)
 assert.match(f.last().text,/Побед/);assert.match(f.last().text,/id=7/)
 assert.equal(f.last().text.match(/id=7/g).length,1)
 f.reset();await f.tick(100);assert.equal(f.list('sendMessage').length,2)
})
live('Отдельные переключатели и ограничение права после сна',async f=>{
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start')
 await f.press(/Мои чаты/);await f.press(/1001/);await f.press(/Ники/)
 await f.press(/Выключить/);f.reset()
 assert.deepEqual(f.e.cfg(-1001).flags,{bio:false})
 f.chat=-1001;f.config({flags:{bio:true},access:{nick:3}})
 await f.send('+ник Сова',7);assert.equal(f.e.get('bio:-1001:7'),null)
})
live('Просроченный брак, запрет второй пары и бот',async f=>{
 on(f,'pairs');await reply(f,'Брак');await f.tick(601)
 await f.card('accept',9);assert.equal(f.e.get('pair:-1001:9'),null)
 await reply(f,'Брак');await settle(f);await f.card('accept',9);await settle(f)
 await reply(f,'Брак',8,9);assert.equal(f.e.get('pair:-1001:9').id,7)
 on(f,'rep');await f.send('+',7,{reply_to_message:f.msg('',99,{from:{id:99,is_bot:true}})})
 assert.equal(f.e.get('bio:-1001:99'),null)
})
live('Границы длины и количества',async f=>{
 on(f,'bio')
 for(const [cmd,size] of [['+ник',32],['+девиз',100]]){
   await f.send(cmd+' '+'Я'.repeat(size+1),7);await settle(f)
 }
 assert.equal(f.e.get('bio:-1001:7'),null)
 on(f,'notes');f.e.set('notes:-1001',Array.from({length:100},(_,i)=>({key:String(i),value:'текст'})))
 await f.send('+заметка новая\nтекст');assert.equal(f.e.get('notes:-1001').length,100)
 on(f,'awards');f.e.set('bio:-1001:9',{awards:Array(10).fill('помощь')})
 await reply(f,'Наградить за дружбу',1)
 assert.equal(f.e.get('bio:-1001:9').awards.length,10)
})
live('Непонятный срок не запускает розыгрыш',async f=>{
 on(f,'draw');await f.send('Розыгрыш 2 сезона 1 Книга')
 assert.equal(f.last().reply_markup,undefined)
})
live('Результат розыгрыша сохраняется до отправки и переживает отказ Telegram',async f=>{
 on(f,'draw');await f.send('Розыгрыш 1 мин 1 Книга');await settle(f)
 await f.press(/Участвовать/,7);await f.press(/Участвовать/,8)
 f.handle=(m,p)=>m==='sendMessage'&&p.text.includes('Победители')?{ok:false,error_code:429,parameters:{retry_after:3}}:undefined
 await f.tick(61);const first=f.last().text
 assert.match(first,/Победители/)
 f.handle=undefined;f.reset();await f.tick(4)
 assert.equal(f.last().text,first)
 assert.equal(f.list('sendMessage').length,3)
})
const wed=f=>{for(const [a,b] of [[7,9],[9,7]])f.e.set('pair:-1001:'+a,{id:b,name:'Лис',token:'q'})}
live('Развод понимает живые слова, а без пары молчит',async f=>{
 const words=['Развод','Развод.','Развод!','Ириска, разведи нас','Іриско, розлучи нас','Развестись','Хочу развод','я хочу развестись','Развод @foxy','Развод с Лисом','Расторгнуть брак','Разводимся','Подать на развод','Хочу розлучення','Розірвати шлюб','I want a divorce']
 for(const t of words)assert.equal(parse(t)?.cmd,'divorce',t)
 for(const t of ['это развод на деньги','очередной развод лохов','развод мостов ночью','развели нас как детей','они разводятся','не хочу развод'])assert.notEqual(parse(t)?.cmd,'divorce',t)
 on(f,'pairs');await f.send('Хочу развод',7);await settle(f);assert.equal(f.last(),undefined)
 await f.send('Развод',7);await settle(f);assert.match(f.last().text,/нет пары/)
 wed(f);await f.send('Ириска, разведи нас',7);await settle(f);await f.card('end',9);await settle(f)
 assert.equal(f.e.get('pair:-1001:7'),null);assert.equal(f.e.get('pair:-1001:9'),null)
})
live('Раздел выключили после свадьбы: развестись всё равно можно',async f=>{
 wed(f);f.config({flags:{pairs:false},migrated:true})
 await f.send('Развод',8);await settle(f);assert.equal(f.last(),undefined)
 await f.send('Развод',7);await settle(f);await f.card('end',7);await settle(f)
 assert.equal(f.e.get('pair:-1001:7'),null);assert.match(f.last().text,/расторгнут/)
})
