import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'

export const ROOM_ID = /^[A-Z2-9]{6}$/
export const SCENARIO = 'depot-v4'
export const DEFAULT_SAVES = join('saves',SCENARIO)
const VERSION = 4

// Earlier streets have no expedition or personal inventory state.
// In a custom SAVE_DIR, do not treat another version as a damaged save.
export class IncompatibleSave extends Error {}
function read(name) {
  const data=JSON.parse(readFileSync(name,'utf8'))
  if(data?.version!==VERSION) throw new IncompatibleSave('存档版本与旧客运站不兼容，原文件已保留。')
  if(!data.world?.players || !data.members) throw new Error('存档不完整')
  return data
}
export function storage(directory) {
  mkdirSync(directory,{recursive:true})
  const file = id => {
    if(!ROOM_ID.test(id)) throw new Error('房间号有误')
    return join(directory,id+'.json')
  }
  function load(id) {
    const path=file(id)
    let error
    for (const name of [path,path+'.bak']) {
      if(!existsSync(name)) continue
      try {
        const data=read(name)
        if(name!==path) copyFileSync(name,path)
        return data
      } catch (e) {
        if(e instanceof IncompatibleSave) throw e
        error=e
      }
    }
    if(error) throw error
    return null
  }
  function save(id,{world,members}) {
    const path=file(id)
    const hasCurrent=existsSync(path)
    if(hasCurrent) read(path)
    if(existsSync(path+'.bak')){
      try {read(path+'.bak')}
      catch(e){if(e instanceof IncompatibleSave) throw e}
    }
    writeFileSync(path+'.tmp',JSON.stringify({version:VERSION,world,members}),{flush:true})
    if(hasCurrent) copyFileSync(path,path+'.bak')
    renameSync(path+'.tmp',path)
  }
  return {load,save,exists:id=>existsSync(file(id))||existsSync(file(id)+'.bak')}
}
