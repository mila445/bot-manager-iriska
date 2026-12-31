import {live,assert} from './live.mjs'
const settle=async f=>{for(let i=0;i<8;i++)await f.tick(2)}
const away=(f,x={status:'left'})=>f.status.set(2,{...x,user:{id:2,first_name:'Вася'}})
const reply=async(f,t)=>{await f.send(t,1,{reply_to_message:f.msg('плохо',2,{from:{id:2,is_bot:false,first_name:'Вася'}})});await settle(f)}
const mutes=f=>f.list('restrictChatMember')
const back=async(f,service)=>{
 away(f,{status:'member'})
 if(service)await f.send('',2,{new_chat_members:[{id:2,first_name:'Вася'}]})
 await f.run({update_id:++f.id,chat_member:{chat:{id:f.chat,type:'supergroup'},from:{id:2},date:Math.floor(Date.now()/1000),old_chat_member:{status:'left',user:{id:2}},new_chat_member:{status:'member',user:{id:2,first_name:'Вася'}}}})
 await settle(f)
}
const refuse=f=>f.handle=(k,p)=>k==='restrictChatMember'&&f.status.get(p.user_id)?.status==='left'?{ok:false,error_code:400,description:'Bad Request: USER_NOT_PARTICIPANT'}:null
live('Вышел: мут записан и встаёт при возвращении на остаток срока',async f=>{
 f.config({owner:1,migrated:true});away(f);refuse(f);await reply(f,'Мут 60 флуд')
 assert.ok(f.list('sendMessage').some(x=>x.chat_id===f.chat&&/мут его дождётся/.test(x.text)))
 const until=mutes(f).at(-1).until_date,n=mutes(f).length
 await f.tick(600);await back(f,true)
 assert.equal(mutes(f).length,n+1);assert.equal(mutes(f).at(-1).until_date,until);assert.equal(f.e.get('owe:'+f.chat+':2'),null)
 const k=mutes(f).length;away(f);await back(f);assert.equal(mutes(f).length,k)
})
live('Срок вышел или мут сняли: возвращается свободным',async f=>{
 f.config({owner:1,migrated:true});away(f);refuse(f);await reply(f,'Мут 10 флуд');await f.tick(700);const n=mutes(f).length;await back(f);assert.equal(mutes(f).length,n)
 away(f);await reply(f,'Мут 60 флуд');await reply(f,'Снять мут');const k=mutes(f).length;await back(f);assert.equal(mutes(f).length,k)
})
live('Вышел: преды копятся, третий даёт мут, бан проходит',async f=>{
 f.config({owner:1,migrated:true});away(f);refuse(f)
 for(let i=0;i<3;i++)await reply(f,'Пред флуд')
 assert.ok(f.e.get('owe:'+f.chat+':2'));await reply(f,'Бан спам')
 assert.equal(f.list('banChatMember').length,1);assert.equal(f.e.get('owe:'+f.chat+':2'),null)
})
live('Забаненного мут не разбанивает; без прав подсказка',async f=>{
 f.config({owner:1,migrated:true});away(f,{status:'kicked'});await reply(f,'Мут 10 флуд');assert.equal(mutes(f).length,0)
 away(f);f.handle=k=>k==='restrictChatMember'?{ok:false,error_code:400,description:'Bad Request: not enough rights to restrict/unrestrict chat member'}:null
 await reply(f,'Мут 10 флуд');assert.equal(f.e.get('owe:'+f.chat+':2'),null)
})
live('Автоматический мут достаёт вышедшего спамера',async f=>{
 f.config({owner:1,migrated:true,policy:{spam:[3,60,'mute 600']},flags:{spam:true}});away(f)
 for(let i=0;i<4;i++)await f.send('купи слона',2)
 await settle(f);assert.ok(mutes(f).length>=1);assert.ok(f.e.get('owe:'+f.chat+':2'))
})
