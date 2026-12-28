// Город: ответ Gemma в ```json, нужная страна, выдуманное место.
import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from './ask.mjs'
const run=async(t,reply,results,lang='ru')=>{
 const asked=[]
 t.mock.method(globalThis,'fetch',async u=>{asked.push(new URL(u));return new Response(JSON.stringify({results}))})
 return {r:await world({run:async()=>({choices:[{message:{content:reply}}]})},{q:{kind:'time',city:'Одесі'},lang}),asked}
}
const lt={name:'Одесса',country:'Литва',country_code:'LT',latitude:1,longitude:1,timezone:'Europe/Vilnius'}
const ua={name:'Одесса',country:'Украина',country_code:'UA',latitude:2,longitude:2,timezone:'Europe/Kyiv'}
test('страна из ответа важнее порядка в поиске',async t=>{
 const {r,asked}=await run(t,'```json\n{"city":"Одесса","local":"Одеса","country":"UA"}\n```',[lt,ua],'uk')
 assert.equal(asked[0].searchParams.get('name'),'Одесса');assert.equal(asked[0].searchParams.get('language'),'ru')
 assert.equal(r.place.timezone,'Europe/Kyiv');assert.equal(r.place.name,'Одеса');assert.equal(r.place.country,'Україна')
})
test('не место: в поиск не ходим',async t=>{
 const {r,asked}=await run(t,'{"city":""}',[ua]);assert.ok(r.unknown);assert.equal(asked.length,0)
})
test('мусор от ИИ: ищем как написано',async t=>{
 const {asked}=await run(t,'не знаю',[ua]);assert.equal(asked[0].searchParams.get('name'),'Одесі')
})
