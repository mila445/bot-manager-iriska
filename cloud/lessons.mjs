// Учёба: молча записываем, что и почему сделала команда. ТОЛЬКО запись.
// Владелец запретил пользоваться выученным, пока сам не разрешит: читать отсюда можно лишь меню и тестам.
import {redact,minor} from './ai.mjs'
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
   reason==='—'?'':redact(String(reason||'')).slice(0,120),lesson.kind||'text',lesson.x||'')
}
// Сняли наказание в первые десять минут – значит, выдали по ошибке. Плохой пример не учим.
export const unlearn=(db,c,target)=>db.exec('DELETE FROM lessons WHERE c=? AND u=? AND at>?',c,target,now()-600)
export function tidy(db){
 db.exec('DELETE FROM lessons WHERE at<?',now()-DAYS*86400)
 // Через сутки пример уже ни с кем не связан.
 db.exec('UPDATE lessons SET u=0 WHERE u<>0 AND at<?',now()-86400)
 for(const {c} of db.exec('SELECT c FROM lessons GROUP BY c HAVING COUNT(*)>?',MAX))
   db.exec('DELETE FROM lessons WHERE c=? AND rowid NOT IN (SELECT rowid FROM lessons WHERE c=? ORDER BY at DESC LIMIT ?)',c,c,MAX)
}
export function learnPanel(db,c,cfg,act,b,tr,escape){
 if(act==='on'||act==='off'){(cfg.flags??={}).learn=act==='on';db.save(c,cfg)}
 if(act==='wipe')db.exec('DELETE FROM lessons WHERE c=?',c)
 const on=learning(cfg),names={mute:tr('мут','мут','mute'),warn:tr('пред','пред','warning'),ban:tr('бан','бан','ban'),kick:tr('кик','кік','kick'),
   delete:tr('удаление','видалення','deletion'),allow:tr('всё в порядке','усе гаразд','allowed')}
 const total=db.exec('SELECT act,COUNT(*) n FROM lessons WHERE c=? GROUP BY act ORDER BY n DESC',c)
 const last=db.exec('SELECT act,why,kind,x FROM lessons WHERE c=? ORDER BY at DESC LIMIT 5',c)
 const sum=total.reduce((a,r)=>a+r.n,0)
 const body=tr('Смотрю, за что команда наказывает, и запоминаю. <b>Сама этим не пользуюсь и ничего не решаю.</b>','Дивлюся, за що команда карає, і запам’ятовую. <b>Сама цим не користуюся й нічого не вирішую.</b>',
   'I watch what the team punishes and take notes. <b>I do not use this or decide anything.</b>')+
   '\n\n'+tr('Примеров','Прикладів','Examples')+' · '+sum+(sum?' ('+total.map(r=>(names[r.act]||r.act)+' '+r.n).join(', ')+')':'')+
   (last.length?'\n<blockquote expandable>'+last.map(r=>'«'+escape((r.x||r.kind).slice(0,70))+'» → '+(names[r.act]||r.act)+(r.why?' · '+escape(r.why.slice(0,50)):'')).join('\n')+'</blockquote>':'')+
   '\n'+tr('Имена, ссылки и номера скрываю. Храню 90 дней.','Імена, посилання й номери приховую. Зберігаю 90 днів.','Names, links and numbers are hidden. Kept for 90 days.')
 const rows=act==='ask'?[[b(tr('Да, забыть всё','Так, забути все','Yes, forget everything'),'learn.wipe')],[b(tr('Отмена','Скасувати','Cancel'),'learn')]]:
   [[b(on?tr('⏸ Остановить учёбу','⏸ Зупинити навчання','⏸ Pause learning'):tr('▶ Учиться','▶ Вчитися','▶ Learn'),on?'learn.off':'learn.on')],
    ...(sum?[[b(tr('🗑 Забыть всё','🗑 Забути все','🗑 Forget everything'),'learn.ask')]]:[])]
 return {title:tr('🎓 Учёба','🎓 Навчання','🎓 Learning')+' · '+(on?tr('✅ идёт','✅ триває','✅ on'):tr('○ остановлена','○ зупинено','○ paused')),body,rows,back:'ai'}
}
