import { invoke, isTauri } from '@tauri-apps/api/core'
import { save as pickSave } from '@tauri-apps/plugin-dialog'
import { writeTextFile } from '@tauri-apps/plugin-fs'
import { localToday, validDate, type Entry, type Snapshot } from '../domain/ledger'
export interface Store {
  snapshot():Promise<Snapshot>
  save(entry:Entry):Promise<Snapshot>
  delete(id:string):Promise<Snapshot>
  mark(date:string,done:boolean):Promise<Snapshot>
  preview(raw:string):Promise<Snapshot>
  restore(raw:string):Promise<Snapshot>
  export():Promise<boolean>
}
export function memoryStore(initial:Snapshot={version:1,entries:[],done:[]}):Store {
  const data=structuredClone(initial)
  const copy=()=>structuredClone(data)
  return {
    snapshot:async()=>copy(),
    async save(entry){
      const old=data.entries.find(e=>e.id===entry.id)
      const next={...entry,id:entry.id||crypto.randomUUID()}
      data.entries=data.entries.filter(e=>e.id!==next.id).concat(next)
      data.done=data.done.filter(d=>d!==next.date&&d!==old?.date)
      return copy()
    },
    async delete(id){
      const row=data.entries.find(e=>e.id===id)
      data.entries=data.entries.filter(e=>e.id!==id)
      data.done=data.done.filter(d=>d!==row?.date)
      return copy()
    },
    async mark(date,done){
      if(!validDate(date)) throw Error('日期无效')
      data.done=data.done.filter(d=>d!==date)
      if(done) data.done.push(date)
      return copy()
    },
    async preview(){throw Error('浏览器预览不读写备份，请使用桌面版')},
    async restore(){throw Error('浏览器预览不读写备份，请使用桌面版')},
    async export(){throw Error('浏览器预览不读写备份，请使用桌面版')},
  }
}
export function desktopStore():Store {
  return {
    snapshot:()=>invoke('ledger_snapshot'),
    save:(entry)=>invoke('ledger_save',{entry}),
    delete:(id)=>invoke('ledger_delete',{id}),
    mark:(date,done)=>invoke('ledger_mark',{date,done}),
    preview:(raw)=>invoke('backup_preview',{raw}),
    restore:(raw)=>invoke('ledger_restore',{raw,confirmed:true}),
    async export(){
      const snapshot:Snapshot=await invoke('ledger_snapshot')
      const path=await pickSave({defaultPath:'ledger-backup-'+localToday()+'.json',filters:[{name:'账本备份',extensions:['json']}]})
      if(!path) return false
      await writeTextFile(path,JSON.stringify(snapshot,null,2))
      return true
    },
  }
}
export const isDesktop=isTauri
