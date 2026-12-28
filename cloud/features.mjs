export const updates=['message','edited_message','my_chat_member','callback_query','chat_member','pre_checkout_query']
export const delays={notice:15,welcome:120,reply:120,menu:300,talk:600,play:900,penalty:3600}
export const enabled=(cfg,key)=>cfg.flags?.[key]??(['bio','awards','profile','ask','inactive'].includes(key)?true:undefined)??features.find(x=>x.key===key)?.on??false
import {features} from './guide.mjs'
export {features,details} from './guide.mjs'
