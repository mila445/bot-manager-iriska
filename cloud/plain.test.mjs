// TASKS.md, часть Е: ответы для людей. Не менять.
import {live,assert} from './live.mjs'
const settle=async f=>{for(let i=0;i<8;i++)await f.tick(2)}
const kun={from:{id:1,is_bot:false,first_name:'Кун'}}
const setup=(f,x={})=>f.config({owner:1,title:'Чат',migrated:true,ranks:{3:{n:5,name:'Оля'}},...x})
const said=(f,c=f.chat)=>f.calls.filter(x=>x.chat_id===c&&x.method==='sendMessage').map(x=>x.text)
const reply=async(f,t)=>{const n=said(f).length;await f.send(t,1,{...kun,reply_to_message:f.msg('плохо',2,{from:{id:2,is_bot:false,first_name:'Вася'}})});await settle(f);return said(f).slice(n).join('\n')}
const human=(x,label)=>{assert.ok(x,label+': молчит');assert.doesNotMatch(x,/\d{4}-\d\d-\d\dT|←|→|\{\}|#\d|\bmin\b|\b[12]\b(?!\s*\/)/,label+': '+x)}

live('наказания: имена и слова вместо номеров и кода',async f=>{
 setup(f);for(const t of ['Мут 10 флуд','Пред флуд','Кик','Бан спам']){const x=await reply(f,t);human(x,t);assert.match(x,/Вас/,t)}
})
live('РП называет людей по именам',async f=>{
 setup(f);const x=await reply(f,'Обнять');human(x,'Обнять');assert.match(x,/Кун/);assert.match(x,/Вас/)
})
live('мут без времени: 15 минут, а не справка',async f=>{
 setup(f);const x=await reply(f,'Мут');assert.ok(x.length<200,'простыня')
 const r=f.list('restrictChatMember');assert.equal(r.length,1);const s=r[0].until_date-Date.now()/1000;assert.ok(s>800&&s<=960,String(s))
})
live('мут на час, на сутки, на полчаса',async f=>{
 setup(f);for(const [t,s] of [['Мут на час',3600],['Мут на сутки',86400],['Мут на полчаса флуд',1800]]){
   const n=f.list('restrictChatMember').length;await reply(f,t);const r=f.list('restrictChatMember').slice(n);assert.equal(r.length,1,t)
   const left=r[0].until_date-Date.now()/1000;assert.ok(left>s-60&&left<=s+60,t+' '+left)
 }
})
live('снять мут и снять бан работают',async f=>{
 setup(f);const n=f.list('restrictChatMember').length;human(await reply(f,'Снять мут'),'Снять мут');assert.equal(f.list('restrictChatMember').length,n+1)
 human(await reply(f,'Снять бан'),'Снять бан');assert.equal(f.list('unbanChatMember').length,1)
})
live('выключено или пусто: короткий ответ, не тишина',async f=>{
 setup(f);for(const t of ['Топ дня','Правила','Обнять']){const n=said(f).length;await f.send(t,1,kun);await settle(f);const x=said(f).slice(n).join('\n');assert.ok(x&&x.length<200,t+': '+x)}
})
live('защита и ранги читаются',async f=>{
 setup(f);for(const t of ['Защита','Ранги']){const n=said(f).length;await f.send(t,1,kun);await settle(f);const x=said(f).slice(n).join('\n');assert.ok(x);assert.doesNotMatch(x,/\{\}|^\s*1\s*$/m,t+': '+x)}
})
live('настройки обычному участнику не показывать',async f=>{
 setup(f);await f.send('Настройки',8,{from:{id:8,is_bot:false,first_name:'Петя'}});await settle(f);assert.equal(said(f).length,0)
})
live('личка: на обычные слова отвечает, а не молчит',async f=>{
 f.chat=55;for(const t of ['привет','что ты умеешь?']){const n=said(f,55).length;await f.send(t,55);await settle(f);await f.tick(30);assert.ok(said(f,55).length>n,t)}
})
