import {live,assert} from './live.mjs'
const settle=async f=>{for(let n=0;n<6;n++)await f.tick(3)}
live('Альбом вразнобой, ссылки и добавление после перезапуска',async f=>{
 f.config({flags:{links:true}})
 const caption='+правила\n🍬 https://example.org'
 for(const i of [2,1,3])await f.send('',1,{media_group_id:'42',message_id:300+i,photo:[{file_id:'f'+i}],
   ...(i===1?{caption,caption_entities:[{type:'url',offset:caption.indexOf('https'),length:19}]}:{})})
 f.reset();await settle(f)
 const album=f.list('sendMediaGroup').at(-1).media
 assert.deepEqual(album.map(x=>x.media),['f1','f2','f3'])
 assert.equal(album[0].caption_entities[0].offset,3)
 await f.send('+правила ещё\nДополнение');await settle(f)
 assert.equal(f.last().text,'Дополнение')
 assert.equal(f.list('deleteMessages').some(x=>x.message_ids.includes(301)),false)
})
live('Удаление только с подтверждением, не по устаревшей кнопке',async f=>{
 await f.send('+правила\nА');await settle(f);await f.send('-правила');await settle(f)
 await f.send('+правила\nБ');await settle(f);await f.card('erase',1)
 await f.send('Правила');await settle(f);assert.equal(f.last().text,'Б')
 await f.send('-правила');await settle(f);await f.card('erase',1);await settle(f)
 assert.ok(!f.e.cfg(f.chat).rulebook)
})
live('Пять частей, шестая не заменяет правила, подпись длиннее 1024',async f=>{
 await f.send('',1,{photo:[{file_id:'big'}],caption:'+правила\n'+'я'.repeat(1100)})
 await settle(f)
 assert.ok(!f.list('sendPhoto')[0].caption);assert.equal(f.last().text.length,1100)
 for(let i=2;i<=6;i++){
   await f.send('+правила ещё\nПункт '+i)
   await settle(f)
 }
 assert.equal(f.e.cfg(f.chat).rulebook.length,5)
 assert.match(f.e.cfg(f.chat).rulesText,/Пункт 5/)
 assert.doesNotMatch(f.e.cfg(f.chat).rulesText,/Пункт 6/)
})
live('Похожая реплика и правка не меняют правила',async f=>{
 f.config({rulesText:'Старые правила'})
 await f.send('+правила кто читал?')
 await f.run({update_id:700,edited_message:f.msg('+правила\nНовое')})
 await f.send('Правила');await settle(f)
 assert.match(f.last().text,/Старые правила/)
})
