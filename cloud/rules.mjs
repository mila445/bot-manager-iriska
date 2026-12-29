import {bookCommand} from './rulebook.mjs'
import {lifeCommand} from './life.mjs'
import {inactiveCommand} from './inactive.mjs'
import {cleanCommand} from './clean.mjs'
import {rankCommand} from './ranks.mjs'
import {words,langs,rp,units,keys} from './catalog.mjs'
export const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replaceAll('ё','е').trim().replace(/\s+/gu,' ')
export const dict=new Map()
for(const [lang,table] of Object.entries(words))
  for(const [name,cmd] of Object.entries(table)) dict.set(norm(name),[cmd,lang])
for(const [lang,table] of Object.entries({
 ru:{'снять мут':'unmute','снять бан':'unban',пред:'warn','снять пред':'unwarn','-пред':'unwarn',преды:'warns','сбросить преды':'resetwarns',мут:'mute',бан:'ban',варн:'warn',предупреждение:'warn',язык:'language',жалоба:'report'},
 uk:{'вийди з чату':'leave','зняти мут':'unmute','зняти бан':'unban','зняти пред':'unwarn',преди:'warns','скинути преди':'resetwarns',заглушити:'mute',заблокувати:'ban',попередження:'warn',мова:'language',скарга:'report','правила чату':'rules','ші':'ai'},
 en:{'leave':'leave','reset warnings':'resetwarns','reset warns':'resetwarns',mute:'mute',ban:'ban',warn:'warn',report:'report',lang:'language',language:'language',start:'start',ai:'ai',rules:'rules',terms:'terms',paysupport:'paysupport',cancelplan:'cancelplan'}
}))for(const [name,cmd] of Object.entries(table))dict.set(name,[cmd,lang])
export const mods=['mute','ban','warn','kick','unmute','unban','warns','unwarn','resetwarns']
export const key=s=>Object.hasOwn(keys,norm(s))?keys[norm(s)]:norm(s)
export function duration(raw){
 const words=norm(raw).replace(/^(?:на|for) /,'')
 const times={'полчаса':30,'півгодини':30,'half an hour':30,'час':60,'годину':60,'an hour':60,
   'сутки':1440,'добу':1440,'a day':1440,'неделю':10080,'тиждень':10080,'a week':10080}
 for(const [word,minutes] of Object.entries(times)){
   if(words===word||words.startsWith(word+' '))return {seconds:minutes*60,reason:words.slice(word.length).trim()}
 }
 const m=words.match(/^(\d{1,6})([^\s\d]*)(?:\s+(.+))?$/u)
 if(!m)return {}
 const parts=(m[3]||'').split(' '),unit=(m[2]||parts[0]).replace(/\.$/,'')
 if(['год','года','лет'].includes(unit))return {ambiguous:true}
 const known=Object.hasOwn(units,unit)
 if(!known&&m[2])return {}
 if(known&&!m[2])parts.shift()
 const seconds=+m[1]*(known?units[unit]:60)
 return seconds>=60&&seconds<=31536000?{seconds,reason:parts.join(' ')}:{}
}
export function parse(text='',bot=''){
 if(/^[+-]/.test(text)){const book=bookCommand(text);if(book)return book}
 let [line,...lines]=text.trim().split('\n')
 const at=line.match(/^\/([\p{L}_]+)@(\w+)(?=\s|$)/u)
 if(at&&norm(at[2])!==norm(bot))return {cmd:'ignore'}
 if(at)line=line.replace(at[0],'/'+at[1])
 const prefix=/^(?:[!/]\s*|(?:ириска|іриска|iriska),?\s+)/iu
 const direct=prefix.test(line),body=line.replace(prefix,'').trim().replace(/\s+/g,' ')
 const name=norm(body).replace(/\?$/,'')
 if(/^(🍬 меню|меню|menu)$/u.test(name))return {cmd:'menu'}
 if(/^(топ дня|топ недели|топ тижня|daily top|weekly top)$/.test(name))return {cmd:'top',week:/недели|тижня|weekly/.test(name),direct}
 if(direct&&/^(запретить|разрешить|заборонити|дозволити|allow|block)$/.test(name))return {cmd:'stickerRule',label:/^(разрешить|дозволити|allow)$/.test(name)?'safe':'porn',direct}
 if(/^(кто я|мой профиль|профиль|хто я|мій профіль|профіль|who am i|my profile|profile|me)$/.test(name)){
   return {cmd:'me',direct,other:['профиль','профіль','profile'].includes(name)}
 }
 if(/^(правила|правила чата|правила чату|rules)$/.test(name))return {cmd:'showRules',direct}
 const special=!lines.length&&rankCommand(norm(body))||direct&&!lines.length&&(cleanCommand(name)||inactiveCommand(name))
 if(special)return {...special,direct}
 if(/^(рп|rp) (стоп|stop)$/.test(name))return {cmd:'rp',opt:'stop',direct}
 if(/^(рп|rp) (можно|можна|ok)$/.test(name))return {cmd:'rp',opt:'ok',direct}
 const alias=name.replace(/\s+(?:@\w{1,32}|[1-9]\d{0,15})$/,'')
 if(Object.hasOwn(rp,alias)){
   const note=lines.join('\n').trim().slice(0,500)
   return {cmd:'play',adult:rp[alias][0],phrase:rp[alias][1],target:name.slice(alias.length).trim(),
     note:/@|:\/\/|(?:https?|tg|mailto):|[\p{L}\d-]\s*[.。]\s*[\p{L}\d-]/iu.test(norm(note).replace(/\p{Cf}/gu,''))?'':note}
 }
 const social=lifeCommand(body,lines)
 if(social)return {...social,direct}
 for(let n=3;n;n--){
   const head=name.split(' ').slice(0,n).join(' ')
   if(!dict.has(head))continue
   let [cmd,lang]=dict.get(head),arg=body.slice(head.length).trim()
   if(arg==='?')arg=''
   if(cmd.includes(' ')){const [c,sub]=cmd.split(' ');cmd=c;arg=(sub+' '+arg).trim()}
   if(['id','link','leave','ai','rules'].includes(cmd)&&!direct)return
   if(['kick','unmute','unban','unwarn','warns'].includes(cmd)&&arg&&!/^[1-9]\d{0,15}$/.test(arg))return
   if(cmd==='language'&&arg){
     if(!Object.hasOwn(langs,norm(arg)))return
     cmd='locale';arg=langs[norm(arg)]
   }
   if(cmd==='stickers'&&arg&&!Object.hasOwn(rp,norm(arg)))return
   if(cmd==='guard'&&arg&&!config({},arg))return
   if(arg&&!mods.includes(cmd)&&!['locale','guard','link','ai','rules','stickers','grant','start','cancelplan','report'].includes(cmd))return
   return {cmd,lang,arg,direct}
 }
}
export function config(old,arg){
 const cfg=structuredClone(old),[head,...parts]=arg.trim().split(/\s+/),k=key(head),tail=parts.join(' ')
 function action(s){
   let [verb,...rest]=s.trim().split(/\s+/),v=key(verb)||'review'
   if(v==='reply'&&rest.length)return 'reply '+rest.join(' ').slice(0,400)
   if(v==='mute'&&/^\d{1,6}$/.test(rest.join(' ')||'5')&&+(rest[0]??5)>0&&+(rest[0]??5)<=525600)return 'mute '+(rest[0]||5)
   if(['warn','ban','delete','review','kick'].includes(v)&&!rest.length)return v
 }
 if(['spam','raid','flood'].includes(k)){
   if(key(tail)==='off')delete cfg[k]
   else{
     const [a,b,...rest]=parts,v=action(rest.join(' '))
     if(!Number.isInteger(+a)||!Number.isInteger(+b)||!(a>=2&&a<=500&&b>=1&&b<=300&&v)||k==='raid'&&v!=='review')return
     cfg[k]=[+a,+b,v]
   }
 }else if(k==='trigger'){
   let [mode,w,s='',...extra]=tail.split('|');mode=key(mode);w=norm(w)
   if(extra.length||!w||w.length>60||!['part','word','phrase','exact'].includes(mode)||!action(s)||mode==='word'&&w.includes(' '))return
   cfg.rules??=[]
   if(cfg.rules.length>=20||cfg.rules.some(([m,t])=>m===mode&&t===w))return
   cfg.rules.push([mode,w,action(s)])
 }else if(k==='room'&&(/^-\d+$/.test(tail)||key(tail)==='off'))cfg.room=Number(tail)||null
 else if(k==='channels'&&['ban','delete','off'].includes(key(tail)))cfg.channels=key(tail)==='off'?null:key(tail)
 else if(k==='remove'&&/^\d+$/.test(tail)&&+tail)cfg.rules?.splice(+tail-1,1)
 else if(['except','include'].includes(k)&&/^\d+$/.test(tail)){
   cfg.except=(cfg.except||[]).filter(x=>x!==+tail)
   if(k==='except'&&cfg.except.length<200)cfg.except.push(+tail)
 }else if(!(k==='test'||k==='list'&&!tail))return
 return cfg
}
const letters={'0':'о','1':'и','3':'з','4':'ч','5':'с','6':'б','7':'т','8':'в',a:'а',c:'с',e:'е',o:'о',p:'р',x:'х',y:'у',i:'и',k:'к',m:'м'}
const skeleton=s=>s.replace(/[01345678aceopxyikm]/g,c=>letters[c]).replace(/\p{Cf}/gu,'')
function near(a,b){
 if(b.length<6||Math.abs(a.length-b.length)>1)return false
 if(a.length<b.length)[a,b]=[b,a]
 let i=0
 while(i<a.length&&a[i]===b[i])i++
 return a.length!==b.length?a.slice(i+1)===b.slice(i):
   a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
}
const esc=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')
export function trigger(m,rules=[]){
 const t=norm(m.text||m.caption)
 const quoted=m.forward_origin||m.quote||/[«»“”"<>]/.test(t)||[...m.entities||[],...m.caption_entities||[]].some(e=>/blockquote|code|pre/.test(e.type))
 let fuzzy
 for(const [i,[mode,w,action]] of rules.entries()){
   const reason='Триггер №'+(i+1),bound=pattern=>new RegExp('(?<![\\p{L}\\p{N}_])'+pattern+'(?![\\p{L}\\p{N}_])','u')
   if(mode==='exact'?t===w:mode==='part'?t.includes(w):bound(esc(w)).test(t))
     return {action:quoted||mode==='part'?'review':action,reason}
   const a=skeleton(t),b=skeleton(w)
   const split=[...b.replace(/\s/g,'')].map(esc).join('[\\s.·_-]*')
   if(split&&(mode==='exact'?new RegExp('^'+split+'$','u').test(a):bound(split).test(a))||
       near(a,b)||mode==='word'&&a.split(/[^\p{L}\d]+/u).some(x=>near(x,b)))
      fuzzy={action:'review',reason:reason+' · возможная подмена',uncertain:true}
 }
 return fuzzy
}
export function hash(s){
 let h=2166136261
 for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)
 return h>>>0
}
export function detect(m,cfg,window,ts){
 const uid=m.sender_chat?.id||m.from?.id,mid=m.message_id
 const joins=(m.new_chat_members||[]).filter(x=>!x.is_bot)
 const rows=window.rows= (window.rows||[]).filter(x=>ts-x.t<Math.max(1,...['raid','spam','flood'].map(k=>cfg[k]?.[1]||0)))
 if(joins.length){
   if(cfg.raid){
     for(const u of joins)rows.push({t:ts,j:u.id})
     const n=new Set(rows.filter(x=>x.j&&ts-x.t<cfg.raid[1]).map(x=>x.j)).size
     if(n>=cfg.raid[0])return {section:'raid',action:'review',reason:'Вступления · '+n,raid:true}
   }
   return
 }
 if(cfg.except?.includes(uid))return
 if(m.sender_chat&&cfg.channels)return {action:cfg.channels,reason:'Канал'}
 const text=norm(m.text||m.caption),v=text||m.sticker?.file_unique_id||m.document?.file_unique_id||m.photo?.at(-1)?.file_unique_id||''
 const tiny=!v||/^(?:да|ок|окей|так|yes|ok|нет|ні|no|[^\p{L}\d]+)$/u.test(text)
 const fp=tiny?null:hash(v),shape=v.length>=8?hash(skeleton(v.replace(/\d+/g,'#')).replace(/[^\p{L}#]/gu,'')):null
 const album=m.media_group_id
 const hit=trigger(m,cfg.rules)
 if(hit)hit.section='words'
 if(album&&rows.some(x=>x.album===album))return hit
 if(cfg.flood||cfg.spam||cfg.raid)rows.push({t:ts,u:uid,id:mid,fp,shape,album})
 if(hit)return hit
 for(const k of ['raid','spam','flood']){
   if(k==='raid'&&cfg.externalRaid||!cfg[k]||k!=='flood'&&fp===null)continue
   const [limit,seconds,action]=cfg[k],recent=rows.filter(x=>x.u&&ts-x.t<seconds&&(k==='raid'||x.u===uid))
   const same=recent.filter(x=>k==='flood'||x.fp===fp)
   if(k==='raid'){
     if(v.length>=8&&new Set(same.map(x=>x.u)).size>=limit)return {section:k,raid:true,action:'review',reason:'Рейд'}
   }else if(same.length>=limit){
     return {section:k,fingerprint:k==='spam'?fp:0,count:same.length,action:m.forward_origin||m.quote||album||m.reply_to_message?'review':action,reason:k+' · '+same.length,series:same.filter(x=>!x.deleted).map(x=>x.id)}
   }else if(k==='spam'&&shape&&recent.filter(x=>x.shape===shape).length>=limit)
     return {section:k,action:'review',reason:'Похожие сообщения'}
 }
}
