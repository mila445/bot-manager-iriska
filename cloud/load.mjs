import {fixture} from './harness.mjs'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
const f=fixture(),start=Date.UTC(2026,0,1),real=Date.now
let at=start
f.e.pace=true
Date.now=()=>at
const times=[],profile={Worker:0,DO:0,AI:0,alarms:0,telegram:0,peak:0,maxCalls:0}
for(const c of [-1001,-1003])f.e.save(c,{owner:1,dest:c-1,ai:'review',policy:{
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
 const task=i%200===0?await f.reply('Мут 2ч флуд'):i%200===101?await f.send('https://example.invalid/'+i,10+i):
    await f.send('запись '+i+' о погоде',10+i%30000)
 profile.Worker++
 if(task){
   profile.AI++
   await f.e.run({finish:f.id,result:{category:'ad',action:'review',confidence:.92,reason:'тест'}})
 }
 const calls=f.calls.length-n
 profile.maxCalls=Math.max(profile.maxCalls,calls)
 times.push(performance.now()-begin)
}
at+=60000;await drain()
profile.DO=f.e.stats.do
profile.peak=50
profile.telegram=f.calls.length
profile.neurons=(f.e.stats.mod||0)+(f.e.stats.talk||0)
profile.sqlReadLowerBound=f.stats.read;profile.sqlWrite=f.stats.write
profile.localMS=Number(times.reduce((a,b)=>a+b).toFixed(2))
profile.p99MS=Number(times.sort((a,b)=>a-b)[Math.floor(.99*times.length)].toFixed(3))
profile.estimatedGBs=Number((.128*(profile.localMS/1000+.1*profile.telegram)).toFixed(3))
profile.peakRequests=50
Date.now=real
assert.equal(f.e.exec('SELECT count(*) AS n FROM jobs')[0].n,0)
assert.equal(f.e.exec("SELECT count(*) AS n FROM state WHERE k LIKE 'check:%'")[0].n,0)
assert.equal(f.list('restrictChatMember').length,110)
assert.equal(profile.AI,110)
assert.ok(profile.sqlWrite<60000&&profile.DO<60000&&profile.neurons<6000)
assert.ok(profile.maxCalls<=30)
console.log(JSON.stringify(profile,null,2))
