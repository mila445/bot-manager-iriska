import {live,assert} from './live.mjs'
import {sources} from './journal.mjs'
// Снимок после команд в 0.9 (bf9bf12), только вымышленные участники.
live('Переход с 0.9 без повторной настройки',async f=>{
 const cfg={
  "owner": 1,
  "dest": -1002,
  "flags": {
   "bio": true,
   "pairs": true,
   "awards": true
  },
  "policy": {
   "spam": [
    4,
    30,
    "mute",
    60
   ]
  },
  "ranks": {
   "8": {
    "n": 3,
    "name": "Лис"
   }
  },
  "tracking": 1798561667,
  "rulebook": [
   {
    "text": "Чай без рекламы",
    "entities": [],
    "photos": []
   }
  ],
  "bookVersion": 1,
  "rulesText": "Чай без рекламы"
 }
 const state={
  "dest:-1002": -1001,
  "bio:-1001:2": {
   "nick": "Сова",
   "nicks": [
    "Сова"
   ],
   "awards": [
    {
     "t": "за помощь",
     "by": "",
     "at": 1798561667
    }
   ]
  },
  "warn:-1001:2": [
   {
    "id": 6,
    "time": 1798561667,
    "reason": "реклама",
    "pending": false
   }
  ],
  "pair:-1001:2": {
   "id": 7,
   "token": "card:2094b28ebdd24f5d8d968bb2209aaee8",
   "doc": {
    "a": 7,
    "b": 2,
    "n": 1,
    "since": 1798561667451,
    "parts": [
     3,
     12,
     9,
     8,
     13
    ],
    "all": false,
    "flip": 0,
    "spicy": 0
   }
  },
  "pair:-1001:7": {
   "id": 2,
   "token": "card:2094b28ebdd24f5d8d968bb2209aaee8",
   "doc": {
    "a": 7,
    "b": 2,
    "n": 1,
    "since": 1798561667451,
    "parts": [
     3,
     12,
     9,
     8,
     13
    ],
    "all": false,
    "flip": 0,
    "spicy": 0
   }
  }
 }
 f.e.save(f.chat,cfg)
 for(const [k,v] of Object.entries(state))f.e.set(k,v)
 f.reset()
 assert.deepEqual(f.e.cfg(f.chat),cfg)
 for(const [k,v] of Object.entries(state))assert.deepEqual(f.e.get(k),v)
 assert.deepEqual(sources(f.e,-1002),[f.chat])
 await f.send('Правила');await f.tick(3)
 assert.equal(f.last().text,cfg.rulesText)
})
live('Отдельная новая группа владельца становится журналом',async f=>{
 f.e.save(-1004,{joined:'home',migrated:true,title:'Архив'})
 await f.send('Ириска журнал -1004');await f.tick(3);f.reset()
 assert.deepEqual(sources(f.e,-1004),[f.chat])
 assert.ok(!f.e.cfg(-1004).joined)
})
for(const label of [/Оформление/,/Сделать пост/])live('Безопасный пример '+label,async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(2);await f.press(label);await f.tick(2)
 await f.press(/Пример/);await f.tick(2)
 assert.match(f.calls.findLast(x=>x.text).text,/Лис|Встреча/)
 assert.equal(f.list('sendMessage').filter(p=>p.chat_id<0).length,0)
})
live('Первое слово сразу открывает выбор наказания',async f=>{
 f.chat=1;f.e.set('lang:1','ru')
 await f.send('/start');await f.tick(2)
 await f.press(/Запретные слова/);await f.tick(2);await f.press(/Изменить/);await f.tick(2)
 await f.send('кипарис');await f.tick(2)
 assert.match(f.last().text,/Что делать/)
 await f.press(/Мут 1 час/);f.reset()
 assert.equal(f.e.cfg(-1001).policy.rules[0][2],'mute 60')
})
