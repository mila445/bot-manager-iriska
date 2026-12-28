// Enabled only during an explicit maintenance window, before attaching Telegram.
export function importState(db,batch){
 if(!Array.isArray(batch)||!batch.length||batch.length>100)return false
 for(const item of batch){
   if(!Array.isArray(item)||item.length!==3)return false
   const [table,key,value]=item
   if(typeof key!=='string'||key.length>256||value==null)return false
   if(table==='state'){
     if(!/^(chat:-\d+|dest:-\d+|warn:-\d+:\d+|lang:\d+|sticker:.+|invoice:[\w-]+)$/.test(key))return false
   }else if(table!=='receipts')return false
 }
 for(const [table,k,v] of batch)
   db.exec(table==='state'?'INSERT OR IGNORE INTO state VALUES(?,?)':'INSERT OR IGNORE INTO receipts VALUES(?,?)',k,JSON.stringify(v))
 return true
}
