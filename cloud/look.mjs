// Что видит человек: node cloud/look.mjs. Прочитай глазами перед отчётом.
import {fixture} from './harness.mjs'
console.warn=()=>{}
const go=async(label,t,{chat=-1001,who=1,reply,cfg={}}={})=>{const f=fixture();f.env.AI={};f.e.save(-1001,{owner:1,dest:-1002,title:'Чат',migrated:true,ranks:{3:{n:5,name:'Оля'}},...cfg});f.chat=chat
 const r=await f.send(t,who,reply?{reply_to_message:f.msg('плохо',2,{from:{id:2,is_bot:false,first_name:'Вася'}})}:{})
 const o=f.calls.filter(c=>/send|answer|edit/.test(c.method)).map(c=>c.method+' '+c.chat_id+': '+(c.text||'')).join('\n   ')
 console.log('▶',label,'«'+t+'»','\n  ',r?.type?'ИИ':o||'(молчит)')}
for(const t of ['/start','привет','Ириска, привет','помощь','мой профиль'])await go('личка чужой',t,{chat:55,who:55})
for(const t of ['помощь','настройки','ранги','правила','топ дня','топ недели','защита','язык','мут','бан','обнять','номер'])await go('группа владелец',t)
for(const t of ['мут 10 флуд','мут','мут 5 минут','мут на час','бан','кик','варн','варны','снять мут','обнять','повысить 3'])await go('ответом',t,{reply:true})
for(const t of ['мут 10','бан','настройки','защита'])await go('обычный участник',t,{who:8,reply:true})
