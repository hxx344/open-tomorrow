import { spawn } from 'node:child_process'
import { gameServer,lanHosts } from './game.js'
import { SCENARIO } from './storage.js'
const managed=process.argv.includes('--managed')
const open=process.argv.includes('--open')&&process.platform==='win32'
const portable=managed||open
const host=(!portable&&process.env.HOST)||'0.0.0.0'
const portNumber=portable?17835:Number(process.env.PORT||17835)
let game
const localUrl=port=>'http://127.0.0.1:'+port+'/'
function launch(port) {
  const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',localUrl(port)],{detached:true,stdio:'ignore',windowsHide:true})
  child.on('error',()=>console.log('请手动打开 '+localUrl(port)))
  child.unref()
}
try{
  game=gameServer({host,port:portNumber,directory:portable?undefined:process.env.SAVE_DIR})
  const port=await game.start()
  let closing=false
  const stop=async()=>{
    if(closing)return
    closing=true
    if(managed)process.stdin.pause()
    try{await game.stop()}catch(error){console.error(error.message);process.exitCode=1}
  }
  process.on('SIGINT',stop);process.on('SIGTERM',stop)
  if(process.platform==='win32')process.on('SIGHUP',stop)
  if(managed){
    let received=''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data',d=>{
      received=(received+d).slice(-32)
      if(received.trim()==='stop')stop()
    })
    process.stdin.on('end',stop).on('error',stop)
    console.log('READY '+localUrl(port))
  }else{
    console.log('\n  余烬防线 · 旧客运站   联防主机\n\n  本机  '+localUrl(port))
    if(host==='0.0.0.0')for (const ip of lanHosts())console.log('  局域网  http://'+ip+':'+port+'/')
    console.log('\n  请在游戏期间保持此窗口开启。按 Ctrl+C 保存后退出。\n')
    if(open)launch(port)
  }
}catch(e){
  await game?.stop()
  const inUse=e.code==='EADDRINUSE'
  if(open&&inUse&&await fetch(localUrl(portNumber)+'health',{signal:AbortSignal.timeout(1200),redirect:'error'})
    .then(async r=>r.ok&&r.headers.get('X-Game-Scenario')===SCENARIO&&await r.text()==='open-tomorrow').catch(()=>false)){
    launch(portNumber)
  }else {
    console.error(inUse?'端口 '+portNumber+' 已被占用，请关闭占用该端口的程序后重试。':'无法启动服务，请检查是否完整解压游戏，并确保可在游戏目录中写入存档。'+e.message)
    process.exitCode=1
  }
}
