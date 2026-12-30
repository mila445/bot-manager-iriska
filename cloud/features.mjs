export const updates=['message','edited_message','my_chat_member','callback_query','chat_member','pre_checkout_query','message_reaction']
export const delays={notice:15,welcome:120,reply:120,menu:300,talk:600,play:900,penalty:3600}
import {features} from './guide.mjs'
export {features,details} from './guide.mjs'
import {rank} from './ranks.mjs'
const always=['ranks','penalties','staff','warns','language','access']
const defaults=['bio','awards','profile','ask','inactive','rules']
export function enabled(cfg,key){
 if(!key||always.includes(key))return true
 if(cfg.flags?.[key]===false)return false
 if(key==='adult')return enabled(cfg,'rp')&&!!cfg.adult
 if(key==='ai')return !!(cfg.ai||cfg.abuse)
 if(key==='log')return !!cfg.dest
 if(key==='words')return !!cfg.policy?.rules?.length
 if(['spam','flood','raid'].includes(key))return !!cfg.policy?.[key]
 return cfg.flags?.[key]??(defaults.includes(key)||!!features.find(f=>f.key===key)?.on)
}
const sections={rp:'rp',play:'rp',report:'reports',me:'profile',clean:'clean',inactive:'inactive',prune:'inactive',
 stickerRule:'stickers',ask:'ask',greet:'welcome'}
export function permitted(db,c,id,cmd={},cfg=db.cfg(c)){
 const k=cmd.down&&cmd.cmd==='assign'?'demote':cmd.cmd==='locale'?'language':cmd.cmd
 if(k!=='marriage'&&cfg.access?.[k]!=null&&rank(db,c,id,cfg)<cfg.access[k])return false
 return enabled(cfg,cmd.life||sections[k])&&(!cmd.adult||enabled(cfg,'adult'))
}
export function source(j){
 if(j.minor||j.result?.category==='minor')return
 if(j.vision)return 'stickers'
 if(j.type==='fight'||j.sanction)return 'fights'
 if(j.report)return 'reports'
 if(j.inactive)return 'inactive'
 if(j.finishDraw)return 'draw'
 if(j.type==='talk'||j.ask)return 'ask'
 return j.block||j.hit?.section||(j.type==='mod'?'ai':j.cmd?.life||sections[j.cmd?.cmd])
}
