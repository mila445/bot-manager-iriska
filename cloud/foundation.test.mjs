import {updates} from './features.mjs'
import {live,assert} from './live.mjs'
live('300 ответов и команд, сон, удаление пачками',async f=>{
 for(let i=0;i<300;i++)await f.e.track(-1001,'reply',[i+1,i+301])
 f.reset();await f.tick(119);assert.equal(f.calls.length,0)
 await f.tick();assert.equal(f.list('deleteMessages').length,6)
 assert.equal(new Set(f.calls.flatMap(x=>x.message_ids)).size,600)
})
live('Правка идёт в фильтр, команды из правок запрещены',async f=>{
 f.config({policy:{rules:[['word','спам','delete']]}})
 await f.run({update_id:10,edited_message:f.msg('спам',4)})
 await f.tick();assert.equal(f.list('deleteMessages').length,1)
 await f.run({update_id:11,edited_message:f.msg('!ии авто')})
 assert.equal(f.e.cfg(f.chat).ai,undefined)
})
live('Обновление связи только из лички создателя',async f=>{
 f.e.set('hook',updates.join())
 for(const id of [2,1]){f.chat=id;await f.e.run({url:'https://example.invalid/telegram',update:{update_id:id,message:f.msg('Обновить связь',id)}})}
 assert.equal(f.list('setWebhook').length,1)
 assert.ok(f.list('setWebhook')[0].allowed_updates.includes('edited_message'))
})
