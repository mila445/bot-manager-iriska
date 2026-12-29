// Что видит человек: node cloud/look.mjs.
import {fixture} from './harness.mjs'
const go=async(label,t,{chat=-1001,who=1,reply,cfg={}}={})=>{
 const f=fixture()
 f.env.AI={}
 f.e.save(-1001,{owner:1,dest:-1002,title:'Чат',migrated:true,ranks:{3:{n:5,name:'Оля'}},...cfg})
 if(chat===1)f.e.set('lang:1','ru')
 f.chat=chat
 const from={id:who,first_name:who===1?'Кун':'Лис'}
 const extra=reply?{reply_to_message:f.msg('плохо',2,{from:{id:2,first_name:'Вася'}})}:{}
 const r=await f.send(t,who,{from,...extra})
 const o=f.calls.filter(c=>/send|answer|edit/.test(c.method)).map(c=>{
   const buttons=c.reply_markup?.inline_keyboard||c.reply_markup?.keyboard||[]
   const lines=buttons.map(row=>row.map(b=>'['+b.text+']').join(' '))
   return [(c.chat_id===-1002?'Журнал · ':'')+(c.text||c.caption||''),...lines].join('\n')
 }).join('\n')
 console.log('▶',label,'«'+t+'»','\n',r?.type?'ИИ':o||'(молчит)')
 f.db.close()
}
await go('личка владельца','/start',{chat:1})
await go('топ включён','топ дня',{cfg:{flags:{top:true}}})
for(const t of ['/start','привет','Ириска, привет','помощь','мой профиль'])await go('личка чужой',t,{chat:55,who:55})
for(const t of ['Ириска, неактив 30 дней','Ириска, кик неактив 30 дней','Кто админ','помощь','настройки','ранги','правила','топ дня','топ недели','защита','язык','мут','бан','обнять','номер',
 'Ириска, сколько времени?','Ириска, погода','Ириска, кто поёт?','Ириска, какая вероятность, что я выиграю?'])await go('группа владелец',t)
for(const t of ['мут 10 флуд','мут','мут 5 минут','мут на час','бан','кик','варн','варны','снять мут','обнять','повысить 3',
 'пред флуд','снять пред','сбросить преды','преды','снять бан','профиль','жалоба'])await go('ответом',t,{reply:true})
for(const t of ['мут 10','бан','настройки','защита','помощь'])await go('обычный участник',t,{who:8,reply:true})
const life={flags:{bio:true,rep:true,pairs:true,notes:true,awards:true,draw:true}}
for(const t of ['+ник Сова','+девиз Чай и книги','спасибо','Наградить за помощь','Брак','+заметка торг\nСначала договоритесь.',
 'Розыгрыш 2 часа 1 Книга','Кто я'])await go('жизнь чата',t,{cfg:life,reply:true})
await go('развод','Развод',{cfg:life})
await go('список заметок','Заметки',{cfg:life})
await go('чтение заметки','Заметка Торг',{cfg:life})
await go('новые правила','+правила\nДавайте без рекламы.')
await go('удаление правил','-правила',{cfg:{rulesText:'Давайте без рекламы.'}})
for(const lang of ['uk','en']){
 for(const t of ['помощь','мут 10 флуд','пред','жалоба','ранги'])await go(lang,t,{cfg:{lang},reply:true})
}
for(const danger of ['call','quiet','off'])await go(danger,'ищу девочку 14 лет',{who:7,cfg:{flags:{danger}}})
import {sections,describe} from './guide.mjs'
for(const key of ['spam','flood','raid','words','late','log','warns','ranks','welcome','pairs']){
 const f=sections.find(x=>x.key===key)
 console.log('▶',f.name[0],'\n'+describe(f,r=>r,{}).replace(/<[^>]*>/g,''))
}
