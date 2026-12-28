import {icon} from './style.mjs'
export const cool=(heat,days)=>heat*Math.pow(.5,Math.max(0,days)/3)
export function activity(heat,ref,db){
 const cells=Math.max(0,Math.min(10,Math.round(10*Math.log1p(heat)/Math.log1p(Math.max(20,ref)))))
 const mood=cells>=9?['огонь чата','вогонь чату','on fire']:cells>=7?['в ударе','у формі','on a roll']:
   cells>=4?['на связи','на зв’язку','around']:cells?['затихает','затихає','quieting down']:['спит','спить','asleep']
 const bar=icon(db,cells>=7?'high':cells>=4?'mid':'low').repeat(cells)+icon(db,'empty').repeat(10-cells)
 return {cells,bar,mood}
}
const units={
 ru:['год года лет','месяц месяца месяцев','день дня дней','час часа часов','минута минуты минут'],
 uk:['рік роки років','місяць місяці місяців','день дні днів','година години годин','хвилина хвилини хвилин'],
 en:['year years','month months','day days','hour hours','minute minutes']
}
function unit(n,i,lang){
 const k=lang==='en'?Number(n!==1):n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2
 return n+' '+units[lang][i].split(' ')[k]
}
export function span(from,to,lang='ru'){
 const a=new Date(from),z=new Date(Math.max(from,to))
 const advance=n=>{
   const d=new Date(a)
   d.setUTCMonth(a.getUTCMonth()+n,1)
   const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
   d.setUTCDate(Math.min(last,a.getUTCDate()))
   return d
 }
 let months=(z.getUTCFullYear()-a.getUTCFullYear())*12+z.getUTCMonth()-a.getUTCMonth()
 if(advance(months)>z)months--
 const t=Math.floor((z-advance(months))/60000)
 const parts=[Math.floor(months/12),months%12,Math.floor(t/1440),Math.floor(t/60)%24,t%60]
 const i=parts.findIndex(Boolean)
 if(i<0)return {ru:'меньше минуты',uk:'менше хвилини',en:'less than a minute'}[lang]
 return unit(parts[i],i,lang)+(parts[i+1]&&months<120?' '+unit(parts[i+1],i+1,lang):'')
}
export function initPeople(db){
 db.exec(`CREATE TABLE IF NOT EXISTS people(c INTEGER,u INTEGER,since INTEGER DEFAULT 0,total INTEGER DEFAULT 0,
   warns INTEGER DEFAULT 0,mutes INTEGER DEFAULT 0,kicks INTEGER DEFAULT 0,bans INTEGER DEFAULT 0,
   heat REAL DEFAULT 0,day INTEGER DEFAULT 0,PRIMARY KEY(c,u)) WITHOUT ROWID`)
 const columns=db.exec('PRAGMA table_info(people)').map(x=>x.name)
 if(!columns.includes('lastSeen'))db.exec('ALTER TABLE people ADD COLUMN lastSeen INTEGER DEFAULT 0')
 if(!columns.includes('nickname'))db.exec('ALTER TABLE people ADD COLUMN nickname TEXT')
 if(!db.get('historyImported')){
   db.exec(`INSERT OR IGNORE INTO people(c,u,warns)
     SELECT CAST(substr(k,6,instr(substr(k,6),':')-1) AS INTEGER),CAST(substr(k,6+instr(substr(k,6),':')) AS INTEGER),
     json_array_length(v) FROM state WHERE k LIKE 'warn:%'`)
   db.set('historyImported',true)
 }
}
export function joined(db,c,u,time){
 db.exec(`INSERT INTO people(c,u,since,lastSeen) VALUES(?,?,?,?)
   ON CONFLICT(c,u) DO UPDATE SET since=CASE WHEN people.since=0 THEN excluded.since ELSE people.since END,
   lastSeen=max(people.lastSeen,excluded.lastSeen)`,c,u,time,time)
}
export function record(db,j,c,target,op){
 if(j.applied||target<0)return
 const adds=kind=>Number(op===kind&&!j.warning?.failed)
 if(!['warn','mute','kick','ban'].includes(op))return
 db.exec(`INSERT INTO people(c,u,warns,mutes,kicks,bans) VALUES(?,?,?,?,?,?)
   ON CONFLICT(c,u) DO UPDATE SET warns=warns+excluded.warns,mutes=mutes+excluded.mutes,
   kicks=kicks+excluded.kicks,bans=bans+excluded.bans`,c,target,+!!j.warning||adds('warn'),adds('mute'),adds('kick'),adds('ban'))
}
export const past=(db,c,u)=>db.exec('SELECT * FROM people WHERE c=? AND u=?',c,u)[0]||{}
export function rollover(db,c,x,today){
 const people=Object.entries(x.people).filter(([,r])=>r[1])
 const heat=[]
 for(let i=0;i<people.length;i+=10){
   const group=people.slice(i,i+10)
   const old=new Map(db.exec('SELECT u,day,heat FROM people WHERE c=? AND u IN ('+group.map(()=>'?').join(',')+')',
     c,...group.map(([id])=>+id)).map(r=>[r.u,r]))
   const rows=group.map(([id,[name,n,,since,,last]])=>{
     const prev=old.get(+id)
     const h=(prev?cool(prev.heat,x.day-prev.day):0)+n
     heat.push(cool(h,today-x.day))
     return [c,+id,since?-since:0,n,h,x.day,last||0,name]
   })
   db.exec('INSERT INTO people(c,u,since,total,heat,day,lastSeen,nickname) VALUES '+rows.map(()=>'(?,?,?,?,?,?,?,?)').join(',')+
     ` ON CONFLICT(c,u) DO UPDATE SET total=total+excluded.total,heat=excluded.heat,day=excluded.day,lastSeen=max(lastSeen,excluded.lastSeen),nickname=excluded.nickname,
       since=CASE WHEN since=0 THEN excluded.since ELSE since END WHERE people.day<excluded.day`,...rows.flat())
 }
 heat.sort((a,b)=>a-b)
 x.ref=Math.max(20,heat[Math.ceil(.9*heat.length)-1]||0)
}
