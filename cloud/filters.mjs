export const standard={spam:[3,15,'review'],flood:[4,1,'review'],raid:[8,20,'review']}
export const values=(cfg,k)=>cfg.policy?.[k]||cfg.previous?.[k]||standard[k]
export const punishments=['review','delete','warn','mute 10','mute 60','mute 1440','mute forever','ban']
export function punishment(op,tr){
 const [kind,n]=op.split(' ')
 if(kind==='mute')return n==='forever'?tr('мут навсегда','мут назавжди','permanent mute'):tr('мут на ','мут на ','mute for ')+n+tr(' минут',' хвилин',' minutes')
 return ({delete:tr('удалю сообщение','видалю повідомлення','delete message'),warn:tr('дам пред','дам пред','warn'),ban:tr('забаню','заблокую','ban'),kick:tr('исключу','виключу','kick'),reply:tr('отвечу','відповім','reply')})[kind]||tr('только позову команду','лише покличу команду','only alert staff')
}
export function toggle(cfg,k,on){
 const p=cfg.policy??={}
 if(!on&&p[k])(cfg.previous??={})[k]=p[k]
 if(k==='raid'&&!on)cfg.raidVersion=(cfg.raidVersion||0)+1
 ;(cfg.flags??={})[k]=on
 if(standard[k])p[k]=on?[...values(cfg,k)]:null
}
export function filters(db,c,cfg,k,act,arg,b,tr){
 const p=cfg.policy,words=k==='words'
 const setting=words?null:[...values(cfg,k)]
 if(act==='count'||act==='seconds')setting[act==='count'?0:1]=+arg
 if(act==='punish'){
   const op=punishments[+arg]
   if(words){cfg.wordAction=op;for(const rule of p.rules||[])rule[2]=op}
   else setting[2]=op
 }
 if(['count','seconds','punish'].includes(act)){
   if(!words){
     if(p[k])p[k]=setting
     else (cfg.previous??={})[k]=setting
   }
   db.save(c,cfg)
 }
 const op=words?cfg.wordAction||p.rules?.[0]?.[2]||'review':setting[2]
 const row=(opts,key,unit,index)=>opts.map(n=>b((setting[index]===n?'✓ ':'')+n+unit,k+'.'+key+'.'+n))
 if(act==='numbers'||act==='count'||act==='seconds')return [
   row(k==='spam'?[3,4,5]:[4,5,7],'count',tr(' сообщ.',' повід.',' msgs'),0),
   row(k==='spam'?[15,30,60]:[1,3,5],'seconds',tr(' сек',' с',' sec'),1)]
 if(act==='confirm')return [[b(tr('Да, бан','Так, бан','Yes, ban'),k+'.punish.7'),b(tr('Отмена','Скасувати','Cancel'),k)]]
 if(act==='actions'||act==='first'){
   const names=tr('Звать команду|Удалять|Пред|Мут 10 мин|Мут 1 час|Мут сутки|Мут навсегда|Бан','Кликати команду|Видаляти|Пред|Мут 10 хв|Мут 1 год|Мут добу|Мут назавжди|Бан','Alert staff|Delete|Warn|Mute 10 min|Mute 1 hour|Mute 1 day|Permanent mute|Ban').split('|')
   const buttons=names.map((name,i)=>b((punishments[i]===op?'✓ ':'')+name,k+(i===7?'.confirm':'.punish.'+i)))
   return [buttons.slice(0,2),buttons.slice(2,4),buttons.slice(4,6),buttons.slice(6)]
 }
 return [[b(tr('Наказание','Покарання','Action'),k+'.actions'),...words?[]:[b(tr('Числа','Числа','Thresholds'),k+'.numbers')]]]
}
