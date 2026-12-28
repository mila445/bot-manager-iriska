import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './harness.mjs'
export {assert}
export function live(name,fn){
 test(name,async t=>{
   const f=fixture()
   t.after(()=>f.db.close())
   let time=Date.now()
   t.mock.method(Date,'now',()=>time)
   f.e.pace=true
   f.tick=async(s=1)=>{time+=s*1000;await f.alarm()}
   f.reset=()=>{f.restart();f.e.pace=true}
   f.config=x=>f.e.save(f.chat,{...f.e.cfg(f.chat),...x})
   f.click=async(b,who=1)=>{const a=f.calls.findLast(x=>x.reply_markup?.inline_keyboard?.flat().includes(b));assert.ok(a);await f.cb(b.callback_data,who,a.chat_id,a.message_id??f.calls.indexOf(a)+1)}
   f.press=async(re,who=1)=>{const b=f.calls.findLast(x=>x.reply_markup?.inline_keyboard)?.reply_markup.inline_keyboard.flat().find(x=>re.test(x.text));assert.ok(b,String(re));await f.click(b,who)}
   await fn(f)
 })
}
export async function findPage(f,label){
 for(let i=0;i<30;i++){
   const keys=f.calls.findLast(x=>x.reply_markup?.inline_keyboard).reply_markup.inline_keyboard.flat()
   if(keys.some(x=>x.text===label))return
   await f.press(/Далее|Далі|Next/)
 }
 assert.fail(label)
}
