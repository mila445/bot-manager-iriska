import {live,assert} from './live.mjs'
live('Ириска знает название чата, где отвечает',async f=>{
 f.config({owner:1,migrated:true,ai:true,flags:{ai:true}});f.env.AI={}
 const m=f.msg('Ириска, как называется этот чат?',2);m.chat.title='Знакомства Киев'
 const task=await f.run({message:m,update_id:m.message_id})
 assert.equal(task?.data?.chatName,'Знакомства Киев')
})
