import {world} from './ask.mjs'
import {vision,readShot} from './stickers.mjs'
import {setup} from "./setup.mjs"
import {importState} from './import.mjs'
import {Engine} from './engine.mjs'
import {infer} from './ai.mjs'
import {updates as allowed_updates} from './features.mjs'
export {allowed_updates}
const header='X-Telegram-Bot-Api-Secret-Token'
export default {
 async fetch(req,env,ctx){
   if(new URL(req.url).pathname==="/setup")return setup(req,env,allowed_updates)
   if(env.IMPORT_MODE==='1'){
     if(req.method!=='POST'||new URL(req.url).pathname!=='/import'||!env.IMPORT_SECRET||
        req.headers.get('Authorization')!=='Bearer '+env.IMPORT_SECRET)return new Response('',{status:403})
     return env.BOT.get(env.BOT.idFromName('iriska-v05')).fetch('https://internal/import',
       {method:'POST',body:JSON.stringify({batch:await req.json()})})
   }
   if(req.method!=='POST'||new URL(req.url).pathname!=='/telegram')return new Response('',{status:404})
   if(!env.WEBHOOK_SECRET||req.headers.get(header)!==env.WEBHOOK_SECRET)return new Response('',{status:403})
   let update
   try{update=await req.json()}catch{return new Response('',{status:400})}
   if(!Number.isSafeInteger(update?.update_id))return new Response('',{status:400})
   const stub=env.BOT.get(env.BOT.idFromName('iriska-v05'))
   const run=body=>stub.fetch('https://internal/',{method:'POST',body:JSON.stringify(body)})
   const res=await run({update,url:req.url})
   if(!res.ok)return new Response('',{status:503})
   const task=await res.json()
   if(task?.type==='shot')ctx.waitUntil((async()=>run({judged:task.id,shot:true,result:await readShot(env,task.data)}))())
   else if(task?.type==='judge')ctx.waitUntil((async()=>run({judged:task.id,result:await infer(env.AI,'judge',task.data,undefined,20000)}))())
   else if(task?.type)ctx.waitUntil((async()=>{
     const result=task.type==='world'?await world(env.AI,task.data):task.type==='vision'?await vision(env,task.data):await infer(env.AI,task.type,task.data)
     await run({finish:update.update_id,result})
   })())
   return new Response('ok')
 }
}
export class Iriska {
 constructor(ctx,env){
  this.engine=new Engine(ctx.storage,env,async(method,body)=>{
    const res=await fetch('https://api.telegram.org/bot'+env.BOT_TOKEN+'/'+method,{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(7500)})
    return res.json()
  })
  this.engine.batchDelay=200
 }
 async fetch(req){
   const x=await req.json()
   if(x.batch&&this.engine.env.IMPORT_MODE==='1')return new Response('',{status:importState(this.engine,x.batch)?200:400})
   return Response.json((await this.engine.run(x))||null)
 }
 async alarm(){await this.engine.alarm()}
}
