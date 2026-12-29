import {live,assert} from './live.mjs'
const edit=(f,age,id=55,who=8,extra={})=>{
 const edit_date=Math.floor(Date.now()/1000)
 return f.run({update_id:++f.id,edited_message:f.msg('текст',who,{message_id:id,from:{id:who,first_name:'Лис'},date:edit_date-age,edit_date,...extra})})
}
const removed=f=>f.list('deleteMessages').flatMap(x=>x.message_ids)
live('Поздняя правка · пять минут, повтор и сутки',async f=>{
 for(const t of [299,300])await edit(f,t,t)
 await edit(f,301);await edit(f,302);await edit(f,86400,56,8,{photo:[{}],media_group_id:'1'})
 f.reset();await f.tick(2)
 await edit(f,305);await f.tick(3)
 assert.deepEqual(removed(f).sort(),[55,56])
 assert.ok(f.list('sendMessage').every(x=>x.chat_id===-1002))
 assert.match(f.last().text,/Поздняя правка удалена · Лис/)
})
live('Исключения и массовая правка',async f=>{
 f.config({ranks:{7:{n:1}}})
 for(const u of [1,3,7])await edit(f,600,u,u)
 for(const x of [{via_bot:{}},{sender_chat:{id:-1,type:'channel'}},{location:{live_period:600}},{is_automatic_forward:true},{is_pinned:true}])await edit(f,600,++f.id,8,x)
 for(let i=100;i<200;i++)await edit(f,600,i)
 await f.tick(3)
 assert.equal(removed(f).length,100);assert.equal(f.list('deleteMessages').length,1)
})
live('Ранний фильтр, поздний мут и удаление без ответа',async f=>{
 f.config({policy:{rules:[['word','спам','mute 5']]}})
 await edit(f,299,10,8,{text:'спам'});await f.tick(3)
 await edit(f,301,11,9,{text:'спам'});await f.tick(3)
 assert.equal(f.list('restrictChatMember').length,2)
 assert.deepEqual(removed(f),[10,11])
})
live('Отключение в меню переживает сон',async f=>{
 f.chat=1;f.e.set('lang:1','ru');await f.send('/start');await f.tick(3)
 await f.press(/Поздняя правка/);await f.press(/Выключено/)
 f.reset();f.chat=-1001;await edit(f,999);await f.tick(3)
 assert.deepEqual(removed(f),[])
})
live('Нет прав · одна попытка и предупреждение в журнал',async f=>{
 f.handle=m=>m==='deleteMessages'?{ok:false,error_code:403}:null
 await edit(f,301);await f.tick(3);f.reset()
 await edit(f,400);await f.tick(3)
 assert.equal(f.list('deleteMessages').length,1)
 assert.equal(f.list('sendMessage').length,1)
 assert.equal(f.last().chat_id,-1002);assert.match(f.last().text,/право/)
})
live('При 15 минутах и часе порог строгий, ИИ не нужен',async f=>{
 for(const seconds of [900,3600]){
   f.config({editSeconds:seconds,ai:'review'})
   await edit(f,seconds,seconds)
   await edit(f,seconds+1,seconds+1,9,{text:'',caption:'Ириска, как дела?',video:{}})
   await f.tick(3)
 }
 assert.deepEqual(removed(f),[901,3601])
})
live('Защита в группе ведёт к тем же четырём вариантам',async f=>{
 await f.send('Защита')
 await f.tick(3);await f.press(/Поздняя правка/)
 await f.tick(3);await f.press(/15 минут/)
 assert.equal(f.e.cfg(-1001).editSeconds,900)
})
live('Поздняя правка от имени канала проверяется как обычно',async f=>{
 const {spared}=await import('./late.mjs')
 const m={chat:{id:-1001},from:{id:55},message_id:5,edited:true}
 assert.ok(!spared(f.e,m,f.e.cfg(-1001)));assert.ok(spared(f.e,{...m,sender_chat:{id:-5}},f.e.cfg(-1001)))
})
