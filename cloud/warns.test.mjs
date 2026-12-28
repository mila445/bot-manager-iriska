// TASKS.md, часть Г: преды. Не менять.
import {live,assert} from './live.mjs'
const settle=async f=>{for(let i=0;i<8;i++)await f.tick(2)}
const said=f=>f.calls.filter(x=>x.chat_id===f.chat&&x.method==='sendMessage').map(x=>x.text)
const setup=(f,warns)=>f.config({owner:1,title:'Чат',migrated:true,ranks:{3:{n:5,name:'Оля'},4:{n:3,name:'Макс'}},...(warns?{policy:{warns}}:{})})
const pred=async(f,text='Пред флуд',who=3)=>{await f.reply(text,who);await settle(f)}
const punished=f=>f.calls.filter(x=>/^(restrictChatMember|banChatMember)$/.test(x.method))

live('пред: короткая команда и счёт',async f=>{
 setup(f);await pred(f);assert.match(said(f).join('\n'),/1\s*\/\s*3/)
 await pred(f);assert.match(said(f).join('\n'),/2\s*\/\s*3/)
 assert.equal(punished(f).length,0)
})
live('третий пред: мут на сутки, если не настраивали, и счёт с нуля',async f=>{
 setup(f);for(let i=0;i<3;i++)await pred(f)
 const x=f.list('restrictChatMember');assert.equal(x.length,1);assert.equal(f.list('banChatMember').length,0)
 const left=x[0].until_date-Date.now()/1000;assert.ok(left>86000&&left<=86460,String(left))
 const n=said(f).length;await pred(f)
 assert.match(said(f).slice(n).join('\n'),/1\s*\/\s*3/);assert.equal(punished(f).length,1)
})
live('третий пред: бан из настроек, даже если пред дал ранг 3',async f=>{
 setup(f,{act:'ban'});for(let i=0;i<3;i++)await pred(f,'Пред',4)
 assert.equal(f.list('banChatMember').length,1);assert.equal(f.list('restrictChatMember').length,0)
})
live('снять пред и список',async f=>{
 setup(f);await pred(f);await pred(f);await pred(f,'Снять пред')
 const n=said(f).length;await pred(f,'Преды')
 assert.match(said(f).slice(n).join('\n'),/1\s*\/\s*3/)
})
live('старый варн считается так же',async f=>{
 setup(f);await pred(f,'Варн флуд');await pred(f,'Пред флуд');await pred(f,'Предупреждение флуд')
 assert.equal(punished(f).length,1)
})
live('пред без прав и обычная речь',async f=>{
 setup(f);await pred(f,'Пред',8);await f.send('пред',3);await f.send('предки были правы',3);await settle(f)
 assert.equal(said(f).filter(x=>/\/\s*3/.test(x)).length,0)
})
live('преды у каждого свои',async f=>{
 setup(f);await pred(f);await pred(f)
 const n=said(f).length
 await f.send('Пред флуд',3,{reply_to_message:f.msg('другой',9)});await settle(f)
 assert.match(said(f).slice(n).join('\n'),/1\s*\/\s*3/);assert.equal(punished(f).length,0)
 f.reset();const k=said(f).length;await pred(f)
 assert.match(said(f).slice(k).join('\n'),/3\s*\/\s*3/);assert.equal(punished(f).length,1);assert.equal(punished(f)[0].user_id,2)
})
live('пред сгорает через неделю, каждый по своему сроку',async f=>{
 setup(f);await pred(f);await f.tick(4*86400);await pred(f);await f.tick(4*86400)
 const n=said(f).length;await pred(f)
 assert.match(said(f).slice(n).join('\n'),/2\s*\/\s*3/);assert.equal(punished(f).length,0)
})
