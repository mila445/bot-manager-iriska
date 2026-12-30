import {live,assert} from './live.mjs'
live('Двадцать разных вопросов, без упоминаний и обращений к модели',async f=>{
 await f.send('Привет',8,{from:{id:8,first_name:'Лис'}})
 for(const t of ['там лох','тут лучший','принёс торт','выиграет','съел мой борщ','любит кофе','здесь красавчик',
  'пойдёт за хлебом','опоздает','сегодня дежурит','меня любит','забрал мой чай','круче всех','купит машину','любит @cat',
  'поёт','пойдёт со мной','сегодня напьётся','мою чашку разбил','пришёл первым']){
   await f.tick(6)
   const n=f.calls.length
   assert.equal(await f.send('Ириска, кто '+t+'?',9),undefined)
   assert.ok(f.calls.length>n);assert.match(f.last().text,/Лис/);assert.doesNotMatch(f.last().text,/@|tg:/)
 }
})
live('Границы гаданий и уход из чата',async f=>{
 await f.send('Привет',8,{from:{id:8,first_name:'Лис'}})
 await f.send('Ириска, кто болен?',9);assert.doesNotMatch(f.last().text,/%/)
 await f.send('Ириска, кто лучший?',9);assert.equal(f.list('sendMessage').length,1)
 await f.send('',1,{left_chat_member:{id:8}});await f.tick(6)
 await f.send('Кто лучший, Ириска?',9);assert.doesNotMatch(f.last().text,/Лис|%/)
})
