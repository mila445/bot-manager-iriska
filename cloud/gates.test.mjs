import {live,assert} from './live.mjs'
import {commands} from './access.mjs'
import {permitted} from './features.mjs'
live('Каждый порог проверяется до запуска команды',async f=>{
 const cfg={migrated:true,ranks:{8:{n:4}},flags:{},access:{}}
 for(const cmd of Object.keys(commands)){
   cfg.access[cmd]=5
   f.config(cfg)
   assert.equal(permitted(f.e,f.chat,8,{cmd}),false,cmd)
 }
})
live('До запуска РП успели выключить',async f=>{
 await f.reply('Обнять',7)
 f.config({flags:{rp:false}});f.reset();await f.tick(3)
 assert.equal(f.list('sendMessage').length,0)
})
live('Кнопка жалобы после отключения недействительна',async f=>{
 await f.reply('Жалоба',7);await f.tick(2)
 f.config({flags:{reports:false}});f.reset();await f.press(/^Мут/,1)
 assert.equal(f.list('restrictChatMember').length,0)
})
live('Ранг на ступень ниже · полный путь сообщения',async f=>{
 const inputs={
   mute:'Мут',unmute:'Снять мут',ban:'Бан спам',unban:'Снять бан',kick:'Кик',warn:'Пред',unwarn:'Снять пред',warns:'Преды',
   resetwarns:'Сбросить преды',report:'Жалоба',assign:'Повысить 2',demote:'Понизить',ranks:'Ранги',staff:'Кто админ',
   resign:'Покинуть пост',clean:'Ириска очистить медиа',inactive:'Ириска неактив 30 дней',prune:'Ириска кик неактив 30 дней',
   me:'Кто я',top:'Топ дня',play:'Обнять',rp:'РП',help:'Помощь',showRules:'Правила',language:'Язык',settings:'Настройки',
   rules:'!Правила Тест',guard:'Защита',ai:'!ИИ выкл',ask:'Ириска, который час?',nick:'+ник Лис',motto:'+девиз Чай',
   thanks:'Спасибо',award:'Наградить за помощь',awards:'Мои награды',marry:'Брак',divorce:'Развод',writeNote:'+заметка а\nб',
   readNote:'Заметка а',listNotes:'Заметки',draw:'Розыгрыш 1 мин 1 Приз'
 }
 const flags={draw:true,pairs:true,notes:true,rep:true,top:true}
 const access=Object.fromEntries(Object.keys(commands).map(x=>[x,5]))
 f.config({flags,access,ranks:{8:{n:4},2:{n:2}},migrated:true})
 assert.deepEqual(Object.keys(commands).filter(x=>!inputs[x]).sort(),['delete','enter','view'])
 for(const [key,t] of Object.entries(inputs)){
   await f.reply(t,8);await f.tick(2)
   assert.equal(f.calls.length,0,key)
 }
})
