import {live,assert} from './live.mjs'
live('Начатая пачка и две смены суток не удваивают счёт',async f=>{
 for(let i=0;i<7;i++)await f.send('текст',7)
 f.reset();await f.tick(172800);await f.send('Кто я',7)
 assert.match(f.last().text,/Сообщений\D+7\b/)
})
live('Свой аватар только от создателя, выбор по номеру, повтор через 10 секунд',async f=>{
 f.e.set('pictures',{own:true,ids:['first','second']})
 await f.send('мой профиль',7)
 await f.send('кто я',7)
 assert.equal(f.list('sendPhoto').length,1);assert.equal(f.list('sendPhoto')[0].photo,'second')
 assert.equal(f.list('getUserProfilePhotos').length,0)
 await f.tick(10);await f.send('кто я',7);assert.equal(f.list('sendPhoto').length,2)
})
live('Поступления в разных тактах до подтверждения сохраняются вместе',async f=>{
 f.e.batchDelay=25
 const before=f.stats.write
 const a=[]
 for(let i=0;i<8;i++){a.push(f.send('текст',7));await new Promise(r=>setTimeout(r,1))}
 await Promise.all(a)
 assert.ok(f.stats.write-before<5)
 f.reset();await f.send('Кто я',7)
 assert.match(f.last().text,/Сообщений\D+8\b/)
})
live('Одна подсказка даже владельцу, затем только состояние команды',async f=>{
 await f.send('Обнять');await f.tick(16);await f.send('Топ дня')
 assert.doesNotMatch(f.last().text,/Включить/)
})
