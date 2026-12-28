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
