import {live,assert} from './live.mjs'
function check(x){
 const text=x.text||x.caption||''
 assert.doesNotMatch(text,/\u2503|\n{3}|^\s|\s$|\n[ \t]/,text)
 if(x.parse_mode==='HTML'){
   const stack=[]
   for(const [,close,tag] of text.matchAll(/<(\/?)([\w-]+)(?: [^>]*)?>/g)){
     if(close)assert.equal(stack.pop(),tag,text)
     else stack.push(tag)
   }
   assert.deepEqual(stack,[],text)
 }
 for(const b of x.reply_markup?.inline_keyboard?.flat()||[])assert.ok([...b.text].length<=18,b.text)
}
for(const lang of ['ru','uk','en'])live('Разметка команд и журнала · '+lang,async f=>{
 f.config({lang,flags:{awards:true},migrated:true})
 f.e.set('lang:1',lang)
 const from={id:1,first_name:'Сова & Кот'}
 for(const cmd of ['Помощь','Ранги','Профиль','Наградить за чай','Мои награды','Пред флуд','Мут 10 флуд','Жалоба','Повысить 3']){
   await f.send(cmd,1,{from,reply_to_message:f.msg('слово',7,{from:{id:7,first_name:'Лис <3'}})})
   for(let i=0;i<4;i++)await f.tick(3)
 }
 f.chat=1;await f.send('/start')
 for(const x of f.calls.filter(x=>x.method.startsWith('send')||x.method==='editMessageText'))check(x)
})
