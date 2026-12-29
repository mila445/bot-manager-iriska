// Учёба: молча записываем, что и почему сделала команда. ТОЛЬКО запись.
// Владелец запретил пользоваться выученным, пока сам не разрешит: читать отсюда можно лишь меню и тестам.
import {redact,minor,reserve} from './ai.mjs'
import {rank} from './ranks.mjs'
import {talkCount} from './banter.mjs'
// Сокращения админов: «оск» – оскорбление. Незнакомое остаётся как написано.
const short={'оск':'оскорбление','оскор':'оскорбление','оскорб':'оскорбление','рек':'реклама','рекл':'реклама','угр':'угроза','пров':'провокация','провок':'провокация','неад':'неадекватное поведение',
 'неадекват':'неадекватное поведение','попр':'попрошайничество','полит':'политика','мош':'мошенничество','мошен':'мошенничество','порн':'порно','цп':'детское порно','нсфв':'порно','nsfw':'порно','род':'родные','родни':'родные',
 'разж':'разжигание вражды','розпал':'разжигание вражды','токс':'токсичность','капс':'капслок','фл':'флуд','сп':'спам','деанон':'личные данные','докс':'личные данные','накр':'накрутка','обр':'образа','образ':'образа','матюки':'мат','18+':'пошлость'}
export const spell=s=>String(s||'').replace(/(?<![\p{L}\d])(?:[\p{L}]+|18\+)(?![\p{L}\d])\.?/gu,w=>short[w.toLowerCase().replace(/\.$/,'')]||w)
const DAYS=90,MAX=2000
const now=()=>Math.floor(Date.now()/1000)
export const learning=cfg=>cfg.flags?.learn!==false
const kinds=['sticker','animation','photo','video','voice','video_note','document']
// Без имён, ссылок и номеров. Всё, что касается детей, не храним.
export function snapshot(r){
 const text=r.text||r.caption||'',kind=kinds.find(k=>r[k])||'text'
 if(minor(text)||kind==='text'&&!text.trim())return
 const u=r.from||{},names=[u.first_name,u.last_name,u.username].filter(Boolean).map(token=>({token,label:'Участник'}))
 return {x:redact(text,names).slice(0,240),kind}
}
export function learn(db,c,lesson,{target,op,seconds=0,reason='',by}){
 if(!lesson||!by||!learning(db.cfg(c)))return
 db.exec('INSERT INTO lessons(c,at,u,act,secs,why,kind,x) VALUES(?,?,?,?,?,?,?,?)',c,now(),target||0,op,seconds,
   reason==='—'?'':redact(spell(reason)).slice(0,120),lesson.kind||'text',lesson.x||'')
 db.thought=0
 const {id}=db.exec('SELECT MAX(rowid) id FROM lessons')[0]
 db.exec('INSERT OR REPLACE INTO verdicts(id,admin,v,tries) VALUES(?,?,?,0)',id,by,lesson.x?null:'unsure')
}
// Мусорка: админы сами пересылают нарушителей и пишут рядом, что сделали. Комментарий к пересылке
// Telegram присылает ДО неё, а обычную подпись – после, поэтому понимаем оба порядка.
const verbs=[['ban',/(?<!\p{L})(?:за)?бан(?!к|а?н|д)|(?<!\p{L})(?:в )?чс(?!\p{L})|(?<![\p{L}])ban(?:ned)?(?!\p{L})|(?<!\p{L})(?:заблок|забанен)/iu],['kick',/(?<!\p{L})(?:кик|кік|выгнал|вигнал|kick|исключ[её]н|виключен)/iu],
 ['mute',/(?<!\p{L})(?:за)?(?:мут|мьют|м'ют)|(?<!\p{L})mute|(?<!\p{L})(?:ограничен|обмежен)|🔇/iu],['warn',/(?<!\p{L})(?:пред(?!лож|лаг|став|ме|ел)|варн|предупр|поперед|warn)/iu],['delete',/(?<!\p{L})(?:удал|видал)/iu]]
export function note(text='',bot){
 if(/(?<!\p{L})(?:раз(?:бан|мут)|роз(?:бан|мут)|сня[лт]|зня[лт]|un(?:ban|mute|warn)|не ограничен|не обмежен|разблок|розблок|🔊)/iu.test(text)||/🔊/u.test(text))return
 const act=verbs.find(([,re])=>re.test(text))?.[0]
 const d=text.match(/(\d{1,4})\s*(мин|хв|м(?!\p{L})|час|ч(?!\p{L})|годин|год(?!\p{L})|д(?!\p{L})|дн|день|дня|сут|доб|нед|тиж|мес|міс)\p{L}*/iu)
 const unit=d&&(/^(?:мин|хв|м$)/i.test(d[2])?60:/^(?:ч|год)/i.test(d[2])?3600:/^(?:нед|тиж)/i.test(d[2])?604800:/^(?:мес|міс)/i.test(d[2])?2592000:86400)
 const told=text.match(/(?:причина|за что|за що|reason|motivo)\s*[:\-–—]?\s*(.+)/iu)?.[1]
 const why=(told||bot&&' '||text.replace(d?.[0]||'','').replace(/(?<!\p{L})(?:за)?(?:бан|мут|мьют|кик|кік|пред|варн|удал|видал)\p{L}*/giu,'').replace(/(?<!\p{L})(?:на|за|в|дал|дала|выдал|выдала)(?!\p{L})/giu,''))
   .replace(/[\s,.:;–—-]+/g,' ').trim().slice(0,120)
 return {act,secs:act==='mute'&&d?+d[1]*unit:0,why}
}
export function dump(db,rooms,m){
 if(!rooms.length||m.edited)return
 const o=m.forward_origin,room=m.chat.id,anon=m.sender_chat?.id===room,robot=!anon&&!!m.from?.is_bot
 if(!anon&&(m.sender_chat||!m.from)||String(m.from?.id)===String(db.env.BOT_ID))return
 const by=anon?room:m.from.id,c=rooms.find(x=>rank(db,x,by)>0)??rooms[0],time=now()
 if(!learning(db.cfg(c)))return
 const load=k=>{const s=db.get(k);return s?.end>time?s:{end:0,open:[]}}
 const apply=(id,x)=>{
   db.exec("UPDATE lessons SET act=?,secs=?,why=? WHERE rowid=? AND act='punished'",x.act||'punished',x.secs,redact(spell(x.why)),id)
   db.exec("UPDATE verdicts SET v=CASE WHEN v='unsure' THEN v END,own=NULL,tries=0 WHERE id=?",id);db.thought=0
 }
 // Записи другого бота (Group Help) связываем с пересылкой по ID или имени, иначе – только если рядом по времени.
 const rk='dump:'+room,shared=load(rk);shared.notes??=[]
 const about=(x,f)=>f.u&&x.text.includes(String(f.u))||[f.n,f.l].some(n=>n?.length>2&&x.text.toLowerCase().includes(n.toLowerCase()))
 const pick=(list,test)=>{const i=list.findLastIndex(test);return i<0?null:list.splice(i,1)[0]}
 if(robot){
   const text=m.text||m.caption||'',x=!o&&note(text,true)
   if(!x?.act)return
   const entry={...x,text:text.slice(0,500),at:time}
   const f=pick(shared.open,f=>about(entry,f))||pick(shared.open,f=>time-f.at<=60)
   if(f)apply(f.id,x)
   else shared.notes=[...shared.notes,entry].slice(-20)
   shared.end=time+600;db.set(rk,shared);return
 }
 const k=rk+':'+by,s=load(k)
 s.end=time+600
 // Админ пересылает запись Group Help, а нарушение прикладывает своим скриншотом.
 const shot=!o&&m.photo?.length,record=o?.sender_user?.is_bot
 if(o&&!record||shot){
   if(o?.type==='channel'&&!m.text&&!m.caption)return
   const u=shot?{}:o.sender_user||{first_name:o.sender_user_name}
   const lesson=snapshot(shot?{photo:m.photo,from:{}}:{...m,from:u})
   if(!lesson)return
   const said=s.before&&time-s.before.at<=(s.before.used?10:s.before.act?180:5)?s.before:null
   // Одна подпись на пачку пересылок подряд, но не на следующий случай.
   if(said){said.used=true;said.at=time}
   const own=shot&&m.caption&&note(m.caption.slice(0,200))||null
   learn(db,c,lesson,{target:0,op:own?.act||said?.act||'punished',seconds:own?.act?own.secs:said?.secs||0,reason:own?.why||said?.why||'',by})
   const {id}=db.exec('SELECT MAX(rowid) id FROM lessons')[0]
   if(shot){
     const file=(m.photo.findLast(p=>!(p.file_size>600000))||m.photo[0]).file_id
     db.set('shots',[...db.get('shots',[]),{id,c,file}].slice(-30))
   }
   if(!own?.act&&!said?.act){
     const f={id,u:u.id,n:u.first_name,l:u.username,at:time}
     const x=pick(shared.notes,x=>about(x,f))||pick(shared.notes,x=>time-x.at<=60)
     if(x)apply(f.id,x)
     else{
       s.open=[...s.open,f.id].slice(-20);shared.open=[...shared.open,f].slice(-20)
     }
     shared.end=time+600;db.set(rk,shared)
   }
   const names=db.get('names:'+c,{}),name=anon?'Аноним':m.from.first_name
   if(name&&names[by]!==name)db.set('names:'+c,{...names,[by]:name})
 }else{
   const text=m.text||m.caption||'',x=record?note(text.slice(0,500),true):!o&&text.length<=200&&text&&note(text)
   if(!x||!x.act&&!x.why)return
   if(!s.open.length)s.before={...x,at:time}
   else{
     for(const id of s.open)apply(id,x)
     if(x.act&&shared.open.some(f=>s.open.includes(f.id))){shared.open=shared.open.filter(f=>!s.open.includes(f.id));db.set(rk,shared)}
     s.open=[];delete s.before
   }
 }
 db.set(k,s)
}
const orphans=db=>db.exec('DELETE FROM verdicts WHERE id NOT IN (SELECT rowid FROM lessons)')
// Сняли наказание в первые десять минут – значит, выдали по ошибке. Плохой пример не учим,
// а если снял другой человек, это минус к ровности того, кто выдал.
export function unlearn(db,c,target,by){
 const rows=db.exec('SELECT rowid id FROM lessons WHERE c=? AND u=? AND at>?',c,target,now()-600)
 if(!rows.length)return
 const undone=db.get('undone:'+c,{})
 for(const {id} of rows){
   const admin=db.exec('SELECT admin FROM verdicts WHERE id=?',id)[0]?.admin
   if(admin&&admin!==by)undone[admin]=(undone[admin]||0)+1
   db.exec('DELETE FROM lessons WHERE rowid=?',id)
 }
 db.set('undone:'+c,undone);orphans(db)
}
// Сравнение – расчёт, а не ИИ. fair – сошлись, harsh и soft – разница в силе, wrong – наказан ни за что, unsure – по тексту не понять.
const power={allow:0,delete:1,warn:2,mute:3,kick:4,ban:5}
export function compare({act,why='',x=''},own,sure=1){
 // Просто переслали в мусорку: наказан, но как – не написали.
 if(act==='punished')act=own==='allow'?'warn':own
 const a=power[act],b=power[own],d=a-b
 if(!d||a&&b&&Math.abs(d)<3)return 'fair'
 if(sure<.6||/флуд|спам|повтор|flood|spam|опять|снова|знову/i.test(why)&&!b||x.trim().split(/\s+/).length<2)return 'unsure'
 return !b?'wrong':d>0?'harsh':'soft'
}
const DAILY=80
// Берёт один необдуманный пример. Решения админа модель не видит, иначе она просто соглашается.
export function ponder(db){
 if(!db.env.AI||now()-(db.thought||0)<20||(db.stats.judge||0)>=DAILY)return
 const shots=db.get('shots',[])
 if(shots.length&&(db.stats.shots||0)<40&&(db.stats.mod||0)<5000){
   const [{id,file},...rest]=shots
   db.set('shots',rest);db.thought=now()
   db.stats.shots=(db.stats.shots||0)+1;db.stats.mod=(db.stats.mod||0)+15;db.set('day',db.stats)
   return {type:'shot',id,data:{file}}
 }
 const row=db.exec("SELECT l.rowid id,l.c,l.act,l.why,l.x,v.own,v.tries FROM verdicts v JOIN lessons l ON l.rowid=v.id WHERE v.v IS NULL AND v.tries<4 AND (l.act<>'punished' OR l.at<?) ORDER BY l.at DESC LIMIT 1",now()-600)[0]
 if(!row){db.thought=now()+280;return}
 const cfg=db.cfg(row.c)
 const precedents=db.exec("SELECT l.x,l.act,v.own,v.v FROM verdicts v JOIN lessons l ON l.rowid=v.id WHERE l.c=? AND v.v IN ('admin','iriska') ORDER BY l.at DESC LIMIT 6",row.c)
   .map(p=>({text:p.x.slice(0,120),action:p.v==='iriska'?p.own:p.act!=='punished'?p.act:p.own!=='allow'?p.own:'warn'}))
 const data={text:row.x,rules:redact(cfg.rulesText||'').slice(0,400),precedents,
   // Самопроверка: не сошлась с админом – думает второй раз, уже зная его довод.
   ...(row.own?{objection:row.act+(row.why?' · '+row.why:'')}:{})}
 if(!reserve(db.stats,row.c,'judge',data,db.env.CHAT_COUNT))return
 db.thought=now();db.stats.judge=(db.stats.judge||0)+1;db.set('day',db.stats)
 db.exec('UPDATE verdicts SET tries=tries+1 WHERE id=?',row.id)
 return {type:'judge',id:row.id,data}
}
// Прочитали скриншот: текст без имён и номеров идёт в пример и на обдумывание.
export function seen(db,id,text){
 const row=db.exec('SELECT x,kind FROM lessons WHERE rowid=?',id)[0]
 if(!text||!row||row.x)return
 if(minor(text)){db.exec('DELETE FROM lessons WHERE rowid=?',id);orphans(db);return}
 db.exec('UPDATE lessons SET x=? WHERE rowid=?',redact(text).slice(0,240),id)
 db.exec('UPDATE verdicts SET v=NULL,own=NULL,tries=0 WHERE id=?',id);db.thought=0
}
export function judged(db,id,result){
 if(!result)return
 const row=db.exec('SELECT l.act,l.why,l.x,v.own,v.v FROM verdicts v JOIN lessons l ON l.rowid=v.id WHERE v.id=?',id)[0]
 if(!row||row.v)return
 let v=compare(row,result.action,result.sure)
 if(!['fair','unsure'].includes(v)&&!row.own)v=null // спорное: сначала перепроверить себя
 db.exec('UPDATE verdicts SET own=?,v=?,expl=? WHERE id=?',result.action,v,redact(result.why),id)
}
export function tidy(db){
 db.exec('DELETE FROM lessons WHERE at<?',now()-DAYS*86400)
 // Через сутки пример уже ни с кем не связан.
 db.exec('UPDATE lessons SET u=0 WHERE u<>0 AND at<?',now()-86400)
 for(const {c} of db.exec('SELECT c FROM lessons GROUP BY c HAVING COUNT(*)>?',MAX))
   db.exec('DELETE FROM lessons WHERE c=? AND rowid NOT IN (SELECT rowid FROM lessons WHERE c=? ORDER BY at DESC LIMIT ?)',c,c,MAX)
 orphans(db)
}
// Ровность: доля решений, где логика сошлась или владелец подтвердил. Отменённые другими – минус.
export function steadiness(db,c){
 const undone=db.get('undone:'+c,{}),by={}
 for(const {admin,v,n} of db.exec('SELECT v.admin,v.v,COUNT(*) n FROM verdicts v JOIN lessons l ON l.rowid=v.id WHERE l.c=? GROUP BY v.admin,v.v',c)){
   const x=by[admin]??={good:0,bad:0}
   if(['fair','admin'].includes(v))x.good+=n
   else if(['wrong','iriska'].includes(v))x.bad+=n
   else if(['harsh','soft'].includes(v))x.bad+=n/2
 }
 for(const [admin,n] of Object.entries(undone))(by[admin]??={good:0,bad:0}).bad+=n
 return Object.entries(by).map(([admin,{good,bad}])=>({admin,n:Math.round(good+bad),rate:good+bad?Math.round(good/(good+bad)*100):0})).filter(x=>x.n)
   .sort((a,b)=>a.rate-b.rate)
}
const disputed="v.v IN ('wrong','harsh','soft')"
export function learnPanel(db,c,cfg,path,b,tr,escape){
 const [,act,arg,who]=path.split('.')
 if(act==='on'||act==='off'){(cfg.flags??={}).learn=act==='on';db.save(c,cfg)}
 if(act==='wipe'){db.exec('DELETE FROM lessons WHERE c=?',c);orphans(db);db.del('undone:'+c);db.del('banter:'+c)}
 const names={mute:tr('мут','мут','mute'),warn:tr('пред','пред','warning'),ban:tr('бан','бан','ban'),kick:tr('кик','кік','kick'),
   delete:tr('удалить','видалити','delete'),punished:tr('наказать','покарати','punish'),allow:tr('не наказывать','не карати','leave it')}
 const title=tr('🎓 Учёба','🎓 Навчання','🎓 Learning')
 if(act==='team'){
   const list=steadiness(db,c)
   return {title:title+' · '+tr('ровность команды','рівність команди','team consistency'),back:'learn',rows:[],
     body:(list.length?list.slice(0,30).map(x=>escape(cfg.ranks?.[x.admin]?.name||db.get('names:'+c,{})[x.admin]||(String(x.admin)===String(db.env.OWNER_ID)?tr('Владелец','Власник','Owner'):x.admin))+' · '+
       (x.n<10?tr('мало данных','мало даних','not enough data'):x.rate+'%')+' · '+x.n).join('\n'):tr('Пока не с чем сравнивать.','Поки немає що порівнювати.','Nothing to compare yet.'))+
       '\n\n'+tr('Процент – как часто решения сходятся с логикой. Это подсказка, а не приговор: ИИ видит только текст.','Відсоток – як часто рішення збігаються з логікою. Це підказка, а не вирок: ШІ бачить лише текст.',
         'How often decisions match the logic. A hint, not a verdict: AI sees text only.')}
 }
 if(act==='boss'&&['admin','iriska','unsure'].includes(who))
   db.exec('UPDATE verdicts SET v=? WHERE id=? AND id IN (SELECT rowid FROM lessons WHERE c=?)',who,+arg,c)
 if(['argue','boss'].includes(act)){
   const x=db.exec('SELECT l.rowid id,l.x,l.act,l.why,v.own,v.expl FROM verdicts v JOIN lessons l ON l.rowid=v.id WHERE l.c=? AND '+disputed+' ORDER BY l.at DESC LIMIT 1',c)[0]
   if(!x)return {title:'⚖️ '+tr('Спорные','Спірні','Disputed'),body:tr('Спорных решений нет.','Спірних рішень немає.','No disputed decisions.'),rows:[],back:'learn'}
   return {title:'⚖️ '+tr('Кто прав?','Хто правий?','Who is right?'),back:'learn',
     body:'<blockquote>'+escape(x.x)+'</blockquote>\n'+tr('Админ','Адмін','Admin')+' · '+names[x.act]+(x.why?' · '+escape(x.why):'')+
       '\n'+tr('Ириска','Іриска','Iriska')+' · '+names[x.own]+(x.expl?' · '+escape(x.expl):''),
     rows:[[b(tr('Админ прав','Адмін правий','Admin is right'),'learn.boss.'+x.id+'.admin'),b(tr('Права Ириска','Іриска права','Iriska is right'),'learn.boss.'+x.id+'.iriska')],
       [b(tr('Непонятно, убрать','Незрозуміло, прибрати','Unclear, skip'),'learn.boss.'+x.id+'.unsure')]]}
 }
 const on=learning(cfg),count=Object.fromEntries(db.exec("SELECT COALESCE(v.v,'new') v,COUNT(*) n FROM lessons l LEFT JOIN verdicts v ON v.id=l.rowid WHERE l.c=? GROUP BY 1",c).map(r=>[r.v,r.n]))
 const n=(...k)=>k.reduce((a,x)=>a+(count[x]||0),0)
 const sum=Object.values(count).reduce((a,x)=>a+x,0),good=n('fair','admin','iriska'),argue=n('wrong','harsh','soft'),same=n('fair','admin'),done=same+argue+n('iriska')
 const body=tr('Смотрю, за что команда наказывает, и обдумываю: решаю сама, потом сравниваю. <b>Сама этим не пользуюсь и никого не наказываю.</b>',
   'Дивлюся, за що команда карає, і обмірковую: вирішую сама, потім порівнюю. <b>Сама цим не користуюся й нікого не караю.</b>',
   'I watch what the team punishes and think it over: I decide first, then compare. <b>I do not act on it.</b>')+
   (cfg.dest?'\n'+tr('Учусь и на том, что админы пересылают в журнал. Рядом пишите, что сделали и за что: «мут 1 час, реклама».','Вчуся й на тому, що адміни пересилають у журнал. Поруч пишіть, що зробили й за що: «мут 1 година, реклама».',
     'I also learn from what admins forward to the log. Add what you did and why: “mute 1 hour, ads”.'):'')+
   '\n\n<blockquote>'+[[tr('Примеров','Прикладів','Examples'),sum],[tr('Обдумала','Обміркувала','Considered'),done+n('unsure')],
     [tr('Сошлась с командой','Збіглася з командою','Matched the team'),done?Math.round(same/done*100)+'%':'—'],
     [tr('Годятся для учёбы','Придатні для навчання','Good examples'),good],[tr('По тексту не понять','З тексту не зрозуміло','Unclear from text'),n('unsure')]].map(x=>x.join(' · ')).join('\n')+'</blockquote>\n'+
   tr('Имена, ссылки и номера скрываю. Храню 90 дней.','Імена, посилання й номери приховую. Зберігаю 90 днів.','Names, links and numbers are hidden. Kept for 90 days.')
 const talk=talkCount(db,c),chatter='\n\n<b>'+tr('Общение','Спілкування','Chatting')+'</b> · '+tr('ответов ','відповідей ','replies ')+talk.n+tr(', удачных ',', вдалих ',', liked ')+talk.liked+tr(', не зашло ',', не зайшло ',', failed ')+talk.avoid+
   '\n'+tr('Говорю, когда зовут по имени или отвечают мне. Засмеялись в ответ – буду шутить похоже.','Говорю, коли кличуть на ім’я або відповідають мені. Засміялися у відповідь – жартуватиму схоже.','I talk when called by name or replied to. If people laugh, I joke like that more.')
 const rows=act==='ask'?[[b(tr('Да, забыть всё','Так, забути все','Yes, forget everything'),'learn.wipe')],[b(tr('Отмена','Скасувати','Cancel'),'learn')]]:
   [...(sum?[[b('⚖️ '+tr('Спорные','Спірні','Disputed')+' · '+argue,'learn.argue'),b('👥 '+tr('Команда','Команда','Team'),'learn.team')]]:[]),
    [b(on?tr('⏸ Остановить учёбу','⏸ Зупинити навчання','⏸ Pause learning'):tr('▶ Учиться','▶ Вчитися','▶ Learn'),on?'learn.off':'learn.on')],
    ...(sum?[[b(tr('🗑 Забыть всё','🗑 Забути все','🗑 Forget everything'),'learn.ask')]]:[])]
 return {title:title+' · '+(on?tr('✅ идёт','✅ триває','✅ on'):tr('○ остановлена','○ зупинено','○ paused')),body:body+chatter,rows,back:'ai'}
}
