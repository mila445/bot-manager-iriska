import {world} from './ask.mjs'
import {DatabaseSync} from 'node:sqlite'
import {Engine} from './engine.mjs'
export function fixture(){
 const db=new DatabaseSync(':memory:'),calls=[],status=new Map()
 const stats={read:0,write:0,max:0}
 const cache=new Map()
 const storage={alarm:null,async getAlarm(){return this.alarm},async setAlarm(t){this.alarm=t;stats.write++},
 sql:{exec(query,...args){
   if(!cache.has(query))cache.set(query,db.prepare(query))
   const stmt=cache.get(query)
   const rows=stmt.columns().length?stmt.all(...args):[]
   rows.rowsRead=rows.length
   rows.rowsWritten=stmt.columns().length?0:stmt.run(...args).changes
   stats.read+=rows.rowsRead;stats.write+=rows.rowsWritten
   return rows
 }}}
 const env={OWNER_ID:'1',BOT_ID:'99',BOT_USERNAME:'iriska_bot',CHAT_COUNT:'2',BILLING:'0'}
 const f={env,storage,db,calls,status,stats,id:0,chat:-1001,owner:1}
 const transport=async(method,p)=>{
   calls.push({method,...p})
   const response=f.handle?.(method,p)
   if(response)return response
   let result=true
   if(method==='forwardMessages')result=p.message_ids.map(message_id=>({message_id}))
   if(method==='getChatMember')result=status.get(p.user_id)||{status:p.user_id===1?'creator':p.user_id===3?'administrator':'member',can_restrict_members:true,can_delete_messages:true,user:{id:p.user_id}}
   if(method==='getChat')result={type:'supergroup',linked_chat_id:-2001}
   if(method==='getChatAdministrators')result=[{status:'creator',user:{first_name:'Test'}}]
   if(['sendMessage','forwardMessage','sendSticker','sendPhoto','sendVideo'].includes(method))result={message_id:calls.length}
   if(method==='createInvoiceLink')result='https://example.invalid'
   return {ok:true,result}
 }
 f.restart=()=>f.e=new Engine(storage,env,transport,false)
 f.restart()
 f.e.save(-1001,{owner:1,dest:-1002});f.e.set('dest:-1002',-1001)
 f.msg=(text='',id=1,extra={})=>({message_id:++f.id,chat:{id:f.chat,type:f.chat<0?'supergroup':'private'},from:{id,is_bot:false},date:Math.floor(Date.now()/1000),text,...extra})
 f.run=async u=>{
   const task=await f.e.run({update:u})
   if(task?.type==='world')return f.e.run({finish:u.update_id,result:await world(env.AI,task.data)})
   return task
 }
 f.send=(...args)=>{const m=f.msg(...args);return f.run({message:m,update_id:m.message_id})}
 f.reply=(text,id=1,extra={})=>f.send(text,id,{reply_to_message:f.msg('original',2),...extra})
 f.cb=(data,actor=1,chat=f.chat,mid=1)=>f.run({update_id:++f.id,callback_query:{from:{id:actor},id:'q',data,message:f.msg('',actor,{chat:{id:chat,type:chat<0?'supergroup':'private'},message_id:mid})}})
 f.list=method=>calls.filter(x=>x.method===method)
 f.last=()=>f.list('sendMessage').at(-1)
 f.card=async(op,actor=3)=>{
   const x=f.list("sendMessage").findLast(m=>m.reply_markup?.inline_keyboard.flat().some(b=>b.callback_data?.endsWith(":"+op))),button=x.reply_markup.inline_keyboard.flat().find(b=>b.callback_data.endsWith(':'+op))
   return f.cb(button.callback_data,actor,x.chat_id,calls.indexOf(x)+1)
 }
 f.alarm=async()=>{storage.alarm=null;await f.e.alarm()}
 return f
}
