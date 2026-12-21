import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {isAbsolute,join} from 'node:path'
import {existsSync} from 'node:fs'

// This detector applies only to literal, repository-root bash invocations.
export function scriptOf(command){
  if(typeof command!=='string'||command.length>512||/[\r\n]/.test(command))return null
  return /^bash ([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){1,15}\.sh)$/.exec(command)?.[1]??null
}

export function ruleId(project,script){
  return createHash('sha256').update(project+'\0'+script).digest('hex')
}

// Use one Git process for the whole batch. Ask for tree entries, never file contents.
// An absent entry and an unreadable object have different meanings.
export async function checkTrees(root,requests){
  const result=requests.map(()=> 'unknown')
  if(!requests.length||!root||!isAbsolute(root)||!existsSync(join(root,'.git')))return result
  const git=spawn('git',['--no-replace-objects','-C',root,'cat-file','--batch'],{
    stdio:['pipe','pipe','ignore'],timeout:180000,
    env:{PATH:process.env.PATH,GIT_ALLOW_PROTOCOL:'',GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1'}
  })
  const closed=new Promise(resolve=>{
    git.once('error',()=>resolve(false))
    git.once('close',code=>resolve(code===0))
  })
  git.stdin.on('error',()=>{}) // EOF on stdout also ends the reader.
  const it=git.stdout[Symbol.asyncIterator]()
  let pending=Buffer.alloc(0)
  async function more(){
    const chunk=await it.next()
    if(chunk.done)throw new Error('No tree data')
    pending=Buffer.concat([pending,chunk.value])
  }
  async function tree(id){
    if(!git.stdin.writable)throw new Error('Git unavailable')
    git.stdin.write(id+'\n')
    while(!pending.includes(10))await more()
    const newline=pending.indexOf(10)
    const header=pending.toString('ascii',0,newline)
    pending=pending.subarray(newline+1)
    if(header.endsWith(' missing'))return null
    const m=/^[0-9a-f]{40} tree (\d+)$/.exec(header)
    if(!m||+m[1]>4194304)throw new Error('Unsupported tree')
    const size=Number(m[1])
    while(pending.length<=size)await more()
    if(pending[size]!==10)throw new Error('Incomplete tree')
    const data=pending.subarray(0,size)
    pending=pending.subarray(size+1)
    const entries=new Map()
    for(let start=0;start<data.length;){
      const end=data.indexOf(0,start)
      if(end<start||end+21>data.length)throw new Error('Malformed tree')
      const entry=data.toString('utf8',start,end)
      const split=entry.indexOf(' ')
      if(split<1)throw new Error('Malformed tree entry')
      entries.set(entry.slice(split+1),[entry.slice(0,split),data.toString('hex',end+1,end+21)])
      start=end+21
    }
    return entries
  }
  try{
    for(const [i,{revision,script}]of requests.entries()){
      if(!scriptOf('bash '+script)||typeof revision!=='string'||!/^[a-f0-9]{40}$/.test(revision)) continue
      let id=revision+'^{tree}'
      const components=script.split('/')
      for(const [j,name]of components.entries()){
        const entries=await tree(id)
        if(!entries)break
        if(!entries.has(name)){result[i]='absent';break}
        const [mode,next]=entries.get(name)
        if(j===components.length-1){
          if(mode==='100644'||mode==='100755')result[i]='present'
          break
        }
        if(mode!=='40000')break
        id=next
      }
    }
    git.stdin.end()
    await closed
  }catch{
    git.kill()
    await closed
  }
  return result
}
