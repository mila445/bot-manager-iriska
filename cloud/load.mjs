import {fixture} from './harness.mjs'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
const full=process.argv.includes('--full')
const f=fixture(),start=Date.UTC(2026,0,1),real=Date.now
let at=start
f.e.pace=true
if(full)f.env.AI={}
Date.now=()=>at
const times=[],profile={Worker:0,DO:0,AI:0,alarms:0,telegram:0,peak:0,maxCalls:0}
for(const c of [-1001,-1003])f.e.save(c,{owner:1,dest:c-1,ai:'review',abuse:full,fightAuto:full,flags:full?{top:true,links:true,forwards:true,stickers:true,fights:true,welcome:true}:undefined,policy:{
 flood:[4,1,'review'],spam:[4,20,'review'],raid:[8,20,'review'],rules:[['word','казино','review']]}})
async function drain(){
 if(f.storage.alarm&&f.storage.alarm<=at){
   profile.alarms++;await f.alarm()
 }
}
for(let i=0;i<22000;i++){
 // Simulated time, 50 distinct updates in one second per block of 1000.
 const offset=i%1000
 at=start+Math.floor((i-offset+Math.max(0,offset-49)*1000/951)*86400000/22000)
 if(i&&offset===0){f.restart();f.e.pace=true}
 await drain()
 f.chat=i%2?-1001:-1003
 const n=f.calls.length,begin=performance.now()
 const task=full&&i%70===1&&i<21000?await f.send('',10+i,{sticker:{file_unique_id:'s'+i,file_id:'stub'}}):
    full&&i%200===103?await f.send('ты чмо',10+i):
    full&&i%1000===105?await f.reply('ты чмо',10+i):
    i%200===0?await f.reply('Мут 2ч флуд'):i%200===101?await f.send('https://example.invalid/'+i,10+i):
    await f.send('запись '+i+' о погоде',10+i%30000,{from:{id:10+i%30000,first_name:'Гость '+i}})
 profile.Worker++
 if(task){
   profile.AI++
   await f.e.run({finish:f.id,result:task.type==='vision'?'safe':task.type==='fight'?{reaction:'neutral',confidence:.99}:{category:'ad',action:'review',confidence:.92,reason:'тест'}})
 }
 const calls=f.calls.length-n
 profile.maxCalls=Math.max(profile.maxCalls,calls)
 times.push(performance.now()-begin)
}
at+=full?1000:60000;await drain()
if(full){
 for(let n=0;n<100&&f.e.exec('SELECT id FROM jobs').length;n++){at+=1000;await drain()}
 profile.vision=f.e.stats.vision
 profile.text=f.e.stats.mod
 profile.files=profile.vision/6
 profile.telegramFiles=profile.files*2
}
profile.DO=f.e.stats.do
profile.peak=50
profile.telegram=f.calls.length+(profile.telegramFiles||0)
profile.neurons=(profile.vision||0)+(f.e.stats.mod||0)+(f.e.stats.talk||0)
profile.sqlReadLowerBound=f.stats.read;profile.sqlWrite=f.stats.write
profile.localMS=Number(times.reduce((a,b)=>a+b).toFixed(2))
profile.p99MS=Number(times.sort((a,b)=>a-b)[Math.floor(.99*times.length)].toFixed(3))
profile.estimatedGBs=Number((.128*(profile.localMS/1000+.1*profile.telegram)).toFixed(3))
profile.peakRequests=50
Date.now=real
assert.equal(f.e.exec('SELECT count(*) AS n FROM jobs')[0].n,0)
assert.equal(f.e.exec("SELECT count(*) AS n FROM state WHERE k LIKE 'check:%'")[0].n,0)
assert.equal(f.list('restrictChatMember').length,110)
if(full)assert.equal(profile.files,300)
else assert.equal(profile.AI,110)
if(!full)assert.ok(profile.sqlWrite<60000&&profile.DO<60000&&profile.neurons<6000)
assert.ok(profile.maxCalls<=30)
console.log(JSON.stringify(profile,null,2))
