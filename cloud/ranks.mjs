export const creator=(db,id)=>!!id&&String(id)===String(db.env.OWNER_ID)
export function rank(db,c,id,cfg=db.cfg(c)){
 return creator(db,id)?cfg.resigned?0:6:cfg.ranks?.[id]?.n||0
}
export const can=(a,b,op)=>a>b&&a>=({mute:2,unmute:2,warn:3,unwarn:3,warns:2,skip:2,wrong:2,view:2}[op]??5)
export async function allowed(db,member,c,id,op,target){
 const cfg=db.cfg(c),r=rank(db,c,id,cfg),b=rank(db,c,target,cfg)
 if(r||cfg.migrated||creator(db,id)||cfg.ranks?.[id])return can(r,b,op)
 const a=await member(c,id)
 return !b&&(a.status==='creator'||a.status==='administrator'&&a[op==='delete'?'can_delete_messages':'can_restrict_members'])
}
export function assign(db,c,id,target,n,name){
 const cfg=db.cfg(c),a=rank(db,c,id,cfg),b=rank(db,c,target,cfg)
 if(!Number.isSafeInteger(target)||target<=0||creator(db,target)||String(target)===String(db.env.BOT_ID)||!Number.isInteger(n)||n<0||n>6||a<4)return false
 if(!creator(db,id)&&(b>=a||n>({4:2,5:4,6:5}[a])))return false
 if(n===1&&b)return false
 cfg.ranks??={}
 cfg.ranks[target]={n,name:(name||cfg.ranks[target]?.name||String(target)).replaceAll('@','')}
 db.save(c,cfg);return true
}
export function roster(db,c,tr){
 const cfg=db.cfg(c),rows={...cfg.ranks}
 if(!cfg.resigned&&db.env.OWNER_ID)rows[db.env.OWNER_ID]={n:6,name:cfg.creatorName||db.env.OWNER_ID}
 const titles=rankTitles(tr)
 const names=new Map(db.writers?.rooms?.[c]||[])
 return titles.flatMap((title,i)=>{
   const users=Object.entries(rows).filter(([,v])=>v.n===i+1).map(([id,v])=>{
     const name=v.name&&String(v.name)!==id?v.name:names.get(+id)
     return '• '+(name?name+' · '+id:id)
   })
   return users.length?[title+'\n'+users.join('\n')]:[]
 }).reverse().join('\n\n')||tr('Ранги ещё не раздали','Ранги ще не роздали','No ranks assigned yet')
}
export const rights=tr=>tr('1 · шутка\n2 · мут\n3 · + пред\n4 · + ранги до 2\n5 · + кик, бан, очистка, ранги до 4\n6 · настройки и ранги до 5',
  '1 · жарт\n2 · мут\n3 · + пред\n4 · + ранги до 2\n5 · + кік, бан, очищення, ранги до 4\n6 · налаштування та ранги до 5',
  '1 · joke\n2 · mute\n3 · + warn\n4 · + grant up to 2\n5 · + kick, ban, clear, grant up to 4\n6 · settings and grants up to 5')
export function rankCommand(name){
 const m=name.match(/^(повысить|підвищити|promote|понизить|понизити|demote) ([1-6])(?: (\d+))?$/u)
 if(m)return {cmd:'assign',n:+m[2],down:/^(пони|dem)/.test(name),target:+m[3]}
 const remove=name.match(/^(?:снять ранг|зняти ранг|remove rank)(?: (\d+))?$/u)
 if(remove)return {cmd:'assign',n:0,down:true,target:+remove[1]}
 if(/^(ранги|ranks)$/.test(name))return {cmd:'ranks'}
 if(/^(покинуть пост|залишити пост|resign)$/.test(name))return {cmd:'resign'}
 if(/^(восстановить владельца|відновити власника|restore owner)$/.test(name))return {cmd:'restore'}
}

export const rankTitles=tr=>tr('🤡 Клоун|Младший модератор|Модератор|Старший модератор|Главный администратор|Владелец',
  '🤡 Клоун|Молодший модератор|Модератор|Старший модератор|Головний адміністратор|Власник',
  '🤡 Clown|Junior moderator|Moderator|Senior moderator|Head admin|Owner').split('|')

export const legend=tr=>rankTitles(tr).slice(0,5).map((x,i)=>(i+1)+' · '+x).join('\n')
export const mark=(cfg,id,n)=>(cfg.ranks?.[id]?.n===n?'✓ ':'')+n
